#!/usr/bin/env node
/**
 * Shared Wrangler CLI and D1 query helpers for deploy, backup, rollback, and staging clone scripts.
 * Uses the local node_modules/.bin/wrangler directly (avoiding repeated npx startup overhead)
 * and supports batched + concurrent D1 inspection queries.
 */
import { execFile, execFileSync, spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { CONFIG_PATH, CORE_TABLES, ROOT } from "./env-config.mjs";

const execFileAsync = promisify(execFile);

const LOCAL_WRANGLER = path.join(
  ROOT,
  "node_modules",
  ".bin",
  process.platform === "win32" ? "wrangler.cmd" : "wrangler"
);
const HAS_LOCAL_WRANGLER = fs.existsSync(LOCAL_WRANGLER);

function wranglerInvocation(args) {
  if (HAS_LOCAL_WRANGLER) {
    return { cmd: LOCAL_WRANGLER, args };
  }
  return { cmd: "npx", args: ["wrangler", ...args] };
}

export function errorOutputText(err) {
  if (!err || typeof err !== "object") return String(err);
  const parts = [err.message, err.stdout, err.stderr].filter(Boolean);
  return parts.map((p) => (Buffer.isBuffer(p) ? p.toString("utf8") : String(p))).join("\n");
}

export function runCapture(cmd, args) {
  return execFileSync(cmd, args, {
    cwd: ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  }).trim();
}

export function runInherit(cmd, args, extraEnv) {
  execFileSync(cmd, args, {
    cwd: ROOT,
    stdio: "inherit",
    ...(extraEnv ? { env: { ...process.env, ...extraEnv } } : {}),
  });
}

export function runJson(cmd, args) {
  return JSON.parse(runCapture(cmd, args));
}

export function runWranglerCapture(args) {
  const inv = wranglerInvocation(args);
  return runCapture(inv.cmd, inv.args);
}

export function runWranglerInherit(args, extraEnv) {
  const inv = wranglerInvocation(args);
  runInherit(inv.cmd, inv.args, extraEnv);
}

/**
 * Runs a Wrangler command streaming stdout/stderr live to the terminal while also
 * capturing combined text (e.g., to extract `Current Version ID:` from `wrangler deploy`
 * without spawning an extra `wrangler deployments list` cold start).
 */
export function runWranglerTeeAsync(args, extraEnv) {
  const inv = wranglerInvocation(args);
  return new Promise((resolve, reject) => {
    const child = spawn(inv.cmd, inv.args, {
      cwd: ROOT,
      stdio: ["inherit", "pipe", "pipe"],
      ...(extraEnv ? { env: { ...process.env, ...extraEnv } } : {}),
    });
    let output = "";
    child.stdout.on("data", (chunk) => {
      process.stdout.write(chunk);
      output += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      process.stderr.write(chunk);
      output += chunk.toString("utf8");
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(output);
      else reject(new Error(`wrangler ${args[0] ?? ""} exited with code ${code ?? "unknown"}`));
    });
  });
}

export function runWranglerJson(args) {
  return JSON.parse(runWranglerCapture(args));
}

export async function runWranglerJsonAsync(args) {
  const inv = wranglerInvocation(args);
  const { stdout } = await execFileAsync(inv.cmd, inv.args, {
    cwd: ROOT,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
  });
  return JSON.parse(stdout.trim());
}

export function d1Query(envCfg, sql) {
  return runWranglerJson([
    "d1",
    "execute",
    envCfg.dbName,
    "--remote",
    "--json",
    "--config",
    CONFIG_PATH,
    ...envCfg.wranglerEnvArgs,
    "--command",
    sql,
  ]);
}

export async function d1QueryAsync(envCfg, sql) {
  return runWranglerJsonAsync([
    "d1",
    "execute",
    envCfg.dbName,
    "--remote",
    "--json",
    "--config",
    CONFIG_PATH,
    ...envCfg.wranglerEnvArgs,
    "--command",
    sql,
  ]);
}

export function coreCountsSelectSql() {
  const selectExprs = CORE_TABLES.map((t) => `(SELECT COUNT(*) FROM ${t}) AS ${t}`).join(", ");
  return `SELECT ${selectExprs};`;
}

export function parseCoreCountsRow(row) {
  if (!row) throw new Error("Failed to query remote D1 core table counts");
  const counts = {};
  for (const t of CORE_TABLES) {
    counts[t] = Number(row[t] ?? 0);
  }
  return counts;
}

export function readCoreCounts(envCfg, { allowMissingTables = false } = {}) {
  try {
    const [res] = d1Query(envCfg, coreCountsSelectSql());
    return parseCoreCountsRow(res?.results?.[0]);
  } catch (err) {
    const msg = errorOutputText(err);
    if (allowMissingTables && /no such table/i.test(msg)) {
      return Object.fromEntries(CORE_TABLES.map((t) => [t, 0]));
    }
    throw err;
  }
}

export function assertNoFkViolations(fkResult) {
  const violations = fkResult?.results ?? [];
  if (violations.length > 0) {
    throw new Error(
      `D1 foreign key integrity check failed with ${violations.length} violation(s): ${JSON.stringify(violations)}`
    );
  }
}

/**
 * Batches migration ledger, core table counts, and foreign key integrity check into a SINGLE
 * remote D1 round-trip (eliminating 2 extra Wrangler cold starts).
 */
export async function readPreDeployDbSnapshot(envCfg, { allowBootstrap = false } = {}) {
  const combinedSql = [
    "SELECT name FROM d1_migrations ORDER BY id ASC;",
    coreCountsSelectSql(),
    "PRAGMA foreign_key_check;",
  ].join(" ");

  try {
    const results = await d1QueryAsync(envCfg, combinedSql);
    const migrations = (results[0]?.results ?? []).map((r) => String(r.name));
    const counts = parseCoreCountsRow(results[1]?.results?.[0]);
    assertNoFkViolations(results[2]);
    return { migrations, counts, isFreshBootstrap: allowBootstrap && migrations.length === 0 };
  } catch (err) {
    const msg = errorOutputText(err);
    if (allowBootstrap && /no such table/i.test(msg)) {
      return {
        migrations: [],
        counts: Object.fromEntries(CORE_TABLES.map((t) => [t, 0])),
        isFreshBootstrap: true,
      };
    }
    throw err;
  }
}

/**
 * Batches foreign key integrity check and core table counts into ONE remote D1 round-trip.
 */
export async function readPostDeployDbSnapshot(envCfg, { allowMissingTables = false } = {}) {
  const combinedSql = `PRAGMA foreign_key_check; ${coreCountsSelectSql()}`;
  try {
    const results = await d1QueryAsync(envCfg, combinedSql);
    assertNoFkViolations(results[0]);
    return parseCoreCountsRow(results[1]?.results?.[0]);
  } catch (err) {
    const msg = errorOutputText(err);
    if (allowMissingTables && /no such table/i.test(msg)) {
      return Object.fromEntries(CORE_TABLES.map((t) => [t, 0]));
    }
    throw err;
  }
}

export async function getTimeTravelBookmarkAsync(envCfg) {
  const parsed = await runWranglerJsonAsync([
    "d1",
    "time-travel",
    "info",
    envCfg.dbName,
    "--json",
    "--config",
    CONFIG_PATH,
    ...envCfg.wranglerEnvArgs,
  ]);
  return parsed.bookmark;
}

export async function getLatestActiveVersionIdAsync(envCfg) {
  try {
    const parsed = await runWranglerJsonAsync([
      "deployments",
      "list",
      "--json",
      "--config",
      CONFIG_PATH,
      ...envCfg.wranglerEnvArgs,
    ]);
    const list = Array.isArray(parsed) ? parsed : parsed?.items ?? parsed?.deployments ?? [];
    if (!Array.isArray(list) || list.length === 0) return null;
    const sorted = [...list].sort(
      (a, b) => Date.parse(b.created_on ?? 0) - Date.parse(a.created_on ?? 0)
    );
    return sorted[0]?.versions?.[0]?.version_id ?? null;
  } catch {
    return null;
  }
}

/**
 * Returns true if a SQL migration file modifies ONLY triggers (`DROP TRIGGER` / `CREATE TRIGGER`)
 * and performs no table DDL or row mutations. Properly tracks nested `CASE ... END` blocks inside
 * `BEGIN ... END;` trigger bodies.
 */
export function isPureTriggerSwapSql(rawSql) {
  const cleaned = rawSql
    .replace(/--[^\r\n]*/g, "")
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/'(?:''|[^'])*'/g, "''")
    .trim();
  if (!cleaned) return true;

  // Split into top-level statements while respecting BEGIN...END and CASE...END nesting
  const statements = [];
  let depth = 0;
  let start = 0;
  const tokenRe = /\b(BEGIN|CASE|END)\b|;/gi;
  for (const m of cleaned.matchAll(tokenRe)) {
    const tok = m[0].toUpperCase();
    if (tok === "BEGIN" || tok === "CASE") {
      depth++;
    } else if (tok === "END") {
      depth = Math.max(0, depth - 1);
    } else if (tok === ";" && depth === 0) {
      const stmt = cleaned.slice(start, m.index).trim();
      if (stmt) statements.push(stmt);
      start = m.index + 1;
    }
  }
  const trailing = cleaned.slice(start).trim();
  if (trailing) statements.push(trailing);

  return statements.every((stmt) =>
    /^(?:DROP\s+TRIGGER|CREATE\s+(?:TEMP\s+|TEMPORARY\s+)?TRIGGER)\b/i.test(stmt)
  );
}
