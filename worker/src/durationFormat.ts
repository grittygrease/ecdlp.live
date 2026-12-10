const pad2 = (n: number) => String(n).padStart(2, "0");
const pad3 = (n: number) => String(n).padStart(3, "0");

/**
 * Exact millisecond duration formatter for local non-network-jittered timings
 * (self-reported local compute, in-browser WASM solver timers, and private admin audit).
 *   < 1s   -> 412ms
 *   < 60s  -> 9.380s
 *   < 60m  -> 1m 31.361s
 *   >= 1h  -> 1h 42m 56s
 */
export function formatExactDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "-";
  const roundedMs = Math.round(ms);
  if (roundedMs < 1000) {
    return `${roundedMs}ms`;
  }
  const totalSec = Math.floor(roundedMs / 1000);
  const remMs = roundedMs % 1000;
  const totalHours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;

  if (totalHours > 0) {
    return `${totalHours.toLocaleString("en-US")}h ${pad2(mins)}m ${pad2(secs)}s`;
  }
  if (mins > 0) {
    return `${mins}m ${pad2(secs)}.${pad3(remMs)}s`;
  }
  return `${secs}.${pad3(remMs)}s`;
}

/**
 * Public wall-clock elapsed duration since 00:00 UTC (detailed view: proof tables,
 * proof certificates, solver profiles, drand history, OG cards).
 * Sub-second scores always render as "<1s" (above the ~100ms global drand propagation floor)
 * while exact solveMs stays in D1/API for tie-breaking and offline audit bundles.
 *   < 1s   -> <1s
 *   < 60s  -> 1.2s, 32.1s, 59.9s (tenths of a second)
 *   < 60m  -> 1m 31.4s (tenths of a second)
 *   >= 1h  -> 1h 42m 56s
 */
export function formatDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "-";
  if (ms < 1000) {
    return "<1s";
  }
  const totalTenths = Math.round(ms / 100);
  if (totalTenths < 600) {
    return `${(totalTenths / 10).toFixed(1)}s`;
  }
  if (totalTenths < 36_000) {
    const mins = Math.floor(totalTenths / 600);
    const remTenths = totalTenths % 600;
    const secs = Math.floor(remTenths / 10);
    const tenth = remTenths % 10;
    return `${mins}m ${pad2(secs)}.${tenth}s`;
  }
  const totalSec = Math.round(ms / 1000);
  const totalHours = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  return `${totalHours.toLocaleString("en-US")}h ${pad2(mins)}m ${pad2(secs)}s`;
}

/**
 * Compact 2-unit wall-clock duration for summary leaderboards, Hall of Fame tiles,
 * and chart readouts:
 *   < 1s   -> <1s
 *   < 60s  -> 1.2s, 10.0s, 42.4s (tenths of a second)
 *   < 60m  -> 4m 19s (or 1m when exact)
 *   < 24h  -> 1h 22m (or 2h when exact)
 *   >= 24h -> 2d 4h  (or 1d when exact)
 */
export function formatCompactDurationMs(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return "-";
  if (ms < 1000) {
    return "<1s";
  }
  const totalTenths = Math.round(ms / 100);
  if (totalTenths < 600) {
    return `${(totalTenths / 10).toFixed(1)}s`;
  }
  const roundedSec = Math.round(ms / 1000);
  if (roundedSec < 3600) {
    const mins = Math.floor(roundedSec / 60);
    const secs = roundedSec % 60;
    return secs === 0 ? `${mins}m` : `${mins}m ${pad2(secs)}s`;
  }
  const roundedMin = Math.round(ms / 60_000);
  if (roundedMin < 1440) {
    const hours = Math.floor(roundedMin / 60);
    const mins = roundedMin % 60;
    return mins === 0 ? `${hours}h` : `${hours}h ${pad2(mins)}m`;
  }
  const roundedHr = Math.round(ms / 3_600_000);
  const days = Math.floor(roundedHr / 24);
  const hours = roundedHr % 24;
  return hours === 0
    ? `${days.toLocaleString("en-US")}d`
    : `${days.toLocaleString("en-US")}d ${hours}h`;
}
