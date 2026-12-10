import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

/**
 * Lists tracked + untracked (non-ignored) repository files matching the given
 * path specs via git, returning sorted relative POSIX paths that exist on disk.
 */
function listRepoFiles(pathSpecs) {
  const out = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--", ...pathSpecs],
    { cwd: ROOT, encoding: "utf8", maxBuffer: 32 * 1024 * 1024 }
  );
  const seen = new Set();
  for (const rel of out.split("\0")) {
    if (!rel) continue;
    const abs = path.join(ROOT, rel);
    if (fs.existsSync(abs) && fs.statSync(abs).isFile()) {
      seen.add(rel);
    }
  }
  return [...seen].sort();
}

/** Deterministic content hash across a sorted list of repo-relative files. */
export function hashRepoFiles(relPaths) {
  const h = crypto.createHash("sha256");
  for (const rel of [...new Set(relPaths)].sort()) {
    const abs = path.join(ROOT, rel);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isFile()) continue;
    h.update(rel);
    h.update("\0");
    h.update(fs.readFileSync(abs));
    h.update("\0");
  }
  return h.digest("hex");
}

/**
 * Content hash for the built web bundle (`dist/`). Independent of commit SHA so
 * squashing `staging` -> `main` reuses the exact verified `dist/` without rebuilding.
 */
export function computeWebTreeHash() {
  const files = listRepoFiles([
    "web",
    "worker/src",
    "package.json",
    "vite.config.ts",
    "tsconfig.json",
    "tsconfig.build.json",
  ]).filter((rel) => !rel.endsWith(".test.ts") && !rel.endsWith(".test.tsx"));
  return hashRepoFiles(files);
}

/**
 * Content hash for fast tests (UI, protocol, API, DB, social, layouts).
 * Any edit to app source, tests, or migrations invalidates this hash.
 */
export function computeFastTestTreeHash() {
  const files = listRepoFiles([
    "web/src",
    "web/index.html",
    "worker/src",
    "migrations",
    "package.json",
    "vitest.config.ts",
  ]);
  return hashRepoFiles(files);
}

/**
 * Content hash for pure 40-curve BigInt + Python independent-audit verification
 * (`crypto.test.ts`). Only cryptographic primitives, curve parameters, and the
 * independent verifier invalidate this hash, so UI/route edits keep it cached.
 */
export function computeCryptoCoreTreeHash() {
  const files = listRepoFiles([
    "worker/src/curves.ts",
    "worker/src/crypto.ts",
    "worker/src/fourq.ts",
    "worker/src/drandVerify.ts",
    "worker/src/specialKeys.ts",
    "worker/src/transparencyLog.ts",
    "worker/src/roughtime.ts",
    "worker/src/crypto.test.ts",
    "worker/src/transparencyLog.test.ts",
    "scripts/independent-verify-bundle.py",
    "vitest.config.ts",
  ]);
  return hashRepoFiles(files);
}

/**
 * Content hash for Worker + SQLite D1 quarantine and canary-banner end-to-end
 * suites (`pending.test.ts`, `banner.test.ts`). Invalidated by Worker route,
 * DB/migration, or quarantine UI edits, independent of unrelated frontend pages.
 */
export function computeE2eQuarantineTreeHash() {
  const files = listRepoFiles([
    "worker/src/curves.ts",
    "worker/src/crypto.ts",
    "worker/src/fourq.ts",
    "worker/src/drandVerify.ts",
    "worker/src/specialKeys.ts",
    "worker/src/transparencyLog.ts",
    "worker/src/roughtime.ts",
    "worker/src/durationFormat.ts",
    "worker/src/index.ts",
    "worker/src/db",
    "worker/src/pending.test.ts",
    "worker/src/banner.test.ts",
    "worker/src/transparencyLog.test.ts",
    "web/src/components/HowItWorksPage.tsx",
    "web/src/components/CanaryMatrix.tsx",
    "web/src/lib/format.ts",
    "web/src/lib/protocolSpec.ts",
    "migrations",
    "vitest.config.ts",
  ]);
  return hashRepoFiles(files);
}

/** Backwards-compatible combined hash across both heavy crypto + E2E suites. */
export function computeCryptoTestTreeHash() {
  return crypto
    .createHash("sha256")
    .update(computeCryptoCoreTreeHash())
    .update("\0")
    .update(computeE2eQuarantineTreeHash())
    .digest("hex");
}

export function writeWebBuildStampFile({ version, clean, gitHead } = {}) {
  const pkg = version
    ? { version }
    : JSON.parse(fs.readFileSync(path.join(ROOT, "package.json"), "utf8"));
  const resolvedHead =
    gitHead ??
    execFileSync("git", ["rev-parse", "HEAD"], {
      cwd: ROOT,
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  const resolvedClean =
    typeof clean === "boolean"
      ? clean
      : execFileSync("git", ["status", "--porcelain"], {
          cwd: ROOT,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim().length === 0;
  const webTreeHash = computeWebTreeHash();
  const stampDir = path.join(ROOT, ".wrangler");
  fs.mkdirSync(stampDir, { recursive: true });
  const stamp = {
    version: pkg.version,
    gitHead: resolvedHead,
    clean: resolvedClean,
    webTreeHash,
    builtAtUtc: new Date().toISOString(),
  };
  fs.writeFileSync(
    path.join(stampDir, "web-build-stamp.json"),
    JSON.stringify(stamp, null, 2) + "\n"
  );
  return stamp;
}

const isCli =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isCli && process.argv.includes("--write-web-stamp")) {
  writeWebBuildStampFile();
}
