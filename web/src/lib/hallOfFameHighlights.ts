import type {
  HallOfFameCurveRecord,
  HallOfFameDailyLeader,
  HallOfFameResponse,
  HallOfFameSolver,
} from "@/lib/api";
import { formatCompactDurationMs, formatReadableUtcDate } from "@/lib/format";
import { CURVE_PRESENTATION } from "@/lib/humanCopy";
import {
  DRAND_QUICKNET,
  getCurveMeta,
  type CurveId,
} from "@worker/curves";

/**
 * Curves for which ecdlp.live ships built-in browser WASM or prebuilt Rust CLI solvers
 * are excluded from Hall of Fame rendering (they remain active on all ladders and curve pages).
 */
export const HOF_EXCLUDED_TOOL_CURVES: ReadonlySet<CurveId> = new Set([
  "ecdlp-36",
  "ecdlp-52",
  "ecdlp-64",
  "ss-36",
  "ss-52",
]);

/** Curves solved under 1 second are dominated by network/beacon jitter and excluded from Hall of Fame rendering. */
export const HOF_MIN_SOLVE_MS = 1000;

/**
 * Returns true when a curve should be omitted from Hall of Fame rendering:
 * either we provide built-in solver tools for it, or its fastest verified break is under 1s.
 */
export function isHallOfFameExcludedCurve(
  curveId: CurveId,
  fastestSolveMs: number | null | undefined
): boolean {
  if (HOF_EXCLUDED_TOOL_CURVES.has(curveId)) return true;
  if (typeof fastestSolveMs === "number" && fastestSolveMs < HOF_MIN_SOLVE_MS) return true;
  return false;
}

export type HallOfFameHighlight =
  | {
      key: string;
      kind: "breakthrough";
      kicker: string;
      curveId: CurveId;
      curveLabel: string;
      accent: string;
      isBreach?: boolean;
      metricText: string;
      log2Work: number;
      rhoApprox?: boolean;
      workUnit: string;
      footnote: string;
      to: string;
      title: string;
    }
  | {
      key: string;
      kind: "player";
      kicker: string;
      handle: string;
      metricText: string;
      footnote: string;
      to: string;
      title: string;
    };

function shortCurveName(curveId: CurveId): string {
  if (curveId === "ed25519") return "Ed25519";
  if (curveId === "ed448") return "Ed448";
  if (curveId === "fourq") return "FourQ";
  if (curveId === "brainpoolp256r1") return "BP256r1";
  return CURVE_PRESENTATION[curveId].curveName;
}

function workUnitForCurve(curveId: CurveId): string {
  const meta = getCurveMeta(curveId);
  const parts = meta.expectedRhoOps.split(" ");
  return parts.length > 1 ? parts.slice(1).join(" ") : "ops";
}

function pickHardestBroken(
  records: readonly HallOfFameCurveRecord[],
  track: "prime" | "pairing"
): HallOfFameCurveRecord | null {
  const solved = records.filter(
    (r) =>
      !getCurveMeta(r.curveId).nonNumsTrapdoor &&
      (r.track ?? getCurveMeta(r.curveId).track) === track &&
      r.totalSolves > 0 &&
      r.fastestRecord !== null
  );
  if (solved.length === 0) return null;
  solved.sort((a, b) => {
    const aBits = a.effectiveSecurityBits ?? getCurveMeta(a.curveId).effectiveSecurityBits;
    const bBits = b.effectiveSecurityBits ?? getCurveMeta(b.curveId).effectiveSecurityBits;
    if (aBits !== bBits) return bBits - aBits;
    if (a.bits !== b.bits) return b.bits - a.bits;
    return (a.fastestRecord?.solveMs ?? Infinity) - (b.fastestRecord?.solveMs ?? Infinity);
  });
  return solved[0];
}

function summarizeCurveList(curveIds: readonly CurveId[]): string {
  const sorted = [...curveIds].sort((a, b) => {
    const ma = getCurveMeta(a);
    const mb = getCurveMeta(b);
    return mb.effectiveSecurityBits - ma.effectiveSecurityBits || mb.bits - ma.bits;
  });
  const shown = sorted.slice(0, 3).map(shortCurveName);
  return sorted.length > 3 ? `${shown.join(", ")} +${sorted.length - 3}` : shown.join(", ");
}

/**
 * Selects up to 4 archival "stathead" highlights for the Hall of Fame:
 *  1. Hardest Prime breakthrough (upgrading to Production canary breach if any exists)
 *  2. Hardest Pairing breakthrough
 *  3. Most #1 all-time curve records held by one solver
 *  4. Most daily #1 wins since Challenge #1 launch (or widest curve breadth if same solver)
 */
export function selectHallOfFameHighlights(
  data: HallOfFameResponse
): HallOfFameHighlight[] {
  const highlights: HallOfFameHighlight[] = [];
  const solverByHandle = new Map<string, HallOfFameSolver>(
    (data.topSolvers ?? []).map((s) => [s.handle, s])
  );

  const allRecords = data.curveRecords ?? [];
  const eligibleRecords = allRecords.filter(
    (r) =>
      !getCurveMeta(r.curveId).nonNumsTrapdoor &&
      !isHallOfFameExcludedCurve(r.curveId, r.fastestRecord?.solveMs)
  );
  const highlightRecords = eligibleRecords.some((r) => r.totalSolves > 0)
    ? eligibleRecords
    : allRecords;

  // 1. Production canary breach (highest priority) OR hardest Prime frontier break
  const firstCanaryBreach = data.breachedCanaries?.[0] ?? null;
  if (firstCanaryBreach) {
    const pres = CURVE_PRESENTATION[firstCanaryBreach.curveId];
    const dateLabel = formatReadableUtcDate(firstCanaryBreach.utcDate);
    highlights.push({
      key: `breach-${firstCanaryBreach.curveId}`,
      kind: "breakthrough",
      kicker: "Production canary breached",
      curveId: firstCanaryBreach.curveId,
      curveLabel: shortCurveName(firstCanaryBreach.curveId),
      accent: "var(--accent-crimson)",
      isBreach: true,
      metricText: formatCompactDurationMs(firstCanaryBreach.solveMs),
      log2Work: pres.log2Work,
      rhoApprox: pres.rhoApprox,
      workUnit: workUnitForCurve(firstCanaryBreach.curveId),
      footnote: `${firstCanaryBreach.handle} · ${dateLabel}`,
      to: `/proof/${firstCanaryBreach.id}`,
      title: `Inspect verified breach proof #${firstCanaryBreach.id} by ${firstCanaryBreach.handle}`,
    });
  } else {
    const hardestPrime = pickHardestBroken(highlightRecords, "prime");
    if (hardestPrime?.fastestRecord) {
      const rec = hardestPrime.fastestRecord;
      const pres = CURVE_PRESENTATION[hardestPrime.curveId];
      const firstHandle = hardestPrime.firstEverBreak?.handle;
      const dateLabel = formatReadableUtcDate(rec.utcDate);
      const footnote =
        firstHandle && firstHandle !== rec.handle
          ? `${rec.handle} · first ${firstHandle}`
          : `${rec.handle} · ${dateLabel}`;
      highlights.push({
        key: `prime-${hardestPrime.curveId}`,
        kind: "breakthrough",
        kicker: "Prime frontier",
        curveId: hardestPrime.curveId,
        curveLabel: shortCurveName(hardestPrime.curveId),
        accent: pres.accent,
        metricText: formatCompactDurationMs(rec.solveMs),
        log2Work: pres.log2Work,
        rhoApprox: pres.rhoApprox,
        workUnit: workUnitForCurve(hardestPrime.curveId),
        footnote,
        to: `/proof/${rec.id}`,
        title: `Hardest verified prime-curve break: ${pres.curveName} in ${formatCompactDurationMs(rec.solveMs)} by ${rec.handle}`,
      });
    }
  }

  // 2. Hardest Pairing frontier break
  const hardestPairing = pickHardestBroken(highlightRecords, "pairing");
  if (hardestPairing?.fastestRecord) {
    const rec = hardestPairing.fastestRecord;
    const pres = CURVE_PRESENTATION[hardestPairing.curveId];
    const firstHandle = hardestPairing.firstEverBreak?.handle;
    const dateLabel = formatReadableUtcDate(rec.utcDate);
    const footnote =
      firstHandle && firstHandle !== rec.handle
        ? `${rec.handle} · first ${firstHandle}`
        : `${rec.handle} · ${dateLabel}`;
    highlights.push({
      key: `pairing-${hardestPairing.curveId}`,
      kind: "breakthrough",
      kicker: "Pairing frontier",
      curveId: hardestPairing.curveId,
      curveLabel: shortCurveName(hardestPairing.curveId),
      accent: pres.accent,
      metricText: formatCompactDurationMs(rec.solveMs),
      log2Work: pres.log2Work,
      rhoApprox: pres.rhoApprox,
      workUnit: workUnitForCurve(hardestPairing.curveId),
      footnote,
      to: `/proof/${rec.id}`,
      title: `Hardest verified pairing-curve break: ${pres.curveName} in ${formatCompactDurationMs(rec.solveMs)} by ${rec.handle}`,
    });
  }

  // 3. Player with the most #1 all-time curve records (across eligible Hall of Fame curves)
  const recordsByHandle = new Map<
    string,
    { curveIds: CurveId[]; hardestBits: number; fastestMs: number }
  >();
  for (const r of highlightRecords) {
    const f = r.fastestRecord;
    if (!f) continue;
    const bits = r.effectiveSecurityBits ?? getCurveMeta(r.curveId).effectiveSecurityBits;
    const cur = recordsByHandle.get(f.handle) ?? {
      curveIds: [],
      hardestBits: 0,
      fastestMs: Infinity,
    };
    cur.curveIds.push(r.curveId);
    if (bits > cur.hardestBits) cur.hardestBits = bits;
    if (f.solveMs < cur.fastestMs) cur.fastestMs = f.solveMs;
    recordsByHandle.set(f.handle, cur);
  }

  const recordLeaders = [...recordsByHandle.entries()].sort((a, b) => {
    if (b[1].curveIds.length !== a[1].curveIds.length) {
      return b[1].curveIds.length - a[1].curveIds.length;
    }
    if (b[1].hardestBits !== a[1].hardestBits) return b[1].hardestBits - a[1].hardestBits;
    return a[1].fastestMs - b[1].fastestMs;
  });

  const topRecordHolder = recordLeaders[0] ?? null;
  if (topRecordHolder) {
    const [handle, stats] = topRecordHolder;
    const count = stats.curveIds.length;
    highlights.push({
      key: `records-${handle}`,
      kind: "player",
      kicker: "Most #1 records",
      handle,
      metricText: `${count} ${count === 1 ? "curve record" : "curve records"}`,
      footnote: summarizeCurveList(stats.curveIds),
      to: `/solver/${encodeURIComponent(handle)}`,
      title: `${handle} holds ${count} all-time #1 curve ${count === 1 ? "record" : "records"}: ${stats.curveIds.map(shortCurveName).join(", ")}`,
    });
  }

  // 4. Player with most daily #1 wins since Challenge #1 launch (fallback to widest curve coverage if same player)
  const dailyLeaders: readonly HallOfFameDailyLeader[] =
    data.contestDailyLeaders && data.contestDailyLeaders.length > 0
      ? data.contestDailyLeaders
      : (data.topSolvers ?? [])
          .filter((s) => s.firstSeenUtcDate >= DRAND_QUICKNET.announcementDate && s.dailyWins > 0)
          .map((s) => ({
            handle: s.handle,
            dailyWins: s.dailyWins,
            curvesWon: s.curvesBroken.length,
            fastestSolveMs: s.fastestSolveMs,
          }));

  const topDailyWinner = dailyLeaders[0] ?? null;
  const recordHolderHandle = topRecordHolder?.[0] ?? null;

  if (topDailyWinner && topDailyWinner.handle !== recordHolderHandle) {
    const solver = solverByHandle.get(topDailyWinner.handle);
    const curvesCount = solver?.curvesBroken.length ?? topDailyWinner.curvesWon;
    const launchShort = formatReadableUtcDate(DRAND_QUICKNET.announcementDate).replace(/,\s*\d{4}$/, "");
    highlights.push({
      key: `daily-wins-${topDailyWinner.handle}`,
      kind: "player",
      kicker: "Most daily wins",
      handle: topDailyWinner.handle,
      metricText: `${topDailyWinner.dailyWins} ${topDailyWinner.dailyWins === 1 ? "daily win" : "daily wins"}`,
      footnote:
        curvesCount > 0
          ? `${curvesCount} ${curvesCount === 1 ? "curve" : "curves"} broken · since ${launchShort}`
          : `Since ${launchShort}`,
      to: `/solver/${encodeURIComponent(topDailyWinner.handle)}`,
      title: `${topDailyWinner.handle} leads daily #1 finishes since ${formatReadableUtcDate(DRAND_QUICKNET.announcementDate)} UTC`,
    });
  } else {
    // Pick widest distinct-curve breadth (preferring a distinct solver from #3 if tied/available)
    const byBreadth = [...(data.topSolvers ?? [])]
      .filter((s) => s.curvesBroken.length > 0)
      .sort((a, b) => {
        if (b.curvesBroken.length !== a.curvesBroken.length) {
          return b.curvesBroken.length - a.curvesBroken.length;
        }
        const aMax = Math.max(...a.curvesBroken.map((id) => getCurveMeta(id).effectiveSecurityBits));
        const bMax = Math.max(...b.curvesBroken.map((id) => getCurveMeta(id).effectiveSecurityBits));
        if (bMax !== aMax) return bMax - aMax;
        return b.totalSolves - a.totalSolves;
      });
    const breadthPick =
      byBreadth.find((s) => s.handle !== recordHolderHandle) ??
      (topDailyWinner ? solverByHandle.get(topDailyWinner.handle) : null) ??
      byBreadth[0] ??
      null;
    if (breadthPick) {
      const count = breadthPick.curvesBroken.length;
      highlights.push({
        key: `breadth-${breadthPick.handle}`,
        kind: "player",
        kicker: "Most curves broken",
        handle: breadthPick.handle,
        metricText: `${count} ${count === 1 ? "curve" : "curves"} broken`,
        footnote: summarizeCurveList(breadthPick.curvesBroken),
        to: `/solver/${encodeURIComponent(breadthPick.handle)}`,
        title: `${breadthPick.handle} has verified breaks across ${count} distinct curves`,
      });
    }
  }

  return highlights.slice(0, 4);
}
