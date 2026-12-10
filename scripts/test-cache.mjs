#!/usr/bin/env node
/**
 * Two-tier content-addressed test runner & cache for ecdlp.live.
 *
 * Splits Vitest into:
 *   - `fast`   (12 quick UI, protocol, API, DB, social & chart suites)
 *   - `crypto` (3 heavy 40-curve BigInt / Python independent-audit suites)
 *
 * Results are cached in `.wrangler/test-cache.json` keyed by content tree hashes
 * (independent of git commit SHA), so tests run asynchronously right after staging
 * deploys and hit cache instantly when squashing staging -> main for production.
 *
 * Usage:
 *   node scripts/test-cache.mjs               # ensure both fast + crypto pass (using cache)
 *   node scripts/test-cache.mjs --fast        # fast tier only
 *   node scripts/test-cache.mjs --crypto      # crypto tier only
 *   node scripts/test-cache.mjs --force       # bypass cache and re-run selected tiers
 *   node scripts/test-cache.mjs --status      # print cache HIT/MISS status
 *   node scripts/test-cache.mjs --background  # run uncached tiers detached at low priority
 */
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  computeCryptoTestTreeHash,
  computeFastTestTreeHash,
  computeWebTreeHash,
} from "./tree-hash.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const WRANGLER_DIR = path.join(ROOT, ".wrangler");
const CACHE_PATH = path.join(WRANGLER_DIR, "test-cache.json");
const BG_LOCK_PATH = path.join(WRANGLER_DIR, "bg-test.lock.json");
const BG_LOG_PATH = path.join(WRANGLER_DIR, "bg-test-cache.log");
const CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export const FAST_TEST_FILES = [
  "worker/src/protocolAndHof.test.ts",
  "worker/src/db.test.ts",
  "worker/src/social.test.ts",
  "worker/src/scoreArrival.test.ts",
  "worker/src/solar.test.ts",
  "worker/src/specialKeys.test.ts",
  "worker/src/startDate.test.ts",
  "worker/src/proofOgImage.test.ts",
  "web/src/lib/chartLabelLayout.test.ts",
  "web/src/lib/movTrace.test.ts",
  "web/src/lib/offlineBundleVerify.test.ts",
  "web/src/lib/predictedZone.test.ts",
];

export const CRYPTO_TEST_FILES = [
  "worker/src/crypto.test.ts",
  "worker/src/pending.test.ts",
  "worker/src/banner.test.ts",
];

const TIER_SPEC = {
  typecheck: {
    label: "typecheck (tsc -p tsconfig.build.json --noEmit)",
    kind: "tsc",
    computeHash: computeWebTreeHash,
  },
  fast: {
    label: "fast (UI, protocol, API, DB, social)",
    kind: "vitest",
    files: FAST_TEST_FILES,
    computeHash: computeFastTestTreeHash,
    maxWorkers: "2",
  },
  crypto: {
    label: "crypto (40-curve vectors, Python audit, canary E2E)",
    kind: "vitest",
    files: CRYPTO_TEST_FILES,
    computeHash: computeCryptoTestTreeHash,
    maxWorkers: "2",
  },
};

export const ALL_TIERS = ["typecheck", "fast", "crypto"];

export function readTestCache() {
  if (!fs.existsSync(CACHE_PATH)) return {};
  try {
    return JSON.parse(fs.readFileSync(CACHE_PATH, "utf8")) || {};
  } catch {
    return {};
  }
}

function writeTestCache(cache) {
  fs.mkdirSync(WRANGLER_DIR, { recursive: true });
  fs.writeFileSync(CACHE_PATH, JSON.stringify(cache, null, 2) + "\n", "utf8");
}

function isFreshEntry(entry, expectedHash) {
  if (!entry || entry.treeHash !== expectedHash) return false;
  const ts = Date.parse(entry.passedAtUtc || "");
  if (!Number.isFinite(ts)) return false;
  return Date.now() - ts < CACHE_TTL_MS;
}

function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

function readBgLock() {
  if (!fs.existsSync(BG_LOCK_PATH)) return null;
  try {
    const data = JSON.parse(fs.readFileSync(BG_LOCK_PATH, "utf8"));
    if (isPidAlive(data?.pid)) return data;
  } catch {}
  return null;
}

export function getTestCacheStatus(tiers = ALL_TIERS) {
  const cache = readTestCache();
  const result = {};
  for (const tier of tiers) {
    const spec = TIER_SPEC[tier];
    const hash = spec.computeHash();
    const entry = cache[tier];
    result[tier] = {
      hit: isFreshEntry(entry, hash),
      treeHash: hash,
      cachedAtUtc: entry?.passedAtUtc ?? null,
      durationSec: entry?.durationSec ?? null,
    };
  }
  return result;
}

function runTier(tier, hash) {
  const spec = TIER_SPEC[tier];
  const started = Date.now();
  let res;
  if (spec.kind === "tsc") {
    console.log("  ▶ Running typecheck tier (tsc -p tsconfig.build.json --noEmit)...");
    const tscBin = path.join(ROOT, "node_modules", ".bin", "tsc");
    res = spawnSync(tscBin, ["-p", "tsconfig.build.json", "--noEmit"], {
      cwd: ROOT,
      stdio: "inherit",
      env: process.env,
    });
  } else {
    console.log(
      `  ▶ Running ${tier} test tier (${spec.files.length} files, maxWorkers=${spec.maxWorkers})...`
    );
    const vitestBin = path.join(ROOT, "node_modules", ".bin", "vitest");
    res = spawnSync(
      vitestBin,
      ["run", `--maxWorkers=${spec.maxWorkers}`, ...spec.files],
      {
        cwd: ROOT,
        stdio: "inherit",
        env: process.env,
      }
    );
  }
  if (res.status !== 0) {
    throw new Error(`Verification ${tier} tier failed (exit ${res.status ?? "unknown"})`);
  }
  const durationSec = Number(((Date.now() - started) / 1000).toFixed(1));
  const latestCache = readTestCache();
  latestCache[tier] = {
    treeHash: hash,
    passedAtUtc: new Date().toISOString(),
    durationSec,
    files: spec.files ? spec.files.length : 1,
  };
  writeTestCache(latestCache);
  console.log(`  ✓ ${tier} tier passed in ${durationSec}s (cached ${hash.slice(0, 12)})`);
}

/**
 * Ensures the requested verification tiers pass for the current working tree, using
 * cached content-addressed results when fresh. If a matching background test
 * run is already in progress, waits briefly for it instead of duplicating CPU work.
 */
export async function ensureTestsCached({
  tiers = ALL_TIERS,
  force = false,
  skipBgWait = false,
} = {}) {
  const status = getTestCacheStatus(tiers);

  // If a detached post-staging test job is already running for this exact tree, wait for it
  // (never wait on our own PID when invoked as --bg-worker).
  if (!force && !skipBgWait) {
    const activeBg = readBgLock();
    const allNeededMatchBg =
      activeBg &&
      activeBg.pid !== process.pid &&
      tiers.every(
        (t) => status[t].hit || activeBg.hashes?.[t] === status[t].treeHash
      );
    if (allNeededMatchBg && tiers.some((t) => !status[t].hit)) {
      console.log(
        `  ⏳ Background verification runner (pid ${activeBg.pid}) is already verifying this exact tree; waiting for completion...`
      );
      while (isPidAlive(activeBg.pid)) {
        await new Promise((r) => setTimeout(r, 2000));
        const refreshed = getTestCacheStatus(tiers);
        if (tiers.every((t) => refreshed[t].hit)) break;
      }
    }
  }

  const finalStatus = getTestCacheStatus(tiers);
  for (const tier of tiers) {
    const info = finalStatus[tier];
    if (!force && info.hit) {
      console.log(
        `  ✓ ${tier} tier CACHE HIT (${info.treeHash.slice(0, 12)}, passed ${info.cachedAtUtc}, ${info.durationSec}s)`
      );
      continue;
    }
    runTier(tier, info.treeHash);
  }
}

/**
 * Spawns a detached low-priority background verification run after staging deploys so
 * typecheck + fast + crypto tests complete and populate `.wrangler/test-cache.json`
 * before production promote.
 */
export function spawnBackgroundTestCache() {
  const status = getTestCacheStatus(ALL_TIERS);
  if (ALL_TIERS.every((t) => status[t].hit)) {
    console.log("  ✓ Verification cache already warm (typecheck + fast + crypto; 0 background work).");
    return { spawned: false, reason: "already_warm" };
  }

  const activeBg = readBgLock();
  if (activeBg) {
    if (ALL_TIERS.every((t) => activeBg.hashes?.[t] === status[t].treeHash)) {
      console.log(
        `  ✓ Background verification cache run already in progress for this tree (pid ${activeBg.pid}).`
      );
      return { spawned: false, reason: "already_running", pid: activeBg.pid };
    }
    // Supersede outdated background run for an older tree
    try {
      process.kill(activeBg.pid, "SIGTERM");
    } catch {}
  }

  fs.mkdirSync(WRANGLER_DIR, { recursive: true });
  const logFd = fs.openSync(BG_LOG_PATH, "w");
  const scriptPath = fileURLToPath(import.meta.url);
  const child = spawn(
    "nice",
    ["-n", "15", process.execPath, scriptPath, "--bg-worker"],
    {
      cwd: ROOT,
      detached: true,
      stdio: ["ignore", logFd, logFd],
      env: process.env,
    }
  );
  child.unref();
  fs.closeSync(logFd);

  fs.writeFileSync(
    BG_LOCK_PATH,
    JSON.stringify(
      {
        pid: child.pid,
        startedAtUtc: new Date().toISOString(),
        hashes: Object.fromEntries(ALL_TIERS.map((t) => [t, status[t].treeHash])),
      },
      null,
      2
    ) + "\n"
  );

  const missing = ALL_TIERS.filter((t) => !status[t].hit);
  console.log(
    `  ↻ Started low-priority background verification (pid ${child.pid}, tiers=${missing.join("+")}, log=.wrangler/bg-test-cache.log).`
  );
  return { spawned: true, pid: child.pid, missing };
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli) {
  const flags = new Set(process.argv.slice(2));
  const selected = [];
  if (flags.has("--typecheck")) selected.push("typecheck");
  if (flags.has("--fast")) selected.push("fast");
  if (flags.has("--crypto")) selected.push("crypto");
  const tiers = selected.length > 0 ? selected : ALL_TIERS;

  if (flags.has("--status")) {
    const status = getTestCacheStatus(ALL_TIERS);
    const webHash = computeWebTreeHash();
    const stampPath = path.join(WRANGLER_DIR, "web-build-stamp.json");
    let distHit = false;
    if (fs.existsSync(stampPath) && fs.existsSync(path.join(ROOT, "dist", "index.html"))) {
      try {
        const st = JSON.parse(fs.readFileSync(stampPath, "utf8"));
        distHit = st.webTreeHash === webHash;
      } catch {}
    }
    const bg = readBgLock();
    console.log(`dist/ build:     ${distHit ? "HIT" : "MISS"} (${webHash.slice(0, 12)})`);
    for (const t of ALL_TIERS) {
      const info = status[t];
      console.log(
        `${(t + " tier:").padEnd(16)} ${info.hit ? "HIT" : "MISS"} (${info.treeHash.slice(0, 12)}${info.cachedAtUtc ? `, ${info.cachedAtUtc}` : ""})`
      );
    }
    if (bg) {
      console.log(`background:      RUNNING (pid ${bg.pid}, started ${bg.startedAtUtc})`);
    }
    process.exit(0);
  }

  if (flags.has("--background")) {
    spawnBackgroundTestCache();
    process.exit(0);
  }

  const isBgWorker = flags.has("--bg-worker");
  try {
    await ensureTestsCached({
      tiers,
      force: flags.has("--force"),
      skipBgWait: isBgWorker,
    });
  } catch (err) {
    console.error(`✗ Test cache run failed: ${err instanceof Error ? err.message : String(err)}`);
    process.exitCode = 1;
  } finally {
    if (isBgWorker) {
      try {
        const lock = JSON.parse(fs.readFileSync(BG_LOCK_PATH, "utf8"));
        if (lock?.pid === process.pid) fs.unlinkSync(BG_LOCK_PATH);
      } catch {}
    }
  }
}
