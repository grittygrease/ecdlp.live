import { describe, expect, it } from "vitest";
import { ALL_CURVES, type CurveId } from "@worker/curves";
import type { CurveOverviewItem } from "@/lib/api";
import {
  evaluatePredictedZone,
  selectHomeHighlights,
} from "@/lib/predictedZone";

const CURVES_BY_ID = new Map(ALL_CURVES.map((c) => [c.id, c]));

function makeCurveItem(
  curveId: CurveId,
  record: {
    id: number;
    handle: string;
    solveMs: number;
    computeMs?: number | null;
    utcDate?: string;
    verifiedAtMs?: number;
  } | null
): CurveOverviewItem {
  const meta = CURVES_BY_ID.get(curveId);
  if (!meta) throw new Error(`Unknown curve ${curveId}`);
  return {
    ...meta,
    dailySolveCount: record ? 1 : 0,
    dailyFastestMs: record ? record.solveMs : null,
    dailyFirstBlood: null,
    allTimeRecord: record
      ? {
          id: record.id,
          utcDate: record.utcDate ?? "2026-12-09",
          round: 34657012,
          handle: record.handle,
          solveMs: record.solveMs,
          computeMs: record.computeMs ?? null,
          verifiedAtMs: record.verifiedAtMs ?? 1796800000000,
        }
      : null,
    totalCurveSolves: record ? 1 : 0,
  };
}

describe("predictedZone evaluation & homepage highlight ranking", () => {
  it("classifies current on-model production Prime and Pairing records as inside the predicted zone", () => {
    // Live production Prime records (Dec 9, 2026)
    expect(evaluatePredictedZone(18, 848, "prime").outsidePredictedZone).toBe(false); // ECDLP-36
    expect(evaluatePredictedZone(26, 748, "prime").outsidePredictedZone).toBe(false); // ECDLP-52
    expect(evaluatePredictedZone(32, 655, "prime").outsidePredictedZone).toBe(false); // ECDLP-64
    expect(evaluatePredictedZone(40, 609, "prime").outsidePredictedZone).toBe(false); // ECDLP-80
    expect(evaluatePredictedZone(48, 32_084, "prime").outsidePredictedZone).toBe(false); // ECDLP-96
    expect(evaluatePredictedZone(54, 44_012_637, "prime").outsidePredictedZone).toBe(false); // ECCp-109
    expect(evaluatePredictedZone(56, 104_581_055, "prime").outsidePredictedZone).toBe(false); // secp112r1

    // Live production Pairing records (Dec 9, 2026)
    expect(evaluatePredictedZone(18, 636, "pairing").outsidePredictedZone).toBe(false); // SS-36
    expect(evaluatePredictedZone(26, 757, "pairing").outsidePredictedZone).toBe(false); // SS-52
    expect(evaluatePredictedZone(34, 815, "pairing").outsidePredictedZone).toBe(false); // SS-128
    expect(evaluatePredictedZone(42, 1_327, "pairing").outsidePredictedZone).toBe(false); // SS-192
    expect(evaluatePredictedZone(47, 8_141_717, "pairing").outsidePredictedZone).toBe(false); // BN-96
    expect(evaluatePredictedZone(49, 4_368, "pairing").outsidePredictedZone).toBe(false); // SS-256 (floor ~2.87s)
    expect(evaluatePredictedZone(52, 6_176_126, "pairing").outsidePredictedZone).toBe(false); // MNT4-126 (floor ~25.9s)
  });

  it("flags breaks strictly faster than the predicted cone lower edge as outsidePredictedZone", () => {
    const eccp109Fast = evaluatePredictedZone(54, 15_000, "prime"); // floor ~60s
    expect(eccp109Fast.outsidePredictedZone).toBe(true);
    expect(eccp109Fast.decadesBelowFloor).toBeGreaterThan(0.5);

    const ss256Fast = evaluatePredictedZone(49, 1_800, "pairing"); // floor ~2.87s
    expect(ss256Fast.outsidePredictedZone).toBe(true);
    expect(ss256Fast.decadesBelowFloor).toBeGreaterThan(0.15);

    const mnt6Fast = evaluatePredictedZone(54, 30_000, "pairing"); // floor ~114s
    expect(mnt6Fast.outsidePredictedZone).toBe(true);

    // Warm-ups below minPredictedZoneBits never trigger even at 1ms
    expect(evaluatePredictedZone(18, 1, "prime").outsidePredictedZone).toBe(false);
    expect(evaluatePredictedZone(32, 1, "prime").outsidePredictedZone).toBe(false);
    expect(evaluatePredictedZone(26, 1, "pairing").outsidePredictedZone).toBe(false);
  });

  it("returns only the hardest curve when no break falls outside the predicted zone", () => {
    const curves = [
      makeCurveItem("ecdlp-96", { id: 10, handle: "Hatted_Magi", solveMs: 32_084 }),
      makeCurveItem("eccp-109", { id: 11, handle: "Hatted_Magi", solveMs: 44_012_637 }),
      makeCurveItem("secp112r1", { id: 12, handle: "MAXSIM", solveMs: 104_581_055 }),
    ];

    const res = selectHomeHighlights(curves, "prime");
    expect(res.primary?.curve.id).toBe("secp112r1");
    expect(res.primary?.zone.outsidePredictedZone).toBe(false);
    expect(res.mostImpressive).toBeNull();
  });

  it("highlights BOTH the hardest curve and the most impressive outlier when they differ (Prime)", () => {
    const curves = [
      makeCurveItem("ecdlp-96", { id: 10, handle: "speedy", solveMs: 300 }), // outside (~0.73s floor)
      makeCurveItem("eccp-109", { id: 11, handle: "breakthrough", solveMs: 5_000 }), // deeper outside (~60s floor)
      makeCurveItem("secp112r1", { id: 12, handle: "MAXSIM", solveMs: 104_581_055 }), // hardest, on-model
    ];

    const res = selectHomeHighlights(curves, "prime");
    expect(res.primary?.curve.id).toBe("secp112r1");
    expect(res.primary?.zone.outsidePredictedZone).toBe(false);
    expect(res.mostImpressive?.curve.id).toBe("eccp-109");
    expect(res.mostImpressive?.zone.outsidePredictedZone).toBe(true);
    expect(res.mostImpressive?.record.id).toBe(11);
  });

  it("highlights BOTH Best pairing break and Most impressive when an auxiliary pairing break drops below the cone", () => {
    const curves = [
      makeCurveItem("ss-256", { id: 201, handle: "Hatted_Magi", solveMs: 1_500 }), // outside (~2.87s floor)
      makeCurveItem("mnt4-126", { id: 202, handle: "Raullen", solveMs: 6_176_126 }), // hardest pairing, on-model
    ];

    const res = selectHomeHighlights(curves, "pairing");
    expect(res.primary?.curve.id).toBe("mnt4-126");
    expect(res.mostImpressive?.curve.id).toBe("ss-256");
    expect(res.mostImpressive?.zone.outsidePredictedZone).toBe(true);
  });

  it("deduplicates into a single row when the hardest curve IS also the most impressive break outside the predicted zone", () => {
    const curves = [
      makeCurveItem("eccp-109", { id: 11, handle: "Hatted_Magi", solveMs: 44_012_637 }),
      makeCurveItem("eccp-131", { id: 13, handle: "oracle", solveMs: 300_000 }), // 5m vs ~2.2d floor
    ];

    const res = selectHomeHighlights(curves, "prime");
    expect(res.primary?.curve.id).toBe("eccp-131");
    expect(res.primary?.zone.outsidePredictedZone).toBe(true);
    expect(res.mostImpressive).toBeNull();
  });

  it("uses server-verified solveMs and ignores spoofed self-reported computeMs", () => {
    const curves = [
      makeCurveItem("eccp-109", {
        id: 11,
        handle: "spoofer",
        solveMs: 44_012_637,
        computeMs: 1, // self-reported 1ms must NOT trigger outside-predicted-zone highlight
      }),
      makeCurveItem("secp112r1", { id: 12, handle: "MAXSIM", solveMs: 104_581_055 }),
    ];

    const res = selectHomeHighlights(curves, "prime");
    expect(res.primary?.curve.id).toBe("secp112r1");
    expect(res.mostImpressive).toBeNull();
  });

  it("prioritizes production canary breaches globally without duplicating the row", () => {
    const curves = [
      makeCurveItem("secp112r1", { id: 12, handle: "MAXSIM", solveMs: 104_581_055 }),
      makeCurveItem("secp256k1", { id: 999, handle: "quantum", solveMs: 60_000 }),
    ];

    const primeRes = selectHomeHighlights(curves, "prime");
    expect(primeRes.primary?.curve.id).toBe("secp256k1");
    expect(primeRes.mostImpressive).toBeNull();

    const pairingRes = selectHomeHighlights(curves, "pairing");
    expect(pairingRes.primary?.curve.id).toBe("secp256k1");
    expect(pairingRes.mostImpressive).toBeNull();
  });
});
