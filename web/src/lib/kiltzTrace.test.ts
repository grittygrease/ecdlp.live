import { describe, expect, it } from "vitest";
import {
  buildKiltz3DCubePoints,
  buildKiltzTraceForSecret,
  clipWallPlanesToCube,
  computeKiltzCubeIntersection,
  dot4,
  KILTZ_SLICE_Z4,
  KILTZ_TOY_ELL,
  KILTZ_TOY_R,
  makeKiltzIsotropicPlane,
} from "./kiltzTrace";

describe("Kiltz Dec 2026 E^4 isotropic-plane zero-locus trace (kiltzTrace)", () => {
  it("verifies self-orthogonality, M * M^T = 19 * I_4, 4/4 slice lines, and unique root for all 19 secrets", () => {
    for (let d = 0; d < KILTZ_TOY_ELL; d++) {
      const trace = buildKiltzTraceForSecret(d);

      // Self-orthogonal isotropic plane V_d = <u(d), v(d)>
      expect(dot4(trace.u, trace.u) % KILTZ_TOY_ELL).toBe(0);
      expect(dot4(trace.v, trace.v) % KILTZ_TOY_ELL).toBe(0);
      expect(dot4(trace.u, trace.v) % KILTZ_TOY_ELL).toBe(0);

      // Lemma 16.1: M * M^T = ell * I_4 and every row lies in V_d^perp = V_d mod ell
      for (let i = 0; i < 4; i++) {
        expect(((dot4(trace.M[i], trace.u) % KILTZ_TOY_ELL) + KILTZ_TOY_ELL) % KILTZ_TOY_ELL).toBe(0);
        expect(((dot4(trace.M[i], trace.v) % KILTZ_TOY_ELL) + KILTZ_TOY_ELL) % KILTZ_TOY_ELL).toBe(0);
        for (let j = 0; j < 4; j++) {
          expect(dot4(trace.M[i], trace.M[j])).toBe(i === j ? KILTZ_TOY_ELL : 0);
        }
      }

      // All 4 zero hyperplanes appear on the 7x7 cross-section z = (z1, z2, 1, 2) mod 7
      expect(trace.sliceCells).toHaveLength(KILTZ_TOY_R * KILTZ_TOY_R);
      for (const count of trace.rowCellCounts) {
        expect(count).toBeGreaterThan(0);
      }

      // Polynomial test F(W, u(X)) == W^4 (mod 19) uniquely singles out X = d
      const matches = trace.candidates.filter((c) => c.isMatch).map((c) => c.x);
      expect(matches).toEqual([d]);
      expect(trace.uniqueRoot).toBe(d);
      expect(trace.candidates[d].matchedRows).toEqual([0, 1, 2, 3]);

      // Exact cumulative 343 -> 49 -> 7 -> 1 mod-7 wall intersection on the z4 = 2 slice
      const inter = computeKiltzCubeIntersection(trace.M, KILTZ_TOY_R, KILTZ_SLICE_Z4);
      expect(inter.wall1Pts).toHaveLength(KILTZ_TOY_R * KILTZ_TOY_R);
      expect(inter.linePts).toHaveLength(KILTZ_TOY_R);
      expect(inter.uniquePt.hitRows).toContain(inter.order[0]);
      expect(inter.uniquePt.hitRows).toContain(inter.order[1]);
      expect(inter.uniquePt.hitRows).toContain(inter.order[2]);
    }
  });

  it("computes exact 343-point 3D torsion cubes (49 zeros per wall) and valid clipped wall sheets", () => {
    const trace = buildKiltzTraceForSecret(13);
    const cubePts = buildKiltz3DCubePoints(trace.M, KILTZ_TOY_R, KILTZ_SLICE_Z4);
    expect(cubePts).toHaveLength(KILTZ_TOY_R ** 3);
    for (let i = 0; i < 4; i++) {
      const zerosOnWall = cubePts.filter((p) => p.hitRows.includes(i));
      expect(zerosOnWall).toHaveLength(KILTZ_TOY_R * KILTZ_TOY_R);
      const sheets = clipWallPlanesToCube(trace.M[i], KILTZ_TOY_R, KILTZ_SLICE_Z4);
      expect(sheets.length).toBeGreaterThanOrEqual(2);
      for (const poly of sheets) {
        expect(poly.length).toBeGreaterThanOrEqual(3);
        for (const v of poly) {
          expect(v.x).toBeGreaterThanOrEqual(-1e-5);
          expect(v.x).toBeLessThanOrEqual(KILTZ_TOY_R - 1 + 1e-5);
          expect(v.y).toBeGreaterThanOrEqual(-1e-5);
          expect(v.y).toBeLessThanOrEqual(KILTZ_TOY_R - 1 + 1e-5);
          expect(v.z).toBeGreaterThanOrEqual(-1e-5);
          expect(v.z).toBeLessThanOrEqual(KILTZ_TOY_R - 1 + 1e-5);
        }
      }
    }
  });

  it("ensures distinct secrets produce pairwise trivially intersecting planes in F_19^4", () => {
    const planes = Array.from({ length: KILTZ_TOY_ELL }, (_, d) => {
      const { u, v } = makeKiltzIsotropicPlane(d);
      const pts = new Set<string>();
      for (let a = 0; a < KILTZ_TOY_ELL; a++) {
        for (let b = 0; b < KILTZ_TOY_ELL; b++) {
          const w = [0, 1, 2, 3].map((k) => (a * u[k] + b * v[k]) % KILTZ_TOY_ELL);
          pts.add(w.join(","));
        }
      }
      return pts;
    });

    for (let x1 = 0; x1 < KILTZ_TOY_ELL; x1++) {
      for (let x2 = x1 + 1; x2 < KILTZ_TOY_ELL; x2++) {
        let overlap = 0;
        for (const p of planes[x1]) {
          if (planes[x2].has(p)) overlap += 1;
        }
        expect(overlap).toBe(1); // Only (0, 0, 0, 0)
      }
    }
  });
});
