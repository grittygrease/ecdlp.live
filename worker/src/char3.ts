/**
 * Characteristic-3 supersingular elliptic curves over GF(3^m) with embedding degree k = 6:
 *   E / GF(3^m) : y^2 = x^3 - x + b   (b in {+1, -1}, j = 0, MOV reduction -> GF(3^(6m))*)
 *
 * Supported curves:
 * - `char3-97` : GF(3)[t] / (t^97 + t^12 + 2), y^2 = x^3 - x + 1, #E = 7 * r97 (151-bit prime r97)
 * - `char3-163`: GF(3)[t] / (t^163 + 2*t^59 + 1), y^2 = x^3 - x - 1, #E = r163 (259-bit prime r163, h = 1)
 *
 * Field element representation:
 * - Bit-sliced `(lo, hi)` BigInt pair representing sum_{i=0}^{m-1} (lo_i + 2*hi_i) * t^i with (lo & hi) == 0.
 * - Canonical integer/byte bijection: v = sum_{i=0}^{m-1} c_i * 3^i in [0, 3^m - 1], serialized big-endian
 *   in `coordBytes = ceil(bitlen(3^m) / 8)` bytes.
 * - SEC 1 compressed point format: `02/03 || I2OSP(x, coordBytes)` where `02` means `sgn0(y) == 0`
 *   and `03` means `sgn0(y) == 1` using RFC 9380 §4.1 `sgn0` (lowest non-zero trit mod 2: 1 -> 1, 2 -> 0).
 * - Uncompressed point format: `04 || I2OSP(x, coordBytes) || I2OSP(y, coordBytes)`.
 * - Zero-trapdoor hash-to-curve: deterministic try-and-increment using RFC 9380 `expand_message_xmd`
 *   (SHA-256) on `msg || uint32_be(counter)`, canonical `sgn0(y) == 0` square root, and cofactor clearing `[h]P`.
 * - Signatures: strict fixed-width IEEE P1363 ECDSA-SHA256 (`r || s`, `2 * scalarBytes`, low-s `1 <= s <= floor(n/2)`),
 *   converting `x(R)` via the canonical base-3 integer bijection `v(x(R)) mod n`.
 */
import { expand_message_xmd } from "@noble/curves/abstract/hash-to-curve";
import { sha256 } from "@noble/hashes/sha256";

export type Char3CurveId = "char3-97" | "char3-163";

/** Bit-sliced GF(3)[t] polynomial: trit i is (lo_i) + 2*(hi_i), with (lo & hi) === 0n. */
export type F3Poly = readonly [bigint, bigint];

export interface Char3Point {
  readonly x: F3Poly;
  readonly y: F3Poly;
}

export interface Char3CurveParams {
  readonly id: Char3CurveId;
  /** Extension degree m (odd prime) */
  readonly m: number;
  /** Irreducible trinomial t^m + c1*t^k + c0 over GF(3) */
  readonly trinomialK: number;
  readonly trinomialC1: 1 | 2;
  readonly trinomialC0: 1 | 2;
  readonly modulusPolyLabel: string;
  /** Curve constant b in y^2 = x^3 - x + b (1 for +1, 2 for -1 mod 3) */
  readonly b: 1 | 2;
  readonly equationLabel: string;
  /** Field size q = 3^m */
  readonly q: bigint;
  /** Prime subgroup order n */
  readonly n: bigint;
  /** Cofactor h = #E(GF(3^m)) / n */
  readonly h: bigint;
  readonly coordBytes: number;
  readonly scalarBytes: number;
  /** Security-margined byte count for expand_message_xmd */
  readonly h2cL: number;
  readonly dst: string;
  /** Canonical NUMS generator G (derived from "ecdlp.live|generator|v1|<id>") */
  readonly gxInt: bigint;
  readonly gyInt: bigint;
  readonly generatorCounter: number;
}

const POW3_97 = 3n ** 97n;
const POW3_163 = 3n ** 163n;

export const CHAR3_CURVE_PARAMS: Readonly<Record<Char3CurveId, Char3CurveParams>> = {
  "char3-97": {
    id: "char3-97",
    m: 97,
    trinomialK: 12,
    trinomialC1: 1,
    trinomialC0: 2,
    modulusPolyLabel: "t^97 + t^12 + 2",
    b: 1,
    equationLabel: "y^2 = x^3 - x + 1 over GF(3^97)",
    q: POW3_97,
    n: 0x7a46e0901f72546f8d3eba717e08644135de41n,
    h: 7n,
    coordBytes: 20,
    scalarBytes: 19,
    h2cL: 36,
    dst: "ECDLP.LIVE-V1-with-CHAR3_97_XMD:SHA-256_TI_RO_",
    gxInt: 0x00f3902a066c25186e135ae614a70238be4c89ccn,
    gyInt: 0x001a0291011561a66dbc44c4bde01e70173b29dcn,
    generatorCounter: 5,
  },
  "char3-163": {
    id: "char3-163",
    m: 163,
    trinomialK: 59,
    trinomialC1: 2,
    trinomialC0: 1,
    modulusPolyLabel: "t^163 + 2*t^59 + 1",
    b: 2,
    equationLabel: "y^2 = x^3 - x - 1 over GF(3^163)",
    q: POW3_163,
    n: 0x51824e66e76a1e71d84f88487f6c97632ff0fdd30a54ed1df8d81266f6adaebe5n,
    h: 1n,
    coordBytes: 33,
    scalarBytes: 33,
    h2cL: 49,
    dst: "ECDLP.LIVE-V1-with-CHAR3_163_XMD:SHA-256_TI_RO_",
    gxInt: 0x00b6a3d9791b9d7f2ee23e0de066dab4918cf00d4f56862f3979caa1bceb076f4bn,
    gyInt: 0x041190ba85e1e8b886157b2c447ef74a9f682ce8228b435c8bacb6c4a13cac9d85n,
    generatorCounter: 0,
  },
};

export function isChar3CurveId(id: string): id is Char3CurveId {
  return id === "char3-97" || id === "char3-163";
}

export function getChar3Params(id: Char3CurveId): Char3CurveParams {
  return CHAR3_CURVE_PARAMS[id];
}

export function formatChar3ParametersHex(c: Char3CurveParams) {
  return {
    characteristic: "3",
    extensionDegree: String(c.m),
    modulusPoly: c.modulusPolyLabel,
    equation: c.equationLabel,
    b: c.b === 1 ? "+1" : "-1",
    q: "0x" + c.q.toString(16),
    n: "0x" + c.n.toString(16),
    h: "0x" + c.h.toString(16),
    gx: "0x" + c.gxInt.toString(16).padStart(c.coordBytes * 2, "0"),
    gy: "0x" + c.gyInt.toString(16).padStart(c.coordBytes * 2, "0"),
  };
}

const F3_ZERO: F3Poly = [0n, 0n];
const F3_ONE: F3Poly = [1n, 0n];
const F3_TWO: F3Poly = [0n, 1n];

/**
 * 32-bit bit-sliced internal polynomial representation over GF(3)[t] for m <= 192:
 *   indices 0..5 = lo words (trit == 1), indices 6..11 = hi words (trit == 2).
 * Avoids BigInt.toString(2) and per-trit BigInt allocations in scalar multiplication.
 */
type F3Limbs = Uint32Array;
const LIMB_HI = 6;

const SPREAD3 = (() => {
  const tbl = new Uint32Array(256);
  for (let x = 0; x < 256; x++) {
    let v = 0;
    for (let b = 0; b < 8; b++) {
      if ((x >>> b) & 1) v |= 1 << (3 * b);
    }
    tbl[x] = v >>> 0;
  }
  return tbl;
})();

// Non-reentrant scratch buffers for limbMul / limbCube / reduceBufInPlace (single-threaded JS isolate).
const SCRATCH_P0 = new Uint32Array(18);
const SCRATCH_P1 = new Uint32Array(18);
const SCRATCH_H0 = new Uint32Array(16);
const SCRATCH_H1 = new Uint32Array(16);
const SCRATCH_SA0 = new Uint32Array(7);
const SCRATCH_SA1 = new Uint32Array(7);

interface F3JacLimbs {
  readonly X: F3Limbs;
  readonly Y: F3Limbs;
  readonly Z: F3Limbs;
}

function f3ToLimbs(a: F3Poly, m: number): F3Limbs {
  const out = new Uint32Array(12);
  const words = (m + 31) >>> 5;
  let lo = a[0];
  let hi = a[1];
  for (let i = 0; i < words; i++) {
    out[i] = Number(lo & 0xffffffffn);
    out[LIMB_HI + i] = Number(hi & 0xffffffffn);
    lo >>= 32n;
    hi >>= 32n;
  }
  return out;
}

function limbsToF3(a: F3Limbs, m: number): F3Poly {
  const words = (m + 31) >>> 5;
  let lo = 0n;
  let hi = 0n;
  for (let i = words - 1; i >= 0; i--) {
    lo = (lo << 32n) | BigInt(a[i]);
    hi = (hi << 32n) | BigInt(a[LIMB_HI + i]);
  }
  return [lo, hi];
}

function limbsOne(): F3Limbs {
  const out = new Uint32Array(12);
  out[0] = 1;
  return out;
}

function limbsIsZero(a: F3Limbs, words: number): boolean {
  for (let i = 0; i < words; i++) {
    if ((a[i] | a[LIMB_HI + i]) !== 0) return false;
  }
  return true;
}

function limbsEq(a: F3Limbs, b: F3Limbs, words: number): boolean {
  for (let i = 0; i < words; i++) {
    if (a[i] !== b[i] || a[LIMB_HI + i] !== b[LIMB_HI + i]) return false;
  }
  return true;
}

function limbsNeg(a: F3Limbs, words: number): F3Limbs {
  const out = new Uint32Array(12);
  for (let i = 0; i < words; i++) {
    out[i] = a[LIMB_HI + i];
    out[LIMB_HI + i] = a[i];
  }
  return out;
}

function limbsAdd(a: F3Limbs, b: F3Limbs, words: number): F3Limbs {
  const out = new Uint32Array(12);
  for (let i = 0; i < words; i++) {
    const a0 = a[i];
    const a1 = a[LIMB_HI + i];
    const b0 = b[i];
    const b1 = b[LIMB_HI + i];
    const az = ~(a0 | a1);
    const bz = ~(b0 | b1);
    out[i] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
    out[LIMB_HI + i] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
  }
  return out;
}

function limbsSub(a: F3Limbs, b: F3Limbs, words: number): F3Limbs {
  const out = new Uint32Array(12);
  for (let i = 0; i < words; i++) {
    const a0 = a[i];
    const a1 = a[LIMB_HI + i];
    const b0 = b[LIMB_HI + i];
    const b1 = b[i];
    const az = ~(a0 | a1);
    const bz = ~(b0 | b1);
    out[i] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
    out[LIMB_HI + i] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
  }
  return out;
}

function reduceScratchToLimbs(len: number, c: Char3CurveParams): F3Limbs {
  const mW = c.m >>> 5;
  const mB = c.m & 31; // strictly in (0, 32) for m=97 (1) and m=163 (3)
  const mInvB = 32 - mB;
  const topMask = ((1 << mB) - 1) >>> 0;
  const kW = c.trinomialK >>> 5;
  const kB = c.trinomialK & 31; // strictly in (0, 32) for k=12 (12) and k=59 (27)
  const kInvB = 32 - kB;
  const swapC0 = c.trinomialC0 === 1;
  const swapC1 = c.trinomialC1 === 1;
  const hLen = len - mW;

  while (true) {
    let hasHigh = ((SCRATCH_P0[mW] | SCRATCH_P1[mW]) >>> mB) !== 0;
    for (let i = mW + 1; !hasHigh && i < len; i++) {
      if ((SCRATCH_P0[i] | SCRATCH_P1[i]) !== 0) hasHigh = true;
    }
    if (!hasHigh) break;

    for (let i = 0; i < hLen; i++) {
      const cur0 = SCRATCH_P0[i + mW];
      const cur1 = SCRATCH_P1[i + mW];
      const nxt0 = i + mW + 1 < len ? SCRATCH_P0[i + mW + 1] : 0;
      const nxt1 = i + mW + 1 < len ? SCRATCH_P1[i + mW + 1] : 0;
      SCRATCH_H0[i] = ((cur0 >>> mB) | (nxt0 << mInvB)) >>> 0;
      SCRATCH_H1[i] = ((cur1 >>> mB) | (nxt1 << mInvB)) >>> 0;
    }

    SCRATCH_P0[mW] &= topMask;
    SCRATCH_P1[mW] &= topMask;
    for (let i = mW + 1; i < len; i++) {
      SCRATCH_P0[i] = 0;
      SCRATCH_P1[i] = 0;
    }

    // Add (-c0) * h at offset 0
    for (let i = 0; i < hLen; i++) {
      const b0 = swapC0 ? SCRATCH_H1[i] : SCRATCH_H0[i];
      const b1 = swapC0 ? SCRATCH_H0[i] : SCRATCH_H1[i];
      if ((b0 | b1) !== 0) {
        const a0 = SCRATCH_P0[i];
        const a1 = SCRATCH_P1[i];
        const az = ~(a0 | a1);
        const bz = ~(b0 | b1);
        SCRATCH_P0[i] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
        SCRATCH_P1[i] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
      }
    }

    // Add (-c1) * (h << k) at offset k
    let carry0 = 0;
    let carry1 = 0;
    for (let i = 0; i <= hLen; i++) {
      const src0 = i < hLen ? (swapC1 ? SCRATCH_H1[i] : SCRATCH_H0[i]) : 0;
      const src1 = i < hLen ? (swapC1 ? SCRATCH_H0[i] : SCRATCH_H1[i]) : 0;
      const b0 = ((src0 << kB) | carry0) >>> 0;
      const b1 = ((src1 << kB) | carry1) >>> 0;
      carry0 = src0 >>> kInvB;
      carry1 = src1 >>> kInvB;
      if ((b0 | b1) !== 0) {
        const idx = i + kW;
        const a0 = SCRATCH_P0[idx];
        const a1 = SCRATCH_P1[idx];
        const az = ~(a0 | a1);
        const bz = ~(b0 | b1);
        SCRATCH_P0[idx] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
        SCRATCH_P1[idx] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
      }
    }
  }

  const out = new Uint32Array(12);
  const words = (c.m + 31) >>> 5;
  for (let i = 0; i < words; i++) {
    out[i] = SCRATCH_P0[i];
    out[LIMB_HI + i] = SCRATCH_P1[i];
  }
  return out;
}

function limbsMul(a: F3Limbs, b: F3Limbs, c: Char3CurveParams): F3Limbs {
  const words = (c.m + 31) >>> 5;
  const prodLen = words * 2;
  for (let i = 0; i < prodLen; i++) {
    SCRATCH_P0[i] = 0;
    SCRATCH_P1[i] = 0;
  }
  for (let i = 0; i < words; i++) {
    SCRATCH_SA0[i] = a[i];
    SCRATCH_SA1[i] = a[LIMB_HI + i];
  }
  SCRATCH_SA0[words] = 0;
  SCRATCH_SA1[words] = 0;

  for (let bit = 0; bit < 32; bit++) {
    const mask = (1 << bit) >>> 0;
    for (let w = 0; w < words; w++) {
      const is1 = (b[w] & mask) !== 0;
      const is2 = !is1 && (b[LIMB_HI + w] & mask) !== 0;
      if (is1) {
        for (let i = 0; i <= words; i++) {
          const b0 = SCRATCH_SA0[i];
          const b1 = SCRATCH_SA1[i];
          if ((b0 | b1) !== 0) {
            const idx = w + i;
            const a0 = SCRATCH_P0[idx];
            const a1 = SCRATCH_P1[idx];
            const az = ~(a0 | a1);
            const bz = ~(b0 | b1);
            SCRATCH_P0[idx] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
            SCRATCH_P1[idx] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
          }
        }
      } else if (is2) {
        for (let i = 0; i <= words; i++) {
          const b0 = SCRATCH_SA1[i];
          const b1 = SCRATCH_SA0[i];
          if ((b0 | b1) !== 0) {
            const idx = w + i;
            const a0 = SCRATCH_P0[idx];
            const a1 = SCRATCH_P1[idx];
            const az = ~(a0 | a1);
            const bz = ~(b0 | b1);
            SCRATCH_P0[idx] = ((a0 & bz) | (az & b0) | (a1 & b1)) >>> 0;
            SCRATCH_P1[idx] = ((a1 & bz) | (az & b1) | (a0 & b0)) >>> 0;
          }
        }
      }
    }
    for (let i = words; i > 0; i--) {
      SCRATCH_SA0[i] = ((SCRATCH_SA0[i] << 1) | (SCRATCH_SA0[i - 1] >>> 31)) >>> 0;
      SCRATCH_SA1[i] = ((SCRATCH_SA1[i] << 1) | (SCRATCH_SA1[i - 1] >>> 31)) >>> 0;
    }
    SCRATCH_SA0[0] = (SCRATCH_SA0[0] << 1) >>> 0;
    SCRATCH_SA1[0] = (SCRATCH_SA1[0] << 1) >>> 0;
  }

  return reduceScratchToLimbs(prodLen, c);
}

/** Frobenius cubing in char 3 via 256-entry bit-spread table: (sum a_i t^i)^3 = sum a_i t^(3i) mod f(t). */
function limbsCube(a: F3Limbs, c: Char3CurveParams): F3Limbs {
  const cubeLen = 16;
  for (let i = 0; i < cubeLen; i++) {
    SCRATCH_P0[i] = 0;
    SCRATCH_P1[i] = 0;
  }
  const byteLen = (c.m + 7) >>> 3;
  for (let bi = 0; bi < byteLen; bi++) {
    const w = bi >>> 2;
    const sh = (bi & 3) << 3;
    const x0 = (a[w] >>> sh) & 0xff;
    const x1 = (a[LIMB_HI + w] >>> sh) & 0xff;
    const bitPos = bi * 24;
    const dstW = bitPos >>> 5;
    const dstB = bitPos & 31;
    if (x0 !== 0) {
      const s0 = SPREAD3[x0];
      SCRATCH_P0[dstW] = (SCRATCH_P0[dstW] | (s0 << dstB)) >>> 0;
      if (dstB > 10) {
        SCRATCH_P0[dstW + 1] = (SCRATCH_P0[dstW + 1] | (s0 >>> (32 - dstB))) >>> 0;
      }
    }
    if (x1 !== 0) {
      const s1 = SPREAD3[x1];
      SCRATCH_P1[dstW] = (SCRATCH_P1[dstW] | (s1 << dstB)) >>> 0;
      if (dstB > 10) {
        SCRATCH_P1[dstW + 1] = (SCRATCH_P1[dstW + 1] | (s1 >>> (32 - dstB))) >>> 0;
      }
    }
  }
  return reduceScratchToLimbs(cubeLen, c);
}

function limbsFrobPow(a: F3Limbs, count: number, c: Char3CurveParams): F3Limbs {
  let cur = a;
  for (let i = 0; i < count; i++) {
    cur = limbsCube(cur, c);
  }
  return cur;
}

/**
 * Itoh-Tsujii / Frobenius addition-chain inversion in GF(3^m):
 * z^(-1) = z^(3^m - 2) = z * (z^6)^((3^(m-1) - 1)/2) using O(log m) multiplications.
 */
function limbsInv(z: F3Limbs, c: Char3CurveParams): F3Limbs | null {
  const words = (c.m + 31) >>> 5;
  if (limbsIsZero(z, words)) return null;
  const w = limbsCube(limbsMul(z, z, c), c); // z^6
  const prod3 = (cnt: number): F3Limbs => {
    if (cnt === 1) return w;
    const half = cnt >> 1;
    const p = prod3(half);
    let res = limbsMul(p, limbsFrobPow(p, half, c), c);
    if ((cnt & 1) === 1) {
      res = limbsMul(w, limbsCube(res, c), c);
    }
    return res;
  };
  return limbsMul(z, prod3(c.m - 1), c);
}

function limbsSqrt(z: F3Limbs, c: Char3CurveParams): F3Limbs | null {
  const words = (c.m + 31) >>> 5;
  if (limbsIsZero(z, words)) return new Uint32Array(12);
  const k = (c.m - 1) >> 1;
  const w = limbsCube(limbsMul(z, z, c), c); // z^6
  const prod9 = (cnt: number): F3Limbs => {
    if (cnt === 1) return w;
    const half = cnt >> 1;
    const p = prod9(half);
    let res = limbsMul(p, limbsFrobPow(p, 2 * half, c), c);
    if ((cnt & 1) === 1) {
      res = limbsMul(w, limbsFrobPow(res, 2, c), c);
    }
    return res;
  };
  const y = limbsMul(z, prod9(k), c);
  return limbsEq(limbsMul(y, y, c), z, words) ? y : null;
}

function f3IsZero(a: F3Poly): boolean {
  return a[0] === 0n && a[1] === 0n;
}

function f3Neg(a: F3Poly): F3Poly {
  return [a[1], a[0]];
}

function f3Add(a: F3Poly, b: F3Poly): F3Poly {
  const a0 = a[0];
  const a1 = a[1];
  const b0 = b[0];
  const b1 = b[1];
  const az = ~(a0 | a1);
  const bz = ~(b0 | b1);
  return [
    (a0 & bz) | (az & b0) | (a1 & b1),
    (a1 & bz) | (az & b1) | (a0 & b0),
  ];
}

function f3Sub(a: F3Poly, b: F3Poly): F3Poly {
  return f3Add(a, [b[1], b[0]]);
}

function f3Coeff(a: F3Poly, i: number): 0 | 1 | 2 {
  const bi = BigInt(i);
  if (((a[0] >> bi) & 1n) === 1n) return 1;
  if (((a[1] >> bi) & 1n) === 1n) return 2;
  return 0;
}

function f3Cube(a: F3Poly, c: Char3CurveParams): F3Poly {
  return limbsToF3(limbsCube(f3ToLimbs(a, c.m), c), c.m);
}

/**
 * Square root in GF(3^m) for odd m (where 3^m == 3 mod 4), computing z^((3^m + 1)/4)
 * via Frobenius addition chain: (3^(2k+1) + 1)/4 = 1 + 2 * sum_{j=0}^{k-1} 3^(2j+1).
 */
export function f3Sqrt(z: F3Poly, c: Char3CurveParams): F3Poly | null {
  if (f3IsZero(z)) return F3_ZERO;
  const res = limbsSqrt(f3ToLimbs(z, c.m), c);
  return res ? limbsToF3(res, c.m) : null;
}

export function intToF3Poly(v: bigint, m: number): F3Poly {
  let rem = v;
  let a0 = 0n;
  let a1 = 0n;
  for (let i = 0; i < m; i++) {
    const trit = rem % 3n;
    rem /= 3n;
    if (trit === 1n) a0 |= 1n << BigInt(i);
    else if (trit === 2n) a1 |= 1n << BigInt(i);
  }
  return [a0, a1];
}

export function f3PolyToInt(a: F3Poly, m: number): bigint {
  let v = 0n;
  for (let i = m - 1; i >= 0; i--) {
    v = v * 3n + BigInt(f3Coeff(a, i));
  }
  return v;
}

/** RFC 9380 §4.1 sgn0 over GF(3^m): parity (mod 2) of lowest non-zero trit (1 -> 1, 2 -> 0, 0 -> 0). */
export function f3Sgn0(a: F3Poly, m: number): 0 | 1 {
  for (let i = 0; i < m; i++) {
    const c = f3Coeff(a, i);
    if (c !== 0) return (c & 1) as 0 | 1;
  }
  return 0;
}

function bigIntToBytesBE(value: bigint, length: number): Uint8Array {
  const out = new Uint8Array(length);
  let v = value;
  for (let i = length - 1; i >= 0; i--) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function bytesToBigIntBE(bytes: Uint8Array): bigint {
  let v = 0n;
  for (const b of bytes) {
    v = (v << 8n) | BigInt(b);
  }
  return v;
}

function curveBPoly(c: Char3CurveParams): F3Poly {
  return c.b === 1 ? F3_ONE : F3_TWO;
}

export function isOnChar3Curve(p: Char3Point, c: Char3CurveParams): boolean {
  const words = (c.m + 31) >>> 5;
  const xL = f3ToLimbs(p.x, c.m);
  const yL = f3ToLimbs(p.y, c.m);
  const lhs = limbsMul(yL, yL, c);
  const bL = new Uint32Array(12);
  if (c.b === 1) bL[0] = 1;
  else bL[LIMB_HI] = 1;
  const rhs = limbsAdd(limbsSub(limbsCube(xL, c), xL, words), bL, words);
  return limbsEq(lhs, rhs, words);
}

/** Jacobian doubling on y^2 = x^3 - x + b in characteristic 3 (3*X^2 = 0, a = -1). */
function jacDoubleLimbs(P: F3JacLimbs | null, c: Char3CurveParams): F3JacLimbs | null {
  const words = (c.m + 31) >>> 5;
  if (!P || limbsIsZero(P.Y, words)) return null;
  const Z2 = limbsMul(P.Z, P.Z, c);
  const Z4 = limbsMul(Z2, Z2, c);
  const Y2 = limbsMul(P.Y, P.Y, c);
  const Y4 = limbsMul(Y2, Y2, c);
  const S = limbsMul(P.X, Y2, c);
  const X3 = limbsAdd(limbsMul(Z4, Z4, c), S, words);
  const Y3 = limbsAdd(limbsMul(limbsNeg(Z4, words), limbsSub(S, X3, words), c), Y4, words);
  const Z3 = limbsNeg(limbsMul(P.Y, P.Z, c), words);
  return { X: X3, Y: Y3, Z: Z3 };
}

function jacAddLimbs(
  P: F3JacLimbs | null,
  Q: F3JacLimbs | null,
  c: Char3CurveParams
): F3JacLimbs | null {
  if (!P) return Q;
  if (!Q) return P;
  const words = (c.m + 31) >>> 5;
  const Z11 = limbsMul(P.Z, P.Z, c);
  const Z22 = limbsMul(Q.Z, Q.Z, c);
  const U1 = limbsMul(P.X, Z22, c);
  const U2 = limbsMul(Q.X, Z11, c);
  const S1 = limbsMul(P.Y, limbsMul(Q.Z, Z22, c), c);
  const S2 = limbsMul(Q.Y, limbsMul(P.Z, Z11, c), c);
  const H = limbsSub(U2, U1, words);
  const R = limbsSub(S2, S1, words);
  if (limbsIsZero(H, words)) {
    return limbsIsZero(R, words) ? jacDoubleLimbs(P, c) : null;
  }
  const H2 = limbsMul(H, H, c);
  const H3 = limbsMul(H, H2, c);
  const U1H2 = limbsMul(U1, H2, c);
  const X3 = limbsAdd(limbsSub(limbsMul(R, R, c), H3, words), U1H2, words);
  const Y3 = limbsSub(limbsMul(R, limbsSub(U1H2, X3, words), c), limbsMul(S1, H3, c), words);
  const Z3 = limbsMul(H, limbsMul(P.Z, Q.Z, c), c);
  return { X: X3, Y: Y3, Z: Z3 };
}

function jacToAffineLimbs(P: F3JacLimbs | null, c: Char3CurveParams): Char3Point | null {
  const words = (c.m + 31) >>> 5;
  if (!P || limbsIsZero(P.Z, words)) return null;
  const zi = limbsInv(P.Z, c);
  if (!zi) return null;
  const zi2 = limbsMul(zi, zi, c);
  const zi3 = limbsMul(zi2, zi, c);
  return {
    x: limbsToF3(limbsMul(P.X, zi2, c), c.m),
    y: limbsToF3(limbsMul(P.Y, zi3, c), c.m),
  };
}

export function char3ScalarMul(
  scalar: bigint,
  P: Char3Point,
  c: Char3CurveParams
): Char3Point | null {
  if (scalar <= 0n) return null;
  let R: F3JacLimbs | null = null;
  let A: F3JacLimbs | null = {
    X: f3ToLimbs(P.x, c.m),
    Y: f3ToLimbs(P.y, c.m),
    Z: limbsOne(),
  };
  let k = scalar;
  while (k > 0n) {
    if ((k & 1n) === 1n) {
      R = jacAddLimbs(R, A, c);
    }
    A = jacDoubleLimbs(A, c);
    k >>= 1n;
  }
  return jacToAffineLimbs(R, c);
}

/** Simultaneous Shamir's trick [u1]P1 + [u2]P2 for fast ECDSA verification. */
function char3ShamirMul(
  u1: bigint,
  P1: Char3Point,
  u2: bigint,
  P2: Char3Point,
  c: Char3CurveParams
): Char3Point | null {
  if (u1 <= 0n && u2 <= 0n) return null;
  if (u1 <= 0n) return char3ScalarMul(u2, P2, c);
  if (u2 <= 0n) return char3ScalarMul(u1, P1, c);
  const J1: F3JacLimbs = { X: f3ToLimbs(P1.x, c.m), Y: f3ToLimbs(P1.y, c.m), Z: limbsOne() };
  const J2: F3JacLimbs = { X: f3ToLimbs(P2.x, c.m), Y: f3ToLimbs(P2.y, c.m), Z: limbsOne() };
  const J12 = jacAddLimbs(J1, J2, c);
  const bits = Math.max(u1.toString(2).length, u2.toString(2).length);
  let R: F3JacLimbs | null = null;
  for (let i = bits - 1; i >= 0; i--) {
    R = jacDoubleLimbs(R, c);
    const b1 = Number((u1 >> BigInt(i)) & 1n);
    const b2 = Number((u2 >> BigInt(i)) & 1n);
    if (b1 && b2) R = jacAddLimbs(R, J12, c);
    else if (b1) R = jacAddLimbs(R, J1, c);
    else if (b2) R = jacAddLimbs(R, J2, c);
  }
  return jacToAffineLimbs(R, c);
}

export function char3Generator(c: Char3CurveParams): Char3Point {
  return {
    x: intToF3Poly(c.gxInt, c.m),
    y: intToF3Poly(c.gyInt, c.m),
  };
}

export function isInChar3PrimeSubgroup(P: Char3Point, c: Char3CurveParams): boolean {
  if (!isOnChar3Curve(P, c)) return false;
  if (c.h === 1n) return true;
  return char3ScalarMul(c.n, P, c) === null;
}

export function encodeChar3PointCompressed(P: Char3Point, c: Char3CurveParams): Uint8Array {
  const out = new Uint8Array(1 + c.coordBytes);
  out[0] = f3Sgn0(P.y, c.m) === 1 ? 0x03 : 0x02;
  out.set(bigIntToBytesBE(f3PolyToInt(P.x, c.m), c.coordBytes), 1);
  return out;
}

export function encodeChar3PointUncompressed(P: Char3Point, c: Char3CurveParams): Uint8Array {
  const out = new Uint8Array(1 + 2 * c.coordBytes);
  out[0] = 0x04;
  out.set(bigIntToBytesBE(f3PolyToInt(P.x, c.m), c.coordBytes), 1);
  out.set(bigIntToBytesBE(f3PolyToInt(P.y, c.m), c.coordBytes), 1 + c.coordBytes);
  return out;
}

export function encodeChar3Coord(a: F3Poly, c: Char3CurveParams): Uint8Array {
  return bigIntToBytesBE(f3PolyToInt(a, c.m), c.coordBytes);
}

/**
 * Strictly decodes SEC 1 compressed (`02/03 || X`) or uncompressed (`04 || X || Y`) GF(3^m) points,
 * rejecting out-of-range integers (`>= 3^m`), off-curve points, and non-prime-order subgroup points.
 */
export function decodeChar3PointStrict(bytes: Uint8Array, c: Char3CurveParams): Char3Point {
  if (bytes.length === 1 + c.coordBytes && (bytes[0] === 0x02 || bytes[0] === 0x03)) {
    const xInt = bytesToBigIntBE(bytes.subarray(1));
    if (xInt >= c.q) {
      throw new Error(`Invalid ${c.id} public key: x-coordinate >= 3^${c.m}`);
    }
    const x = intToF3Poly(xInt, c.m);
    const rhs = f3Add(f3Sub(f3Cube(x, c), x), curveBPoly(c));
    let y = f3Sqrt(rhs, c);
    if (!y) {
      throw new Error(`Invalid ${c.id} public key: x does not correspond to a curve point`);
    }
    const wantSgn: 0 | 1 = bytes[0] === 0x03 ? 1 : 0;
    if (f3IsZero(y) && wantSgn === 1) {
      throw new Error(`Invalid ${c.id} public key: non-canonical sign bit on y = 0`);
    }
    if (f3Sgn0(y, c.m) !== wantSgn) {
      y = f3Neg(y);
    }
    const pt: Char3Point = { x, y };
    if (!isOnChar3Curve(pt, c)) {
      throw new Error(`Invalid ${c.id} public key: point not on curve`);
    }
    return pt;
  }

  if (bytes.length === 1 + 2 * c.coordBytes && bytes[0] === 0x04) {
    const xInt = bytesToBigIntBE(bytes.subarray(1, 1 + c.coordBytes));
    const yInt = bytesToBigIntBE(bytes.subarray(1 + c.coordBytes));
    if (xInt >= c.q || yInt >= c.q) {
      throw new Error(`Invalid ${c.id} public key: coordinate >= 3^${c.m}`);
    }
    const pt: Char3Point = {
      x: intToF3Poly(xInt, c.m),
      y: intToF3Poly(yInt, c.m),
    };
    if (!isOnChar3Curve(pt, c)) {
      throw new Error(`Invalid ${c.id} public key: point not on curve`);
    }
    return pt;
  }

  throw new Error(
    `Invalid ${c.id} public key length (${bytes.length}B); expected ${1 + c.coordBytes}B compressed (02/03) or ${1 + 2 * c.coordBytes}B uncompressed (04)`
  );
}

/**
 * Deterministic zero-trapdoor try-and-increment hash-to-curve over GF(3^m):
 * hashes `msg || uint32_be(counter)` with RFC 9380 `expand_message_xmd` (SHA-256),
 * maps mod 3^m to x, solves y^2 = x^3 - x + b with canonical sgn0(y) == 0, and clears cofactor [h]P.
 */
export function hashToCurveChar3(
  msg: Uint8Array,
  c: Char3CurveParams
): { point: Char3Point; counter: number } {
  const dstBytes = new TextEncoder().encode(c.dst);
  const buf = new Uint8Array(msg.length + 4);
  buf.set(msg, 0);
  const view = new DataView(buf.buffer);

  for (let counter = 0; counter < 256; counter++) {
    view.setUint32(msg.length, counter, false);
    const uniform = expand_message_xmd(buf, dstBytes, c.h2cL, sha256);
    const xInt = bytesToBigIntBE(uniform) % c.q;
    const x = intToF3Poly(xInt, c.m);
    const rhs = f3Add(f3Sub(f3Cube(x, c), x), curveBPoly(c));
    if (f3IsZero(rhs)) continue;
    let y = f3Sqrt(rhs, c);
    if (!y) continue;
    if (f3Sgn0(y, c.m) === 1) {
      y = f3Neg(y);
    }
    const basePt: Char3Point = { x, y };
    const cleared = c.h > 1n ? char3ScalarMul(c.h, basePt, c) : basePt;
    if (cleared) {
      return { point: cleared, counter };
    }
  }
  throw new Error(`Failed to derive ${c.id} point within 256 iterations`);
}

function modInvScalar(a: bigint, n: bigint): bigint | null {
  let v = ((a % n) + n) % n;
  if (v === 0n) return null;
  let t = 0n;
  let newt = 1n;
  let r = n;
  let newr = v;
  while (newr !== 0n) {
    const q = r / newr;
    [t, newt] = [newt, t - q * newt];
    [r, newr] = [newr, r - q * newr];
  }
  if (r !== 1n) return null;
  return t < 0n ? t + n : t;
}

function bits2intSha256(msgBytes: Uint8Array, n: bigint): bigint {
  const digest = sha256(msgBytes);
  const qlen = n.toString(2).length;
  const blen = digest.length * 8;
  const v = bytesToBigIntBE(digest);
  const truncated = blen > qlen ? v >> BigInt(blen - qlen) : v;
  return truncated % n;
}

/**
 * Verifies a fixed-width IEEE P1363 low-s ECDSA-SHA256 signature on `char3-97` or `char3-163`.
 */
export function verifyChar3EcdsaStrict(
  c: Char3CurveParams,
  Q: Char3Point,
  msgBytes: Uint8Array,
  sigBytes: Uint8Array
): { valid: boolean; error?: string } {
  const expectedLen = 2 * c.scalarBytes;
  if (sigBytes.length !== expectedLen) {
    return {
      valid: false,
      error: `Invalid ${c.id} signature length: expected ${expectedLen} bytes (${c.scalarBytes}B r || ${c.scalarBytes}B s), got ${sigBytes.length}`,
    };
  }
  const r = bytesToBigIntBE(sigBytes.subarray(0, c.scalarBytes));
  const s = bytesToBigIntBE(sigBytes.subarray(c.scalarBytes));
  const halfN = c.n >> 1n;
  if (r < 1n || r >= c.n || s < 1n || s >= c.n) {
    return { valid: false, error: "Signature scalars (r, s) out of range [1, n - 1]" };
  }
  if (s > halfN) {
    return {
      valid: false,
      error: "Non-canonical high-s signature rejected (malleability protection requires low-s: s <= floor(n/2))",
    };
  }
  if (!isInChar3PrimeSubgroup(Q, c)) {
    return { valid: false, error: `${c.id} public key is not in prime-order subgroup` };
  }

  const z = bits2intSha256(msgBytes, c.n);
  const w = modInvScalar(s, c.n);
  if (w === null) return { valid: false, error: "Invalid s inverse" };
  const u1 = (z * w) % c.n;
  const u2 = (r * w) % c.n;

  const G = char3Generator(c);
  const R = char3ShamirMul(u1, G, u2, Q, c);
  if (!R) {
    return { valid: false, error: `${c.id} ECDSA-SHA256 verification failed` };
  }
  const rx = f3PolyToInt(R.x, c.m) % c.n;
  return rx === r
    ? { valid: true }
    : { valid: false, error: `${c.id} ECDSA-SHA256 verification failed` };
}

/**
 * Signs a message with private scalar `d` on `char3-97` or `char3-163` (for tests & reference tools),
 * producing canonical low-s fixed-width P1363 `r || s` bytes.
 */
export function signChar3EcdsaWithScalar(
  c: Char3CurveParams,
  d: bigint,
  msgBytes: Uint8Array,
  nonceK?: bigint
): Uint8Array {
  const z = bits2intSha256(msgBytes, c.n);
  const G = char3Generator(c);
  const halfN = c.n >> 1n;

  for (let attempt = 0; attempt < 64; attempt++) {
    let k: bigint;
    if (nonceK !== undefined && attempt === 0) {
      k = ((nonceK % (c.n - 1n)) + (c.n - 1n)) % (c.n - 1n) + 1n;
    } else {
      const seed = new Uint8Array(c.scalarBytes + msgBytes.length + 4);
      seed.set(bigIntToBytesBE(d, c.scalarBytes), 0);
      seed.set(msgBytes, c.scalarBytes);
      new DataView(seed.buffer).setUint32(c.scalarBytes + msgBytes.length, attempt, false);
      const h1 = sha256(seed);
      const h2 = sha256(new Uint8Array([...h1, attempt]));
      const combined = new Uint8Array(h1.length + h2.length);
      combined.set(h1, 0);
      combined.set(h2, h1.length);
      k = (bytesToBigIntBE(combined) % (c.n - 1n)) + 1n;
    }
    const R = char3ScalarMul(k, G, c);
    if (!R) continue;
    const r = f3PolyToInt(R.x, c.m) % c.n;
    if (r === 0n) continue;
    const kInv = modInvScalar(k, c.n);
    if (kInv === null) continue;
    let s = (kInv * ((z + r * d) % c.n)) % c.n;
    if (s === 0n) continue;
    if (s > halfN) s = c.n - s;
    const out = new Uint8Array(2 * c.scalarBytes);
    out.set(bigIntToBytesBE(r, c.scalarBytes), 0);
    out.set(bigIntToBytesBE(s, c.scalarBytes), c.scalarBytes);
    return out;
  }
  throw new Error(`Failed to generate valid ${c.id} signature`);
}
