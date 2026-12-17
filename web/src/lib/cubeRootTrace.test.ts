import { describe, expect, it } from "vitest";
import {
  computeCubeRootTrace,
  DEPLOYED_CURVE_EXPOSURE,
  fp2Eq,
  fp2Pow,
  TOY_PAIRING,
} from "./cubeRootTrace";

describe("Cube-root pairing Gaussian-period rational-series engine (cubeRootTrace)", () => {
  it("verifies exact mu_97 subgroup, Frobenius base-field collapse, subproduct tree, and recovery for all 96/96 secrets", () => {
    const { p, r, d, g, H } = TOY_PAIRING;
    expect(p).toBe(1163);
    expect(r).toBe(97);
    expect(d).toBe(8);
    expect(fp2Eq(fp2Pow(g, r), { re: 1, im: 0 })).toBe(true);
    expect(H).toContain(p % r);

    const sample = computeCubeRootTrace(41);
    expect(sample.cosets).toHaveLength(12);
    // Every single coset has exact 0 imaginary part and a unique base-field fingerprint
    const fps = new Set<number>();
    for (const coset of sample.cosets) {
      expect(coset.imaginarySum).toBe(0);
      expect(coset.exponents).toHaveLength(8);
      fps.add(coset.fingerprint);
    }
    expect(fps.size).toBe(12);

    // Subproduct tree collapses into F_1163[X] from Level 1 onward and root D(X) is palindromic
    expect(sample.treeA).toHaveLength(4);
    expect(sample.treeA[1].map((n) => n.label)).toEqual([
      "pair {1, 96}",
      "pair {33, 64}",
      "pair {22, 75}",
      "pair {47, 50}",
    ]);
    for (const row of sample.treeA) {
      for (const node of row) {
        expect(node.label).not.toContain("undefined");
      }
    }
    for (let lvl = 1; lvl < sample.treeA.length; lvl++) {
      for (const node of sample.treeA[lvl]) {
        expect(node.inBaseField).toBe(true);
      }
    }
    expect(sample.rootDenA[0]).toBe(1);
    expect(sample.rootDenA[sample.rootDenA.length - 1]).toBe(1);
    for (let i = 0; i < sample.rootDenA.length; i++) {
      expect(sample.rootDenA[i]).toBe(sample.rootDenA[sample.rootDenA.length - 1 - i]);
    }

    // Exhaustive recovery check across every single secret scalar a in 1..96
    for (let a = 1; a < r; a++) {
      const tr = computeCubeRootTrace(a);
      expect(tr.verifiedMatch, `failed recovery for secret a=${a}`).toBe(true);
      expect(tr.recoveredSecret).toBe(a);
      for (const s of tr.streamA) {
        expect(s.fingerprint).toBe(s.directCheck);
      }
      for (const s of tr.streamB) {
        expect(s.fingerprint).toBe(s.directCheck);
      }
      expect(tr.searchProbes.length).toBeLessThanOrEqual(4);
      expect(tr.searchProbes[tr.searchProbes.length - 1].cmp).toBe(0);
    }
  });

  it("keeps deployed curve exposure invariants consistent across pairing and prime curves", () => {
    expect(DEPLOYED_CURVE_EXPOSURE.length).toBeGreaterThanOrEqual(9);
    const bls381 = DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === "bls12-381")!;
    expect(bls381.unconditionalWorkLog2).toBeLessThan(bls381.nfsColdLog2!);
    expect(bls381.ramLog2Bytes).toBeGreaterThan(90);

    const bls184 = DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === "bls12-184")!;
    expect(bls184.unconditionalWorkLog2).toBeLessThan(bls184.rhoLog2);
    expect(bls184.ramLog2Bytes).toBeLessThan(55);

    const bn128 = DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === "bn-128")!;
    expect(bn128.unconditionalWorkLog2).toBeLessThan(bn128.rhoLog2);
    expect(bn128.ramLog2Bytes).toBeLessThan(55);

    const prime = DEPLOYED_CURVE_EXPOSURE.find((c) => c.id === "prime-curves")!;
    expect(prime.unconditionalWorkLog2).toBeNull();
    expect(prime.ramLog2Bytes).toBeNull();
  });
});
