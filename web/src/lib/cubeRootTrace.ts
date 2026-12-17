/**
 * Exact finite-field arithmetic and trace engine for the Dec 2026
 * unconditional cube-root pairing target-group attack walkthrough (/cube-root).
 *
 * Toy curve:
 *   Supersingular E / F_1163 : y^2 = x^3 + x
 *   p = 1163 ≡ 3 (mod 4), #E(F_1163) = 1164 = 12 * 97, embedding degree k = 2.
 *   Target subgroup mu_97 ⊂ F_{1163^2}^* (where F_{1163^2} = F_1163[i] / (i^2 + 1)).
 *   Order-8 subgroup H = <33> = {1, 33, 22, 47, 96, 64, 75, 50} ⊂ F_97^*.
 *   Since k = 2 | 8 and p ≡ -1 = 96 (mod 97) lies in H, Frobenius (x -> x^p)
 *   permutes H, collapsing every Gaussian period T(x) = sum_{h in H} x^h and
 *   every merged rational fraction N(X)/D(X) cleanly into the base field F_1163.
 *
 * Zero mocked numbers: every coset fingerprint, subproduct tree polynomial,
 * streamed coefficient, collision, and binary-search step is computed live.
 */

export interface Fp2 {
  readonly re: number;
  readonly im: number;
}

export interface ToyPairingParams {
  readonly p: number;
  readonly r: number;
  readonly k: number;
  readonly d: number;
  readonly omega: number;
  readonly g: Fp2;
  /** H ordered as 4 conjugate pairs (h, r - h) so Level 1 already lands in F_p[X]. */
  readonly H: readonly number[];
  readonly alpha: number;
  readonly beta: number;
  readonly gamma: number;
  readonly delta: number;
  readonly streamLen: number;
}

export const TOY_PAIRING: ToyPairingParams = {
  p: 1163,
  r: 97,
  k: 2,
  d: 8,
  omega: 33,
  g: { re: 237, im: 435 },
  H: [1, 96, 33, 64, 22, 75, 47, 50],
  alpha: 1,
  beta: 2,
  gamma: 1,
  delta: 2,
  streamLen: 6,
};

const P = TOY_PAIRING.p;
const R = TOY_PAIRING.r;

export function modP(x: number): number {
  const m = x % P;
  return m < 0 ? m + P : m;
}

export function modR(x: number): number {
  const m = x % R;
  return m < 0 ? m + R : m;
}

export function invModR(x: number): number {
  let a = modR(x);
  if (a === 0) throw new Error("Cannot invert 0 mod r");
  let exp = R - 2;
  let res = 1;
  while (exp > 0) {
    if (exp & 1) res = (res * a) % R;
    a = (a * a) % R;
    exp >>= 1;
  }
  return res;
}

export function fp2Add(a: Fp2, b: Fp2): Fp2 {
  return { re: modP(a.re + b.re), im: modP(a.im + b.im) };
}

export function fp2Sub(a: Fp2, b: Fp2): Fp2 {
  return { re: modP(a.re - b.re), im: modP(a.im - b.im) };
}

export function fp2Mul(a: Fp2, b: Fp2): Fp2 {
  return {
    re: modP(a.re * b.re - a.im * b.im),
    im: modP(a.re * b.im + a.im * b.re),
  };
}

export function fp2Pow(base: Fp2, exp: number): Fp2 {
  let e = modR(exp);
  let res: Fp2 = { re: 1, im: 0 };
  let cur = base;
  while (e > 0) {
    if (e & 1) res = fp2Mul(res, cur);
    cur = fp2Mul(cur, cur);
    e >>= 1;
  }
  return res;
}

export function fp2Eq(a: Fp2, b: Fp2): boolean {
  return a.re === b.re && a.im === b.im;
}

export function fp2Compare(a: Fp2, b: Fp2): number {
  if (a.re !== b.re) return a.re - b.re;
  return a.im - b.im;
}

export function formatFp2(v: Fp2): string {
  if (v.im === 0) return `${v.re}`;
  return `${v.re} + ${v.im}i`;
}

/** Signed centered coordinate in [-(p-1)/2, (p-1)/2] for clean geometric plotting. */
export function centeredCoord(v: number): number {
  return v > (P - 1) / 2 ? v - P : v;
}

export interface CosetRecord {
  readonly id: number;
  /** Exponents in this H-coset, ordered as 4 conjugate pairs (e*h, r - e*h). */
  readonly exponents: readonly number[];
  /** Sorted ascending exponents for display. */
  readonly sortedExponents: readonly number[];
  /** Orbit points g^(e*h) in F_{1163^2} matching `exponents`. */
  readonly points: readonly Fp2[];
  /** Base-field Gaussian period T(g^e) in F_1163 (imaginary part is identically 0). */
  readonly fingerprint: number;
  readonly imaginarySum: number;
}

export interface SubproductTreeNode {
  readonly level: number;
  readonly index: number;
  readonly label: string;
  readonly num: readonly Fp2[];
  readonly den: readonly Fp2[];
  readonly inBaseField: boolean;
}

export interface StreamEntry {
  readonly step: number;
  /** Known multiplier exponent: alpha + j*beta (Stream A) or gamma + k*delta (Stream B). */
  readonly multiplier: number;
  /** True hidden exponent mod r (equal to multiplier for Stream A; a*multiplier mod r for Stream B). */
  readonly trueExponent: number;
  readonly cosetId: number;
  readonly fingerprint: number;
  /** Independently verified direct Gaussian period sum (must match `fingerprint`). */
  readonly directCheck: number;
}

export interface SortedTableEntry {
  readonly index: number;
  readonly h: number;
  readonly gh: Fp2;
}

export interface BinarySearchProbe {
  readonly step: number;
  readonly lo: number;
  readonly hi: number;
  readonly mid: number;
  readonly entry: SortedTableEntry;
  readonly cmp: -1 | 0 | 1;
}

export interface CubeRootTrace {
  readonly params: ToyPairingParams;
  readonly secret: number;
  readonly targetZ: Fp2;
  /** All 12 disjoint H-cosets of Z_97^* with their exact F_1163 fingerprints. */
  readonly cosets: readonly CosetRecord[];
  /** Coset containing the secret scalar `a` (highlighted in Act 1). */
  readonly secretCosetId: number;
  /** 4-level conjugate-paired binary subproduct tree for Stream A (levels 0..3). */
  readonly treeA: readonly (readonly SubproductTreeNode[])[];
  /** 4-level conjugate-paired binary subproduct tree for Stream B (levels 0..3). */
  readonly treeB: readonly (readonly SubproductTreeNode[])[];
  /** Base-field root polynomials N_A(X), D_A(X) in F_1163[X]. */
  readonly rootNumA: readonly number[];
  readonly rootDenA: readonly number[];
  /** Base-field root polynomials N_B(X), D_B(X) in F_1163[X]. */
  readonly rootNumB: readonly number[];
  readonly rootDenB: readonly number[];
  readonly streamA: readonly StreamEntry[];
  readonly streamB: readonly StreamEntry[];
  /** First exact coset collision between Stream A and Stream B. */
  readonly collision: {
    readonly j: number;
    readonly k: number;
    readonly eA: number;
    readonly eB: number;
    readonly fingerprint: number;
    readonly cosetId: number;
  };
  /** Sorted size-d lookup table { (g^h, h) : h in H }. */
  readonly lookupTable: readonly SortedTableEntry[];
  /** Probe group element w = z^(eB * eA^-1 mod r) = g^h. */
  readonly probeExponent: number;
  readonly probeElement: Fp2;
  readonly searchProbes: readonly BinarySearchProbe[];
  readonly foundH: number;
  readonly recoveredSecret: number;
  readonly verifiedMatch: boolean;
}

function polyMulFp2(a: readonly Fp2[], b: readonly Fp2[]): Fp2[] {
  const out: Fp2[] = Array.from({ length: a.length + b.length - 1 }, () => ({ re: 0, im: 0 }));
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j] = fp2Add(out[i + j], fp2Mul(a[i], b[j]));
    }
  }
  return out;
}

function polyAddFp2(a: readonly Fp2[], b: readonly Fp2[]): Fp2[] {
  const len = Math.max(a.length, b.length);
  const out: Fp2[] = [];
  for (let i = 0; i < len; i++) {
    const ai = i < a.length ? a[i] : { re: 0, im: 0 };
    const bi = i < b.length ? b[i] : { re: 0, im: 0 };
    out.push(fp2Add(ai, bi));
  }
  return out;
}

function buildSubproductTree(u: Fp2, v: Fp2): SubproductTreeNode[][] {
  const { H } = TOY_PAIRING;
  const zero: Fp2 = { re: 0, im: 0 };
  const one: Fp2 = { re: 1, im: 0 };

  const level0: SubproductTreeNode[] = H.map((h, index) => {
    const uh = fp2Pow(u, h);
    const vh = fp2Pow(v, h);
    const negVh = fp2Sub(zero, vh);
    return {
      level: 0,
      index,
      label: `h=${h}`,
      num: [uh],
      den: [one, negVh],
      inBaseField: uh.im === 0 && negVh.im === 0,
    };
  });

  const levels: SubproductTreeNode[][] = [level0];
  let cur = level0;
  let lvl = 1;
  while (cur.length > 1) {
    const next: SubproductTreeNode[] = [];
    for (let i = 0; i < cur.length; i += 2) {
      const left = cur[i];
      const right = cur[i + 1];
      const num = polyAddFp2(polyMulFp2(left.num, right.den), polyMulFp2(right.num, left.den));
      const den = polyMulFp2(left.den, right.den);
      const inBaseField = num.every((c) => c.im === 0) && den.every((c) => c.im === 0);
      const label =
        lvl === 1
          ? `pair {${H[i]}, ${H[i + 1]}}`
          : lvl === 2
            ? i === 0
              ? "quad 0..3"
              : "quad 4..7"
            : "N(X) / D(X)";
      next.push({ level: lvl, index: i / 2, label, num, den, inBaseField });
    }
    levels.push(next);
    cur = next;
    lvl += 1;
  }
  return levels;
}

/** Expands N(X) / D(X) mod X^M in F_p[[X]], where D[0] === 1. */
function expandRationalSeries(num: readonly number[], den: readonly number[], len: number): number[] {
  const out = new Array<number>(len).fill(0);
  for (let j = 0; j < len; j++) {
    let s = j < num.length ? num[j] : 0;
    const lim = Math.min(den.length - 1, j);
    for (let k = 1; k <= lim; k++) {
      s = modP(s - den[k] * out[j - k]);
    }
    out[j] = s;
  }
  return out;
}

let cachedCosets: readonly CosetRecord[] | null = null;
let cachedCosetByExp: ReadonlyMap<number, number> | null = null;
let cachedLookupTable: readonly SortedTableEntry[] | null = null;

function getPrecomputedCosets(): {
  cosets: readonly CosetRecord[];
  cosetByExp: ReadonlyMap<number, number>;
  lookupTable: readonly SortedTableEntry[];
} {
  if (cachedCosets && cachedCosetByExp && cachedLookupTable) {
    return { cosets: cachedCosets, cosetByExp: cachedCosetByExp, lookupTable: cachedLookupTable };
  }

  const { g, H } = TOY_PAIRING;
  const seen = new Map<string, number>();
  const cosetByExp = new Map<number, number>();
  const cosets: CosetRecord[] = [];

  for (let e = 1; e < R; e++) {
    const exponents = H.map((h) => modR(e * h));
    const sortedExponents = [...exponents].sort((a, b) => a - b);
    const key = sortedExponents.join(",");
    let cid = seen.get(key);
    if (cid === undefined) {
      cid = cosets.length;
      seen.set(key, cid);
      const points = exponents.map((ex) => fp2Pow(g, ex));
      let sumRe = 0;
      let sumIm = 0;
      for (const pt of points) {
        sumRe = modP(sumRe + pt.re);
        sumIm = modP(sumIm + pt.im);
      }
      cosets.push({
        id: cid,
        exponents,
        sortedExponents,
        points,
        fingerprint: sumRe,
        imaginarySum: sumIm,
      });
    }
    cosetByExp.set(e, cid);
  }

  const rawTable = H.map((h) => ({ h, gh: fp2Pow(g, h) })).sort((a, b) => fp2Compare(a.gh, b.gh));
  const lookupTable: SortedTableEntry[] = rawTable.map((item, index) => ({
    index,
    h: item.h,
    gh: item.gh,
  }));

  cachedCosets = cosets;
  cachedCosetByExp = cosetByExp;
  cachedLookupTable = lookupTable;
  return { cosets, cosetByExp, lookupTable };
}

/**
 * Computes the complete, exact cube-root pairing attack trace for any secret scalar
 * `a` in `1..96` on the toy supersingular pairing target group mu_97 ⊂ F_{1163^2}^*.
 */
export function computeCubeRootTrace(rawSecret: number): CubeRootTrace {
  const secret = Math.max(1, Math.min(R - 1, Math.round(rawSecret)));
  const { g, alpha, beta, gamma, delta, streamLen } = TOY_PAIRING;
  const { cosets, cosetByExp, lookupTable } = getPrecomputedCosets();

  const targetZ = fp2Pow(g, secret);
  const secretCosetId = cosetByExp.get(secret) ?? 0;

  const uA = fp2Pow(g, alpha);
  const vA = fp2Pow(g, beta);
  const uB = fp2Pow(targetZ, gamma);
  const vB = fp2Pow(targetZ, delta);

  const treeA = buildSubproductTree(uA, vA);
  const treeB = buildSubproductTree(uB, vB);

  const rootA = treeA[treeA.length - 1][0];
  const rootB = treeB[treeB.length - 1][0];
  const rootNumA = rootA.num.map((c) => c.re);
  const rootDenA = rootA.den.map((c) => c.re);
  const rootNumB = rootB.num.map((c) => c.re);
  const rootDenB = rootB.den.map((c) => c.re);

  const coeffsA = expandRationalSeries(rootNumA, rootDenA, streamLen);
  const coeffsB = expandRationalSeries(rootNumB, rootDenB, streamLen);

  const streamA: StreamEntry[] = coeffsA.map((fp, j) => {
    const mult = modR(alpha + j * beta);
    const cid = cosetByExp.get(mult) ?? 0;
    return {
      step: j,
      multiplier: mult,
      trueExponent: mult,
      cosetId: cid,
      fingerprint: fp,
      directCheck: cosets[cid].fingerprint,
    };
  });

  const streamB: StreamEntry[] = coeffsB.map((fp, k) => {
    const mult = modR(gamma + k * delta);
    const trueExp = modR(secret * mult);
    const cid = cosetByExp.get(trueExp) ?? 0;
    return {
      step: k,
      multiplier: mult,
      trueExponent: trueExp,
      cosetId: cid,
      fingerprint: fp,
      directCheck: cosets[cid].fingerprint,
    };
  });

  // Locate earliest collision across (j, k) minimizing max(j, k) then j + k
  let collision: CubeRootTrace["collision"] | null = null;
  let bestScore = Infinity;
  for (const aEntry of streamA) {
    for (const bEntry of streamB) {
      if (aEntry.fingerprint === bEntry.fingerprint && aEntry.multiplier !== 0 && bEntry.multiplier !== 0) {
        const score = Math.max(aEntry.step, bEntry.step) * 100 + aEntry.step + bEntry.step;
        if (score < bestScore) {
          bestScore = score;
          collision = {
            j: aEntry.step,
            k: bEntry.step,
            eA: aEntry.multiplier,
            eB: bEntry.multiplier,
            fingerprint: aEntry.fingerprint,
            cosetId: aEntry.cosetId,
          };
        }
      }
    }
  }
  if (!collision) {
    throw new Error(`No stream collision found for secret a=${secret}`);
  }

  // Probe w = z^(eB * eA^-1 mod r) = g^h and binary-search the sorted size-8 table
  const probeExponent = modR(collision.eB * invModR(collision.eA));
  const probeElement = fp2Pow(targetZ, probeExponent);

  const searchProbes: BinarySearchProbe[] = [];
  let lo = 0;
  let hi = lookupTable.length - 1;
  let foundH = 0;
  let step = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const entry = lookupTable[mid];
    const rawCmp = fp2Compare(probeElement, entry.gh);
    const cmp: -1 | 0 | 1 = rawCmp < 0 ? -1 : rawCmp > 0 ? 1 : 0;
    searchProbes.push({ step, lo, hi, mid, entry, cmp });
    step += 1;
    if (cmp === 0) {
      foundH = entry.h;
      break;
    }
    if (cmp < 0) hi = mid - 1;
    else lo = mid + 1;
  }

  const recoveredSecret = modR(foundH * collision.eA * invModR(collision.eB));
  const verifiedMatch = recoveredSecret === secret && fp2Eq(fp2Pow(g, recoveredSecret), targetZ);

  return {
    params: TOY_PAIRING,
    secret,
    targetZ,
    cosets,
    secretCosetId,
    treeA,
    treeB,
    rootNumA,
    rootDenA,
    rootNumB,
    rootDenB,
    streamA,
    streamB,
    collision,
    lookupTable,
    probeExponent,
    probeElement,
    searchProbes,
    foundH,
    recoveredSecret,
    verifiedMatch,
  };
}

export interface DeployedCurveExposure {
  readonly id: string;
  readonly name: string;
  readonly ecdlpSlug?: string;
  readonly category: "pairing-smooth" | "pairing-partial" | "pairing-rigid" | "prime-immune";
  readonly k: number | null;
  readonly rBits: number;
  readonly smoothBits: number;
  readonly smoothSummary: string;
  /** Best k | d divisor near r^(1/3) (log2), null if non-pairing. */
  readonly bestDLog2: number | null;
  /** Ideal orbit balance max(d, sqrt((r-1)/d)) in log2 steps, null if non-pairing. */
  readonly orbitBalanceLog2: number | null;
  /** Unconditional total-work estimate (log2 dense ops, calibrated to BLS12-381 ~92.5–95.9b), null if immune. */
  readonly unconditionalWorkLog2: number | null;
  /** Required RAM in log2 bytes for subproduct tree + birthday streams, null if immune. */
  readonly ramLog2Bytes: number | null;
  /** Classical Pollard's rho bound (log2 ops). */
  readonly rhoLog2: number;
  /** Cold-start target-field NFS / STNFS security (log2 ops), null for prime curves. */
  readonly nfsColdLog2: number | null;
  readonly whereUsed: string;
  readonly verdict: string;
}

/**
 * Verified r - 1 smoothness and cube-root exposure table across deployed curves.
 * All r - 1 factorizations and best k | d divisors were directly verified in Python.
 */
export const DEPLOYED_CURVE_EXPOSURE: readonly DeployedCurveExposure[] = [
  {
    id: "bls12-381",
    name: "BLS12-381",
    ecdlpSlug: "bls12-381",
    category: "pairing-smooth",
    k: 12,
    rBits: 254.9,
    smoothBits: 254.9,
    smoothSummary: "2^32 · 3 · 11 · 19 · 10177 · … (all factors <= 28 bits)",
    bestDLog2: 85.0,
    orbitBalanceLog2: 85.0,
    unconditionalWorkLog2: 94.3,
    ramLog2Bytes: 96.2,
    rhoLog2: 127.4,
    nfsColdLog2: 124,
    whereUsed: "Ethereum consensus, drand quicknet, Zcash, Filecoin",
    verdict:
      "Exposed in total work, yet blocked in practice by its memory wall far past global storage.",
  },
  {
    id: "bn254",
    name: "BN254",
    ecdlpSlug: "bn254",
    category: "pairing-smooth",
    k: 12,
    rBits: 253.6,
    smoothBits: 109.5,
    smoothSummary: "2^28 · 3^2 · 13 · 29 · 983 · 11003 · 237073 · p_29b · p_145b",
    bestDLog2: 84.5,
    orbitBalanceLog2: 84.5,
    unconditionalWorkLog2: 93.8,
    ramLog2Bytes: 95.8,
    rhoLog2: 126.8,
    nfsColdLog2: 100,
    whereUsed: "Ethereum ecPairing (EIP-196/197), Groth16 zk-SNARKs",
    verdict:
      "Smooth factors hit the ideal cube-root balance below cold STNFS, still blocked by unrealizable RAM.",
  },
  {
    id: "bls12-377",
    name: "BLS12-377",
    ecdlpSlug: undefined,
    category: "pairing-partial",
    k: 12,
    rBits: 252.2,
    smoothBits: 66.4,
    smoothSummary: "2^47 · 3 · 5 · 7 · 13 · 499 · p_186b",
    bestDLog2: 66.4,
    orbitBalanceLog2: 92.9,
    unconditionalWorkLog2: 100.9,
    ramLog2Bytes: 101.0,
    rhoLog2: 126.1,
    nfsColdLog2: 121,
    whereUsed: "Aleo, Celo Plumo, recursive zk-SNARK cycles (with BW6-761)",
    verdict:
      "Smoothness stalls short of the cube-root balance, widening the collision streams while staying below STNFS.",
  },
  {
    id: "bls24-509",
    name: "BLS24-509",
    ecdlpSlug: "bls24-509",
    category: "pairing-smooth",
    k: 24,
    rBits: 408.1,
    smoothBits: 408.1,
    smoothSummary: "u^4(u - 1)(u + 1)(u^2 + 1) with 2^39 (all factors <= 43 bits)",
    bestDLog2: 136.0,
    orbitBalanceLog2: 136.0,
    unconditionalWorkLog2: 145.3,
    ramLog2Bytes: 147.0,
    rhoLog2: 204.1,
    nfsColdLog2: 185,
    whereUsed: "High-margin 192-bit-class recursive zk-SNARK pairing curve",
    verdict:
      "Complete algebraic splitting of u^4(u^4 - 1) creates the widest asymptotic drop, still memory-walled.",
  },
  {
    id: "bw6-761",
    name: "BW6-761",
    ecdlpSlug: undefined,
    category: "pairing-partial",
    k: 6,
    rBits: 376.7,
    smoothBits: 88.8,
    smoothSummary: "2^46 · 3 · 7 · 13 · 53 · 409 · 499 · 2557 · p_288b",
    bestDLog2: 88.8,
    orbitBalanceLog2: 144.0,
    unconditionalWorkLog2: 152.0,
    ramLog2Bytes: 152.0,
    rhoLog2: 188.4,
    nfsColdLog2: 132,
    whereUsed: "Outer verification curve paired with BLS12-377",
    verdict:
      "Partial smoothness leaves orbit streams slower than k = 6 STNFS on its 4,566-bit target field.",
  },
  {
    id: "mnt4-298",
    name: "MNT4-298",
    ecdlpSlug: "mnt4-298",
    category: "pairing-rigid",
    k: 4,
    rBits: 298.2,
    smoothBits: 41.7,
    smoothSummary: "2^6 · 3 · 3863 · 4741733 · p_257b",
    bestDLog2: 41.7,
    orbitBalanceLog2: 128.2,
    unconditionalWorkLog2: 136.2,
    ramLog2Bytes: 136.0,
    rhoLog2: 149.1,
    nfsColdLog2: 75,
    whereUsed: "Retired libsnark recursive zk-SNARK cycle",
    verdict:
      "Non-smooth r - 1 blocks orbit reduction, leaving 4D-TNFS far ahead.",
  },
  {
    id: "rfc6509",
    name: "RFC 6509",
    ecdlpSlug: "rfc6509",
    category: "pairing-rigid",
    k: 2,
    rBits: 1021.3,
    smoothBits: 70.6,
    smoothSummary: "2 · 37 · 43 · 925073 · p_40b · p_951b",
    bestDLog2: 70.6,
    orbitBalanceLog2: 475.3,
    unconditionalWorkLog2: 483.3,
    ramLog2Bytes: 483.0,
    rhoLog2: 510.6,
    nfsColdLog2: 97,
    whereUsed: "MIKEY-SAKKE (3GPP MCPTT, UK ESN)",
    verdict:
      "A 951-bit prime cofactor blocks cube-root orbits completely; Conjugation NFS dominates.",
  },
  {
    id: "bls12-184",
    name: "BLS12-184",
    ecdlpSlug: "bls12-184",
    category: "pairing-smooth",
    k: 12,
    rBits: 123.4,
    smoothBits: 123.4,
    smoothSummary: "2^4 · 3 · 7 · 13 · 37^2 · 59 · 67 · 1039^2 · 5171 · 465013^2 · 488893 (<= 19b)",
    bestDLog2: 41.1,
    orbitBalanceLog2: 41.1,
    unconditionalWorkLog2: 46.7,
    ramLog2Bytes: 47.9,
    rhoLog2: 60.7,
    nfsColdLog2: 82,
    whereUsed: "ecdlp.live stepping-stone mini-BLS12 benchmark (184b p, 124b r)",
    verdict:
      "19-bit smooth r - 1 cuts cube-root work ~14 bits below G1 GLV-6 rho inside single-server memory.",
  },
  {
    id: "bn-128",
    name: "BN-128",
    ecdlpSlug: "bn-128",
    category: "pairing-smooth",
    k: 12,
    rBits: 127.0,
    smoothBits: 60.9,
    smoothSummary: "2^6 · 3 · 5 · 23 · 37 · 59 · 3469 · 12821227 · p_66b",
    bestDLog2: 42.3,
    orbitBalanceLog2: 42.3,
    unconditionalWorkLog2: 47.6,
    ramLog2Bytes: 49.2,
    rhoLog2: 62.5,
    nfsColdLog2: 73,
    whereUsed: "ecdlp.live stepping-stone mini-BN benchmark (127b p, 127b r)",
    verdict:
      "60.9-bit smooth part hits the cube-root balance below G1 GLV-6 rho inside single-server memory.",
  },
  {
    id: "prime-curves",
    name: "P-256 / secp256k1",
    ecdlpSlug: "p256",
    category: "prime-immune",
    k: null,
    rBits: 256.0,
    smoothBits: 0,
    smoothSummary: "No small pairing target field (k ≈ r)",
    bestDLog2: null,
    orbitBalanceLog2: null,
    unconditionalWorkLog2: null,
    ramLog2Bytes: null,
    rhoLog2: 128.0,
    nfsColdLog2: null,
    whereUsed: "TLS, WebAuthn, Bitcoin, Ethereum signing, SSH (Ed25519)",
    verdict:
      "Structurally immune: without a small target field, points cannot be summed into Gaussian periods.",
  },
];
