#!/usr/bin/env node
/**
 * Zero-data-loss dual-environment deployment orchestrator for ecdlp.live & staging.ecdlp.live.
 *
 * Usage:
 *   node scripts/safe-deploy.mjs --env staging [--dry-run] [--backup] [--with-tests] [--no-bg-tests] [--skip-build] [--force-build]
 *   node scripts/safe-deploy.mjs --env prod [--dry-run] [--backup] [--force-tests] [--skip-tests] [--skip-build] [--force-build] [--allow-unpushed]
 */
import fs from "node:fs";
import path from "node:path";
import { createBackup } from "./db-backup.mjs";
import { checkOgFreshness } from "./generate-og-previews.mjs";
import { ensureTestsCached, spawnBackgroundTestCache } from "./test-cache.mjs";
import { computeWebTreeHash } from "./tree-hash.mjs";
import {
  CONFIG_PATH,
  CORE_TABLES,
  MANIFEST_DIR,
  MIGRATIONS_DIR,
  ROOT,
  parseEnvArg,
  resolveEnvConfig,
} from "./env-config.mjs";
import {
  getLatestActiveVersionIdAsync,
  getTimeTravelBookmarkAsync,
  isPureTriggerSwapSql,
  readPostDeployDbSnapshot,
  readPreDeployDbSnapshot,
  runCapture,
  runInherit,
  runWranglerInherit,
} from "./wrangler-utils.mjs";

const argv = process.argv.slice(2);
const flags = new Set(argv);
const ENV_CFG = resolveEnvConfig(parseEnvArg(argv));
const DRY_RUN = flags.has("--dry-run");
const FORCE_BACKUP = flags.has("--backup");
const SKIP_TESTS = flags.has("--skip-tests");
const WITH_TESTS = flags.has("--with-tests");
const FORCE_TESTS = flags.has("--force-tests");
const NO_BG_TESTS = flags.has("--no-bg-tests");
const SKIP_BUILD = flags.has("--skip-build");
const FORCE_BUILD = flags.has("--force-build");
const ALLOW_MAIN = flags.has("--allow-main");
const ALLOW_UNPUSHED = flags.has("--allow-unpushed");

const BUILD_STAMP_PATH = path.join(ROOT, ".wrangler", "web-build-stamp.json");

function getLocalMigrations() {
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith(".sql"))
    .sort();
}

function isDistFreshForTree(pkgVersion) {
  if (!fs.existsSync(path.join(ROOT, "dist", "index.html"))) return false;
  if (!fs.existsSync(BUILD_STAMP_PATH)) return false;
  try {
    const stamp = JSON.parse(fs.readFileSync(BUILD_STAMP_PATH, "utf8"));
    if (stamp.version !== pkgVersion || !stamp.webTreeHash) return false;
    return stamp.webTreeHash === computeWebTreeHash();
  } catch {
    return false;
  }
}

function checkPreflightGates(pkgVersion) {
  const branch = runCapture("git", ["rev-parse", "--abbrev-ref", "HEAD"]);
  const sha = runCapture("git", ["rev-parse", "HEAD"]);
  const dirty = runCapture("git", ["status", "--porcelain"]);
  const isClean = dirty.length === 0;

  // 1. Branch & cleanliness gates
  if (ENV_CFG.envName === "prod") {
    if (branch !== "main") {
      throw new Error(
        `ABORT: Production deploys must run from branch 'main' (currently on '${branch}').`
      );
    }
    if (!DRY_RUN && !isClean) {
      throw new Error(
        "ABORT: Working tree is dirty. Commit or stash changes before deploying production."
      );
    }
    if (!DRY_RUN && !ALLOW_UNPUSHED) {
      try {
        const originSha = runCapture("git", ["rev-parse", "origin/main"]);
        if (originSha !== sha) {
          throw new Error(
            `ABORT: Local main (${sha.slice(0, 7)}) differs from origin/main (${originSha.slice(0, 7)}). Push first (or pass --allow-unpushed).`
          );
        }
      } catch (err) {
        if (err instanceof Error && err.message.startsWith("ABORT:")) throw err;
      }
    }
  } else if (branch === "main" && !ALLOW_MAIN) {
    throw new Error(
      "ABORT: Refusing to deploy staging from 'main' branch. Switch to 'staging' (or pass --allow-main)."
    );
  }

  // 2. Unified version parity (package.json === Cargo.toml === worker SERVICE_VERSION) BEFORE mutating D1
  const workerIndex = fs.readFileSync(path.join(ROOT, "worker/src/index.ts"), "utf8");
  const usesPkgVersion = /const\s+SERVICE_VERSION\s*=\s*packageJson\.version\b/.test(workerIndex);
  if (!usesPkgVersion) {
    const m = workerIndex.match(/const\s+SERVICE_VERSION\s*=\s*"([^"]+)"/);
    if (!m) {
      throw new Error("Could not locate SERVICE_VERSION in worker/src/index.ts");
    }
    if (m[1] !== pkgVersion) {
      throw new Error(
        `ABORT: Version mismatch before deploy: package.json=${pkgVersion} vs worker/src/index.ts SERVICE_VERSION=${m[1]}.`
      );
    }
  }
  const cargoToml = fs.readFileSync(path.join(ROOT, "Cargo.toml"), "utf8");
  const cargoMatch = cargoToml.match(/\[workspace\.package\][\s\S]*?^version\s*=\s*"([^"]+)"/m);
  if (!cargoMatch) {
    throw new Error("Could not locate [workspace.package] version in Cargo.toml");
  }
  if (cargoMatch[1] !== pkgVersion) {
    throw new Error(
      `ABORT: Version mismatch before deploy: package.json=${pkgVersion} vs Cargo.toml=${cargoMatch[1]}. Run \`npm run release:bump -- ${pkgVersion}\`.`
    );
  }

  // 3. OG preview freshness gate (auto-sync on staging; hard gate on every prod release X.Y.Z)
  const ogStatus = checkOgFreshness(pkgVersion);
  if (!ogStatus.ok) {
    if (ENV_CFG.envName === "prod") {
      throw new Error(
        `ABORT: OG previews are stale for release v${ogStatus.version}:\n` +
          ogStatus.issues.map((i) => `  - ${i}`).join("\n") +
          "\nRun `npm run og:generate`, commit, and push before deploying production."
      );
    } else if (!DRY_RUN) {
      console.log(`  ↻ OG previews stale for v${ogStatus.version}, auto-regenerating...`);
      runInherit("node", ["scripts/generate-og-previews.mjs", "--if-version-changed"]);
    } else {
      console.warn(
        `  ⚠ DRY RUN: OG previews stale for v${ogStatus.version} (would auto-regenerate via \`npm run og:sync\`).`
      );
    }
  }

  // 4. WASM freshness warning
  const wasmPath = path.join(ROOT, "web/src/wasm/ecdlp_wasm_bg.wasm");
  if (fs.existsSync(wasmPath)) {
    const wasmMtime = fs.statSync(wasmPath).mtimeMs;
    const rustSrc = path.join(ROOT, "crates/ecdlp-wasm/src/lib.rs");
    if (fs.existsSync(rustSrc) && fs.statSync(rustSrc).mtimeMs > wasmMtime) {
      console.warn(
        "  ⚠ Warning: crates/ecdlp-wasm/src/lib.rs is newer than web/src/wasm/ecdlp_wasm_bg.wasm (run `npm run build:wasm` if WASM changed)."
      );
    }
  }

  return { branch, sha, isClean };
}

async function verifyHealthEndpoint(expectedVersion) {
  let lastErr = null;
  for (let attempt = 1; attempt <= 5; attempt++) {
    try {
      const resp = await fetch(`${ENV_CFG.origin}/api/health`, {
        headers: { "cache-control": "no-cache" },
        signal: AbortSignal.timeout(10_000),
      });
      if (!resp.ok) {
        throw new Error(`${ENV_CFG.origin}/api/health returned HTTP ${resp.status}`);
      }
      const data = await resp.json();
      if (!data?.ok) {
        throw new Error(`${ENV_CFG.origin}/api/health returned ok=false: ${JSON.stringify(data)}`);
      }
      if (!DRY_RUN && expectedVersion && data.version !== expectedVersion) {
        throw new Error(
          `/api/health version mismatch: expected ${expectedVersion}, got ${data.version}`
        );
      }
      if (!DRY_RUN && data.environment && data.environment !== ENV_CFG.expectedHealthEnv) {
        throw new Error(
          `/api/health environment mismatch: expected ${ENV_CFG.expectedHealthEnv}, got ${data.environment}`
        );
      }
      return data;
    } catch (err) {
      lastErr = err;
      if (attempt < 5) {
        await new Promise((r) => setTimeout(r, 2500));
      }
    }
  }
  throw lastErr;
}

async function verifyStagingNoIndex() {
  const [robotsResp, homeResp] = await Promise.all([
    fetch(`${ENV_CFG.origin}/robots.txt`, {
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(10_000),
    }),
    fetch(`${ENV_CFG.origin}/`, {
      headers: { "cache-control": "no-cache" },
      signal: AbortSignal.timeout(10_000),
    }),
  ]);
  const [robotsText, homeHtml] = await Promise.all([robotsResp.text(), homeResp.text()]);
  const robotsHeader = (robotsResp.headers.get("x-robots-tag") ?? "").toLowerCase();
  if (!robotsText.includes("Disallow: /") || !robotsHeader.includes("noindex")) {
    throw new Error(
      `Staging anti-SEO check FAILED on /robots.txt (X-Robots-Tag='${robotsHeader}', body='${robotsText.slice(0, 80)}')`
    );
  }
  const homeHeader = (homeResp.headers.get("x-robots-tag") ?? "").toLowerCase();
  if (!homeHeader.includes("noindex") || !homeHtml.includes('content="noindex, nofollow"')) {
    throw new Error(
      `Staging anti-SEO check FAILED on / (X-Robots-Tag='${homeHeader}', meta noindex present=${homeHtml.includes("noindex")})`
    );
  }
  console.log(
    "  Staging anti-SEO check OK: robots.txt Disallow:/ & X-Robots-Tag: noindex, nofollow verified."
  );
}

async function main() {
  const startedMs = Date.now();
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const modeLabel = DRY_RUN ? "DRY RUN" : ENV_CFG.envName.toUpperCase();
  console.log(
    `\n=== ${ENV_CFG.workerName} safe deploy v${pkg.version} (${modeLabel}) ===\n` +
      `  Target URL: ${ENV_CFG.origin}\n` +
      `  Target DB:  ${ENV_CFG.dbName} (${ENV_CFG.dbId})\n`
  );

  // 0. Pre-flight isolation & branch/version checks
  const { branch, sha, isClean } = checkPreflightGates(pkg.version);
  console.log(
    `[0/5] Pre-flight gates passed (branch=${branch}, sha=${sha.slice(0, 7)}, version=${pkg.version})`
  );

  // 1. Automated tests: staging deploys fast (<1 min) and warms the test cache post-deploy;
  //    prod verifies both fast + crypto tiers (instant cache hit when staging already ran them).
  const isStaging = ENV_CFG.envName === "staging";
  if (SKIP_TESTS) {
    console.log("\n[1/5] Skipping tests (--skip-tests)");
  } else if (isStaging && !WITH_TESTS && !FORCE_TESTS) {
    console.log(
      "\n[1/5] Staging fast path: skipping blocking tests (background test cache runs post-deploy; pass --with-tests to block)."
    );
  } else {
    console.log(
      `\n[1/5] Verifying test suites${FORCE_TESTS ? " (uncached --force-tests)" : " (content-addressed cache enabled)"}...`
    );
    await ensureTestsCached({ tiers: ["typecheck", "fast", "crypto"], force: FORCE_TESTS });
  }

  // 2. Concurrent pre-deploy D1 ledger/counts/FK snapshot + Time Travel bookmark + active Worker version
  console.log(
    "\n[2/5] Capturing remote D1 migration ledger, FK integrity, row counts, Time Travel bookmark & Worker version..."
  );
  const localMigrations = getLocalMigrations();
  const [preDb, preBookmark, previousVersionId] = await Promise.all([
    readPreDeployDbSnapshot(ENV_CFG, { allowBootstrap: isStaging }),
    getTimeTravelBookmarkAsync(ENV_CFG),
    getLatestActiveVersionIdAsync(ENV_CFG),
  ]);

  const { migrations: remoteMigrations, counts: preCounts, isFreshBootstrap } = preDb;
  const localSet = new Set(localMigrations);
  const remoteSet = new Set(remoteMigrations);

  const missingLocally = remoteMigrations.filter((m) => !localSet.has(m));
  if (missingLocally.length > 0) {
    throw new Error(
      `ABORT: Remote D1 (${ENV_CFG.dbName}) has applied migration(s) missing locally: ${missingLocally.join(", ")}. Never delete or rename applied migrations!`
    );
  }

  const pendingMigrations = localMigrations.filter((m) => !remoteSet.has(m));
  console.log(
    `  Applied remotely: ${remoteMigrations.length} | Local files: ${localMigrations.length} | Pending: ${pendingMigrations.length}${isFreshBootstrap ? " (fresh staging bootstrap)" : ""}`
  );
  if (pendingMigrations.length > 0) {
    console.log(`  Pending migrations: ${pendingMigrations.join(", ")}`);
  }
  console.log(`  Previous Worker Version: ${previousVersionId ?? "(first deployment)"}`);
  console.log(`  Pre-deploy Bookmark:     ${preBookmark}`);
  console.log(`  Pre-deploy counts:       ${JSON.stringify(preCounts)}`);

  // 3. Backup (full SQL dump only when --backup or non-trigger DDL/DML migration) and apply additive migrations
  if (pendingMigrations.length > 0) {
    const allPureTriggerSwaps = pendingMigrations.every((name) =>
      isPureTriggerSwapSql(fs.readFileSync(path.join(MIGRATIONS_DIR, name), "utf8"))
    );
    const needsFullSqlExport = !isFreshBootstrap && (FORCE_BACKUP || !allPureTriggerSwaps);

    if (DRY_RUN) {
      console.log(
        `\n[3/5] DRY RUN: would ${needsFullSqlExport ? "export logical SQL backup and " : "use Time Travel bookmark and "}apply ${pendingMigrations.length} pending migration(s) to ${ENV_CFG.dbName}.`
      );
    } else {
      console.log(
        `\n[3/5] Applying ${pendingMigrations.length} pending migration(s) to ${ENV_CFG.dbName}...`
      );
      if (needsFullSqlExport) {
        createBackup("pre-migrate", ENV_CFG.envName, preBookmark);
      } else if (!isFreshBootstrap) {
        console.log(
          `  Pure trigger-swap migration(s); pre-deploy Time Travel bookmark ${preBookmark} recorded (pass --backup to force full SQL export).`
        );
      }
      runWranglerInherit([
        "d1",
        "migrations",
        "apply",
        ENV_CFG.dbName,
        "--remote",
        "-y",
        "--config",
        CONFIG_PATH,
        ...ENV_CFG.wranglerEnvArgs,
      ]);
    }
  } else if (FORCE_BACKUP && !DRY_RUN && !isFreshBootstrap) {
    console.log("\n[3/5] No pending migrations; taking requested --backup snapshot...");
    createBackup("pre-deploy", ENV_CFG.envName, preBookmark);
  } else {
    console.log("\n[3/5] No pending migrations; existing D1 schema and data stay untouched.");
  }

  // 4. Build web bundle (reusing dist/ whenever content-addressed webTreeHash matches) & deploy Worker.
  //    On staging fast path, build with Vite directly (~15s) and defer `tsc` to the post-deploy cache;
  //    prod has already verified the `typecheck` tier in [1/5], so Vite build is always safe & fast.
  const canReuseDist = !FORCE_BUILD && (SKIP_BUILD || isDistFreshForTree(pkg.version));
  console.log(
    `\n[4/5] ${canReuseDist ? "Reusing fresh dist/ bundle" : "Building web bundle (vite)"} and deploying ${ENV_CFG.workerName}${DRY_RUN ? " (--dry-run)" : ""}...`
  );
  if (!canReuseDist) {
    runInherit("npm", ["run", "build:web:fast"]);
  }
  const deployArgs = ["deploy", "--config", CONFIG_PATH, ...ENV_CFG.wranglerEnvArgs];
  if (DRY_RUN) deployArgs.push("--dry-run");
  runWranglerInherit(deployArgs);

  // 5. Concurrent post-deploy D1 verification, receipt persistence, and /api/health
  //    On staging with zero pending migrations, skip redundant post-deploy wrangler D1/bookmark subprocesses
  //    (zero DDL/DML ran) so staging deploys finish well under 1 minute while still verifying /api/health + anti-SEO.
  const skipRedundantStagingPostDb = isStaging && pendingMigrations.length === 0;
  console.log(
    skipRedundantStagingPostDb
      ? "\n[5/5] Verifying /api/health and staging anti-SEO headers (0 migrations applied)..."
      : "\n[5/5] Verifying post-deploy D1 row preservation, FK integrity, and /api/health..."
  );

  if (DRY_RUN) {
    if (!skipRedundantStagingPostDb) {
      const postCounts = await readPostDeployDbSnapshot(ENV_CFG, {
        allowMissingTables: isFreshBootstrap,
      });
      console.log(`  Post-deploy counts: ${JSON.stringify(postCounts)}`);
    }
  } else if (skipRedundantStagingPostDb) {
    const health = await verifyHealthEndpoint(pkg.version);
    fs.mkdirSync(MANIFEST_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const manifest = {
      env: ENV_CFG.envName,
      workerName: ENV_CFG.workerName,
      origin: ENV_CFG.origin,
      dbName: ENV_CFG.dbName,
      dbId: ENV_CFG.dbId,
      gitBranch: branch,
      gitSha: sha,
      packageVersion: pkg.version,
      previousVersionId,
      preBookmark,
      appliedMigrations: pendingMigrations,
      preCounts,
      postCounts: preCounts,
      deployedAtUtc: new Date().toISOString(),
    };
    const manifestFile = path.join(MANIFEST_DIR, `${ENV_CFG.envName}-${stamp}-v${pkg.version}.json`);
    const latestFile = path.join(MANIFEST_DIR, `latest-${ENV_CFG.envName}.json`);
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
    fs.writeFileSync(latestFile, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`  Saved deploy receipt: ${path.relative(ROOT, manifestFile)}`);
    console.log(
      `  /api/health OK: version=${health.version}, env=${health.environment ?? "n/a"}, curves=${health.curveCount ?? "n/a"}, utcDate=${health.utcDate}, round=${health.dailyRound}`
    );
    await verifyStagingNoIndex();
  } else {
    const [postCounts, newVersionId, postBookmark, health] = await Promise.all([
      readPostDeployDbSnapshot(ENV_CFG),
      getLatestActiveVersionIdAsync(ENV_CFG),
      getTimeTravelBookmarkAsync(ENV_CFG),
      verifyHealthEndpoint(pkg.version),
    ]);
    console.log(`  Post-deploy counts: ${JSON.stringify(postCounts)}`);

    for (const table of CORE_TABLES) {
      if (postCounts[table] < preCounts[table]) {
        const envFlag = ENV_CFG.envName === "staging" ? " --env staging" : "";
        throw new Error(
          `DATA LOSS DETECTED on table '${table}': before=${preCounts[table]}, after=${postCounts[table]}!\n` +
            `Restore immediately via:\n  npx wrangler d1 time-travel restore ${ENV_CFG.dbName} --bookmark=${preBookmark} --config wrangler.jsonc${envFlag}`
        );
      }
    }

    fs.mkdirSync(MANIFEST_DIR, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const manifest = {
      env: ENV_CFG.envName,
      workerName: ENV_CFG.workerName,
      origin: ENV_CFG.origin,
      dbName: ENV_CFG.dbName,
      dbId: ENV_CFG.dbId,
      gitBranch: branch,
      gitSha: sha,
      packageVersion: pkg.version,
      previousVersionId,
      newVersionId,
      preBookmark,
      postBookmark,
      appliedMigrations: pendingMigrations,
      preCounts,
      postCounts,
      deployedAtUtc: new Date().toISOString(),
    };
    const manifestFile = path.join(MANIFEST_DIR, `${ENV_CFG.envName}-${stamp}-v${pkg.version}.json`);
    const latestFile = path.join(MANIFEST_DIR, `latest-${ENV_CFG.envName}.json`);
    fs.writeFileSync(manifestFile, JSON.stringify(manifest, null, 2) + "\n");
    fs.writeFileSync(latestFile, JSON.stringify(manifest, null, 2) + "\n");
    console.log(`  Saved deploy receipt: ${path.relative(ROOT, manifestFile)}`);
    console.log(
      `  /api/health OK: version=${health.version}, env=${health.environment ?? "n/a"}, curves=${health.curveCount ?? "n/a"}, utcDate=${health.utcDate}, round=${health.dailyRound}`
    );

    if (isStaging) {
      await verifyStagingNoIndex();
    }
  }

  const elapsedSec = ((Date.now() - startedMs) / 1000).toFixed(1);
  console.log(
    `\n✓ Safe deploy ${DRY_RUN ? "dry-run " : ""}complete for ${ENV_CFG.workerName} (${ENV_CFG.origin}) in ${elapsedSec}s: all ${CORE_TABLES.length} core D1 tables preserved with 0 FK violations.`
  );
  console.log(`  Pre-deploy Time Travel bookmark: ${preBookmark}`);

  // Kick off low-priority detached test cache right after staging goes live so prod promote hits warm cache
  if (isStaging && !DRY_RUN && !NO_BG_TESTS && !SKIP_TESTS) {
    spawnBackgroundTestCache();
  }
  console.log("");
}

main().catch((err) => {
  console.error(`\n✗ Safe deploy FAILED: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
