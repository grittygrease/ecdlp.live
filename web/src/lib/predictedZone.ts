import type { CurveOverviewItem } from "@/lib/api";
import type { CurveTrack } from "@worker/curves";

/**
 * Shared generic-scaling predicted zone model used by both:
 *   1. /hall-of-fame scaling chart (Danger Zone lower boundary & outlier callout)
 *   2. Homepage bottom highlight ranking ("Latest frontier break" + "Most impressive")
 *
 * Reference ray: expected wall-clock time at ~10^12 ops/s (fast multi-GPU rig / NFS equivalent).
 * Predicted zone: smoothly narrowing cone around the reference ray matching the
 * visual scaling cone drawn in HallOfFameScalingChart.tsx. Any verified wall-clock
 * solve strictly below `predictedFloorLogSec` lies in the Danger Zone (outside the
 * predicted zone).
 */

export const RATE_REF_OPS_PER_SEC = 1e12;
export const RATE_FAST_OPS_PER_SEC = 1e13;
export const LOG10_2 = Math.LOG10E * Math.LN2;

/** Minimum effective security bits eligible for predicted-zone anomaly detection. */
export function minPredictedZoneBits(track: CurveTrack): number {
  return track === "pairing" ? 34 : 40;
}

/** Pure log-linear generic scaling reference: log10(2^bits / opsPerSec). */
export function expectedLogSec(
  effectiveSecurityBits: number,
  opsPerSec: number = RATE_REF_OPS_PER_SEC
): number {
  return effectiveSecurityBits * LOG10_2 - Math.log10(opsPerSec);
}

/**
 * Half-width of the predicted scaling cone in log10(seconds) (decades),
 * smoothly narrowing as effective security bits increase.
 * Matches the rendered narrowing cone in HallOfFameScalingChart.tsx to ~0.01 decades.
 */
export function predictedConeHalfDecades(
  effectiveSecurityBits: number,
  track: CurveTrack
): number {
  if (track === "pairing") {
    return Math.max(0.8, 2.62 - 0.0175 * (effectiveSecurityBits - 30));
  }
  return Math.max(0.8, 2.8 - 0.018 * (effectiveSecurityBits - 36));
}

export interface PredictedZoneEvaluation {
  eligible: boolean;
  /** Reference ray log10(seconds) at 10^12 ops/s. */
  expectedRefLogSec: number;
  /** Lower edge of the predicted cone in log10(seconds); below this is the Danger Zone. */
  predictedFloorLogSec: number;
  /** Lower edge of the predicted cone in seconds. */
  predictedFloorSec: number;
  /** Observed duration in log10(seconds). */
  observedLogSec: number;
  /** True when observed time is strictly faster than the predicted cone lower edge. */
  outsidePredictedZone: boolean;
  /** Positive orders of magnitude (decades) faster than the predicted floor, or 0 if inside/above. */
  decadesBelowFloor: number;
}

/**
 * Evaluate a verified wall-clock solve time (`solveMs`) against the track's predicted cone.
 * Always pass server-verified `solveMs` (never self-reported `computeMs`) for public ranking.
 */
export function evaluatePredictedZone(
  effectiveSecurityBits: number,
  durationMs: number,
  track: CurveTrack
): PredictedZoneEvaluation {
  const expectedRefLogSec = expectedLogSec(effectiveSecurityBits, RATE_REF_OPS_PER_SEC);
  const halfDecades = predictedConeHalfDecades(effectiveSecurityBits, track);
  const predictedFloorLogSec = expectedRefLogSec - halfDecades;
  const predictedFloorSec = Math.pow(10, predictedFloorLogSec);
  const sec = Math.max(durationMs / 1000, 1e-4);
  const observedLogSec = Math.log10(sec);
  const eligible = effectiveSecurityBits >= minPredictedZoneBits(track);
  const rawBelow = predictedFloorLogSec - observedLogSec;
  const outsidePredictedZone = eligible && rawBelow > 0;

  return {
    eligible,
    expectedRefLogSec,
    predictedFloorLogSec,
    predictedFloorSec,
    observedLogSec,
    outsidePredictedZone,
    decadesBelowFloor: outsidePredictedZone ? rawBelow : 0,
  };
}

export type SolvedCurveOverviewItem = CurveOverviewItem & {
  allTimeRecord: NonNullable<CurveOverviewItem["allTimeRecord"]>;
};

export interface RankedHomeHighlight {
  curve: SolvedCurveOverviewItem;
  record: NonNullable<CurveOverviewItem["allTimeRecord"]>;
  zone: PredictedZoneEvaluation;
  isFirstOnly: boolean;
}

export interface HomeHighlightSelection {
  /** Hardest broken curve on the active track (or global production canary breach). */
  primary: RankedHomeHighlight | null;
  /**
   * Most impressive break strictly outside the predicted zone, shown as a second highlight
   * row only when one exists and differs from `primary`.
   */
  mostImpressive: RankedHomeHighlight | null;
}

/**
 * Select homepage bottom highlights:
 *  - `primary`: global production canary breach if any exists, otherwise the hardest broken
 *    curve on `activeTrack` (highest `effectiveSecurityBits`, tie-broken by most recent
 *    verification, then group bit width).
 *  - `mostImpressive`: among solved curves in the evaluated pool that break strictly below
 *    their track's predicted zone (verified wall-clock `solveMs`), pick the one furthest
 *    below the predicted cone floor (`decadesBelowFloor`). Omit if none exists or if it is
 *    already the same curve as `primary`.
 */
export function selectHomeHighlights(
  curves: readonly CurveOverviewItem[],
  activeTrack: CurveTrack
): HomeHighlightSelection {
  const allSolved = curves.filter(
    (c): c is SolvedCurveOverviewItem => c.allTimeRecord !== null
  );
  if (allSolved.length === 0) {
    return { primary: null, mostImpressive: null };
  }

  const prodBreaches = allSolved.filter((c) => c.belowProductionLine);
  const trackSolved = allSolved.filter((c) => c.track === activeTrack);
  const primaryPool =
    prodBreaches.length > 0
      ? prodBreaches
      : trackSolved.length > 0
        ? trackSolved
        : allSolved;

  const sortedPrimary = [...primaryPool].sort((a, b) => {
    if (a.belowProductionLine !== b.belowProductionLine) {
      return a.belowProductionLine ? -1 : 1;
    }
    if (a.effectiveSecurityBits !== b.effectiveSecurityBits) {
      return b.effectiveSecurityBits - a.effectiveSecurityBits;
    }
    const aTime = a.allTimeRecord.verifiedAtMs ?? 0;
    const bTime = b.allTimeRecord.verifiedAtMs ?? 0;
    if (aTime !== bTime) return bTime - aTime;
    return b.bits - a.bits;
  });

  const top = sortedPrimary[0];
  const topZone = evaluatePredictedZone(
    top.effectiveSecurityBits,
    top.allTimeRecord.solveMs,
    top.track
  );
  const primary: RankedHomeHighlight = {
    curve: top,
    record: top.allTimeRecord,
    zone: topZone,
    isFirstOnly: (top.totalCurveSolves ?? 0) === 1,
  };

  // Evaluate outliers on the active track (plus any global production breaches) using verified solveMs
  const outlierPoolMap = new Map<string, SolvedCurveOverviewItem>();
  for (const c of trackSolved) outlierPoolMap.set(c.id, c);
  for (const c of prodBreaches) outlierPoolMap.set(c.id, c);
  const outlierPool =
    outlierPoolMap.size > 0 ? [...outlierPoolMap.values()] : allSolved;

  const outliers = outlierPool
    .map((curve) => ({
      curve,
      zone: evaluatePredictedZone(
        curve.effectiveSecurityBits,
        curve.allTimeRecord.solveMs,
        curve.track
      ),
    }))
    .filter((item) => item.zone.outsidePredictedZone)
    .sort((a, b) => {
      if (Math.abs(b.zone.decadesBelowFloor - a.zone.decadesBelowFloor) > 1e-9) {
        return b.zone.decadesBelowFloor - a.zone.decadesBelowFloor;
      }
      if (a.curve.effectiveSecurityBits !== b.curve.effectiveSecurityBits) {
        return b.curve.effectiveSecurityBits - a.curve.effectiveSecurityBits;
      }
      if (a.curve.allTimeRecord.solveMs !== b.curve.allTimeRecord.solveMs) {
        return a.curve.allTimeRecord.solveMs - b.curve.allTimeRecord.solveMs;
      }
      return (b.curve.allTimeRecord.verifiedAtMs ?? 0) - (a.curve.allTimeRecord.verifiedAtMs ?? 0);
    });

  const bestOutlier = outliers[0] ?? null;
  if (!bestOutlier || bestOutlier.curve.id === primary.curve.id) {
    return { primary, mostImpressive: null };
  }

  return {
    primary,
    mostImpressive: {
      curve: bestOutlier.curve,
      record: bestOutlier.curve.allTimeRecord,
      zone: bestOutlier.zone,
      isFirstOnly: (bestOutlier.curve.totalCurveSolves ?? 0) === 1,
    },
  };
}
