/**
 * Exact finite-field and integer-lattice trace engine for Eike Kiltz's December 16, 2026
 * L_ell[1/2, 2] preprint (hexagon:2612.03048v1, Sections 16-21) on the same 19-point
 * toy curve E/F_17 (order ell = 19) used in Plate I of /subexponential.
 *
 * All arithmetic is computed live for any user-selected secret d in {0..18}:
 *   1. Self-orthogonal isotropic plane V_d = <u(d), v(d)> in F_19^4
 *   2. Orthogonal integer basis M in Z^{4x4} with M * M^T = 19 * I_4 (Lemma 16.1)
 *   3. Exact 7x7 torsion cross-section z = (z1, z2, 1, 2) in F_7^4 showing the four
 *      zero hyperplanes m_i . z == 0 (mod 7) where the E^4 theta double sum vanishes
 *   4. Polynomial test F(W, u(X)) == W^4 (mod 19), satisfied uniquely at X = d.
 */

export const KILTZ_TOY_ELL = 19;
export const KILTZ_TOY_R = 7;
export const KILTZ_SLICE_Z3 = 1;
export const KILTZ_SLICE_Z4 = 2;

export type Vec4 = readonly [number, number, number, number];
export type Mat4 = readonly [Vec4, Vec4, Vec4, Vec4];

export interface KiltzSliceCell {
  readonly z1: number;
  readonly z2: number;
  /** Indices in {0, 1, 2, 3} of rows m_i with m_i . (z1, z2, 1, 2) == 0 (mod r). */
  readonly hitRows: readonly number[];
}

export interface KiltzCandidateScore {
  readonly x: number;
  /** Number of rows m_i (0..4) orthogonal to u(x) mod ell. Equals 4 iff x == secretD. */
  readonly zeroFactors: number;
  /** Exact indices in {0, 1, 2, 3} of walls m_i orthogonal to u(x) mod ell. */
  readonly matchedRows: readonly number[];
  readonly isMatch: boolean;
}

export interface KiltzCubePoint {
  readonly z1: number;
  readonly z2: number;
  readonly z3: number;
  /** Wall indices in {0, 1, 2, 3} with m_i . (z1, z2, z3, z4) == 0 (mod r). */
  readonly hitRows: readonly number[];
}

export interface Point3D {
  readonly x: number;
  readonly y: number;
  readonly z: number;
}

export interface KiltzToyTrace {
  readonly ell: number;
  readonly r: number;
  readonly secretD: number;
  readonly u: Vec4;
  readonly v: Vec4;
  readonly M: Mat4;
  readonly sliceCells: readonly KiltzSliceCell[];
  readonly zeroCellCount: number;
  readonly rowCellCounts: readonly [number, number, number, number];
  readonly candidates: readonly KiltzCandidateScore[];
  readonly uniqueRoot: number;
}

function mod(a: number, m: number): number {
  const res = a % m;
  return res >= 0 ? res : res + m;
}

function modInv(a: number, p: number): number {
  let t = 0;
  let newT = 1;
  let r = p;
  let newR = mod(a, p);
  while (newR !== 0) {
    const q = Math.floor(r / newR);
    [t, newT] = [newT, t - q * newT];
    [r, newR] = [newR, r - q * newR];
  }
  return t < 0 ? t + p : t;
}

export function dot4(a: Vec4, b: Vec4): number {
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
}

function findSumTwoSquaresNegOne(ell: number): readonly [number, number] {
  const target = mod(-1, ell);
  for (let a0 = 0; a0 < ell; a0++) {
    const b2 = mod(target - a0 * a0, ell);
    for (let b0 = 0; b0 < ell; b0++) {
      if (mod(b0 * b0, ell) === b2) {
        return [a0, b0];
      }
    }
  }
  throw new Error(`No (a0, b0) with a0^2 + b0^2 == -1 mod ${ell}`);
}

/**
 * Constructs the isotropic plane V_x = <u(x), v(x)> in F_ell^4 (Kiltz Sec. 16).
 * For ell = 19: a0 = 1, b0 = 6 (1^2 + 6^2 = 37 == -1 mod 19).
 */
export function makeKiltzIsotropicPlane(
  secretD: number,
  ell: number = KILTZ_TOY_ELL
): { readonly u: Vec4; readonly v: Vec4 } {
  const x = mod(secretD, ell);
  const [a0, b0] = findSumTwoSquaresNegOne(ell);
  const inv2 = modInv(2, ell);
  const e1: Vec4 = [1, 0, a0, b0];
  const e2: Vec4 = [0, 1, mod(-b0, ell), a0];
  const d1: Vec4 = [inv2, 0, mod(-a0 * inv2, ell), mod(-b0 * inv2, ell)];
  const d2: Vec4 = [0, inv2, mod(b0 * inv2, ell), mod(-a0 * inv2, ell)];
  const u: Vec4 = [
    mod(e1[0] + x * d2[0], ell),
    mod(e1[1] + x * d2[1], ell),
    mod(e1[2] + x * d2[2], ell),
    mod(e1[3] + x * d2[3], ell),
  ];
  const v: Vec4 = [
    mod(e2[0] - x * d1[0], ell),
    mod(e2[1] - x * d1[1], ell),
    mod(e2[2] - x * d1[2], ell),
    mod(e2[3] - x * d1[3], ell),
  ];
  return { u, v };
}

function lll4D(rows: readonly (readonly number[])[]): Mat4 {
  const B = rows.map((row) => row.slice());
  const n = 4;

  const computeGso = () => {
    const Bstar: number[][] = [];
    const mu: number[][] = Array.from({ length: n }, () => [0, 0, 0, 0]);
    for (let i = 0; i < n; i++) {
      const v = B[i].slice();
      for (let j = 0; j < i; j++) {
        let denom = 0;
        let num = 0;
        for (let k = 0; k < n; k++) {
          denom += Bstar[j][k] * Bstar[j][k];
          num += B[i][k] * Bstar[j][k];
        }
        mu[i][j] = num / denom;
        for (let k = 0; k < n; k++) {
          v[k] -= mu[i][j] * Bstar[j][k];
        }
      }
      Bstar.push(v);
    }
    return { Bstar, mu };
  };

  let k = 1;
  while (k < n) {
    let { Bstar, mu } = computeGso();
    for (let j = k - 1; j >= 0; j--) {
      if (Math.abs(mu[k][j]) > 0.5) {
        const q = Math.round(mu[k][j]);
        for (let i = 0; i < n; i++) {
          B[k][i] -= q * B[j][i];
        }
        ({ Bstar, mu } = computeGso());
      }
    }
    let nk = 0;
    let nk1 = 0;
    for (let i = 0; i < n; i++) {
      nk += Bstar[k][i] * Bstar[k][i];
      nk1 += Bstar[k - 1][i] * Bstar[k - 1][i];
    }
    if (nk >= (0.99 - mu[k][k - 1] * mu[k][k - 1]) * nk1) {
      k += 1;
    } else {
      const tmp = B[k];
      B[k] = B[k - 1];
      B[k - 1] = tmp;
      k = Math.max(k - 1, 1);
    }
  }

  const clean = (x: number) => (x === 0 ? 0 : x);
  return [
    [clean(B[0][0]), clean(B[0][1]), clean(B[0][2]), clean(B[0][3])],
    [clean(B[1][0]), clean(B[1][1]), clean(B[1][2]), clean(B[1][3])],
    [clean(B[2][0]), clean(B[2][1]), clean(B[2][2]), clean(B[2][3])],
    [clean(B[3][0]), clean(B[3][1]), clean(B[3][2]), clean(B[3][3])],
  ];
}

/**
 * Finds an orthogonal integer basis M of Lambda = {z in Z^4 : z mod ell in V_d}
 * satisfying M * M^T = ell * I_4 (Kiltz Lemma 16.1).
 */
export function findKiltzOrthogonalBasis(
  u: Vec4,
  v: Vec4,
  ell: number = KILTZ_TOY_ELL
): Mat4 {
  let c1 = -1;
  let c2 = -1;
  for (let i = 0; i < 4 && c1 < 0; i++) {
    for (let j = i + 1; j < 4; j++) {
      if (mod(u[i] * v[j] - u[j] * v[i], ell) !== 0) {
        c1 = i;
        c2 = j;
        break;
      }
    }
  }
  if (c1 < 0 || c2 < 0) {
    throw new Error("Degenerate isotropic plane");
  }
  const det = mod(u[c1] * v[c2] - u[c2] * v[c1], ell);
  const invDet = modInv(det, ell);
  const r1 = [0, 1, 2, 3].map((j) => mod((v[c2] * u[j] - u[c2] * v[j]) * invDet, ell));
  const r2 = [0, 1, 2, 3].map((j) => mod((-v[c1] * u[j] + u[c1] * v[j]) * invDet, ell));
  const rows: number[][] = [r1, r2];
  for (let c = 0; c < 4; c++) {
    if (c !== c1 && c !== c2) {
      const basisVec = [0, 0, 0, 0];
      basisVec[c] = ell;
      rows.push(basisVec);
    }
  }
  return lll4D(rows);
}

/**
 * Builds the complete Kiltz E^4 zero-hyperplane and polynomial-root trace for
 * secretD in {0..18} on the ell = 19 toy order and r = 7 torsion grid slice.
 */
export function buildKiltzTraceForSecret(
  secretD: number,
  ell: number = KILTZ_TOY_ELL,
  r: number = KILTZ_TOY_R
): KiltzToyTrace {
  const d = mod(secretD, ell);
  const { u, v } = makeKiltzIsotropicPlane(d, ell);
  const M = findKiltzOrthogonalBasis(u, v, ell);

  const sliceCells: KiltzSliceCell[] = [];
  const rowCounts = [0, 0, 0, 0];
  let zeroCellCount = 0;

  for (let z2 = 0; z2 < r; z2++) {
    for (let z1 = 0; z1 < r; z1++) {
      const z: Vec4 = [z1, z2, KILTZ_SLICE_Z3, KILTZ_SLICE_Z4];
      const hitRows: number[] = [];
      for (let i = 0; i < 4; i++) {
        if (mod(dot4(M[i], z), r) === 0) {
          hitRows.push(i);
          rowCounts[i] += 1;
        }
      }
      if (hitRows.length > 0) zeroCellCount += 1;
      sliceCells.push({ z1, z2, hitRows });
    }
  }

  const candidates: KiltzCandidateScore[] = [];
  let uniqueRoot = -1;
  for (let x = 0; x < ell; x++) {
    const { u: uX } = makeKiltzIsotropicPlane(x, ell);
    const matchedRows: number[] = [];
    for (let i = 0; i < 4; i++) {
      if (mod(dot4(M[i], uX), ell) === 0) {
        matchedRows.push(i);
      }
    }
    const zeroFactors = matchedRows.length;
    const isMatch = zeroFactors === 4;
    if (isMatch) uniqueRoot = x;
    candidates.push({ x, zeroFactors, matchedRows, isMatch });
  }

  return {
    ell,
    r,
    secretD: d,
    u,
    v,
    M,
    sliceCells,
    zeroCellCount,
    rowCellCounts: [rowCounts[0], rowCounts[1], rowCounts[2], rowCounts[3]],
    candidates,
    uniqueRoot,
  };
}

export function formatVec4(v: Vec4): string {
  return `(${v[0]}, ${v[1]}, ${v[2]}, ${v[3]})`;
}

/**
 * Evaluates all r^3 points of the 3D cross-section z = (z1, z2, z3, z4) mod r
 * (default 7x7x7 = 343 points at z4 = 2), recording which walls m_i vanish at each point.
 */
export function buildKiltz3DCubePoints(
  M: Mat4,
  r: number = KILTZ_TOY_R,
  z4: number = KILTZ_SLICE_Z4
): readonly KiltzCubePoint[] {
  const pts: KiltzCubePoint[] = [];
  for (let z3 = 0; z3 < r; z3++) {
    for (let z2 = 0; z2 < r; z2++) {
      for (let z1 = 0; z1 < r; z1++) {
        const z: Vec4 = [z1, z2, z3, z4];
        const hitRows: number[] = [];
        for (let i = 0; i < 4; i++) {
          if (mod(dot4(M[i], z), r) === 0) {
            hitRows.push(i);
          }
        }
        pts.push({ z1, z2, z3, hitRows });
      }
    }
  }
  return pts;
}

const CUBE_EDGES: readonly (readonly [readonly [number, number, number], readonly [number, number, number]])[] = [
  [[0, 0, 0], [1, 0, 0]],
  [[0, 1, 0], [1, 1, 0]],
  [[0, 0, 1], [1, 0, 1]],
  [[0, 1, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 1, 0]],
  [[1, 0, 0], [1, 1, 0]],
  [[0, 0, 1], [0, 1, 1]],
  [[1, 0, 1], [1, 1, 1]],
  [[0, 0, 0], [0, 0, 1]],
  [[1, 0, 0], [1, 0, 1]],
  [[0, 1, 0], [0, 1, 1]],
  [[1, 1, 0], [1, 1, 1]],
];

/**
 * Clips all parallel integer sheets of a single wall
 *   row[0]*z1 + row[1]*z2 + row[2]*z3 = r*k - row[3]*z4
 * to the closed cube [0, r-1]^3, returning cyclically ordered convex polygons
 * ready for 3D copperplate rendering.
 */
export function clipWallPlanesToCube(
  row: Vec4,
  r: number = KILTZ_TOY_R,
  z4: number = KILTZ_SLICE_Z4
): readonly (readonly Point3D[])[] {
  const [a, b, c, d4] = row;
  const norm = Math.hypot(a, b, c);
  if (norm < 1e-9) return [];

  const maxC = r - 1;
  const minVal = Math.min(0, a * maxC) + Math.min(0, b * maxC) + Math.min(0, c * maxC);
  const maxVal = Math.max(0, a * maxC) + Math.max(0, b * maxC) + Math.max(0, c * maxC);

  const kMin = Math.floor((minVal + d4 * z4) / r) - 1;
  const kMax = Math.ceil((maxVal + d4 * z4) / r) + 1;

  // Orthonormal tangent basis (uAxis, vAxis) perpendicular to normal n = (a, b, c)/norm
  const nx = a / norm;
  const ny = b / norm;
  const nz = c / norm;
  const refX = Math.abs(nx) < 0.8 ? 1 : 0;
  const refY = Math.abs(nx) < 0.8 ? 0 : 1;
  const refZ = 0;
  let ux = ny * refZ - nz * refY;
  let uy = nz * refX - nx * refZ;
  let uz = nx * refY - ny * refX;
  const uLen = Math.hypot(ux, uy, uz);
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;
  const vx = ny * uz - nz * uy;
  const vy = nz * ux - nx * uz;
  const vz = nx * uy - ny * ux;

  const polygons: Point3D[][] = [];
  for (let k = kMin; k <= kMax; k++) {
    const rhs = r * k - d4 * z4;
    if (rhs < minVal - 1e-6 || rhs > maxVal + 1e-6) continue;

    const verts: Point3D[] = [];
    for (const [p0, p1] of CUBE_EDGES) {
      const x0 = p0[0] * maxC;
      const y0 = p0[1] * maxC;
      const z0 = p0[2] * maxC;
      const x1 = p1[0] * maxC;
      const y1 = p1[1] * maxC;
      const z1 = p1[2] * maxC;
      const f0 = a * x0 + b * y0 + c * z0 - rhs;
      const f1 = a * x1 + b * y1 + c * z1 - rhs;
      if (Math.abs(f0) < 1e-7 && Math.abs(f1) < 1e-7) {
        verts.push({ x: x0, y: y0, z: z0 }, { x: x1, y: y1, z: z1 });
      } else if (f0 * f1 <= 1e-9 && Math.abs(f1 - f0) > 1e-9) {
        const t = Math.max(0, Math.min(1, -f0 / (f1 - f0)));
        verts.push({
          x: x0 + (x1 - x0) * t,
          y: y0 + (y1 - y0) * t,
          z: z0 + (z1 - z0) * t,
        });
      }
    }

    // Deduplicate near-identical corner intersections
    const unique: Point3D[] = [];
    for (const pt of verts) {
      if (!unique.some((q) => Math.hypot(q.x - pt.x, q.y - pt.y, q.z - pt.z) < 1e-4)) {
        unique.push(pt);
      }
    }
    if (unique.length < 3) continue;

    // Sort cyclically around centroid in the plane's (u, v) tangent basis
    const cx = unique.reduce((s, p) => s + p.x, 0) / unique.length;
    const cy = unique.reduce((s, p) => s + p.y, 0) / unique.length;
    const cz = unique.reduce((s, p) => s + p.z, 0) / unique.length;
    unique.sort((p, q) => {
      const pu = (p.x - cx) * ux + (p.y - cy) * uy + (p.z - cz) * uz;
      const pv = (p.x - cx) * vx + (p.y - cy) * vy + (p.z - cz) * vz;
      const qu = (q.x - cx) * ux + (q.y - cy) * uy + (q.z - cz) * uz;
      const qv = (q.x - cx) * vx + (q.y - cy) * vy + (q.z - cz) * vz;
      return Math.atan2(pv, pu) - Math.atan2(qv, qu);
    });
    polygons.push(unique);
  }
  return polygons;
}

export interface KiltzCubeIntersection {
  /** Ordered row indices [r0, r1, r2, r3] so walls r0, r1, r2 intersect 343 -> 49 -> 7 -> 1 in F_r^3. */
  order: readonly [number, number, number, number];
  /** All 49 cube points satisfying wall r0. */
  wall1Pts: readonly KiltzCubePoint[];
  /** All 7 cube points satisfying both walls r0 and r1 (intersection line mod r). */
  linePts: readonly KiltzCubePoint[];
  /** The single cube point satisfying walls r0, r1, and r2 simultaneously. */
  uniquePt: KiltzCubePoint;
}

/**
 * Computes the exact cumulative 343 -> 49 -> 7 -> 1 intersection sequence of three
 * linearly independent walls of M on the 3D slice z4 = const (mod r).
 * Because det(M) = 19^2 == 4 != 0 (mod 7), at least one triple of rows is guaranteed
 * to have full rank 3 on (z1, z2, z3) mod 7 for every secret key d in 0..18.
 */
export function computeKiltzCubeIntersection(
  M: readonly [Vec4, Vec4, Vec4, Vec4],
  r: number = KILTZ_TOY_R,
  z4: number = KILTZ_SLICE_Z4
): KiltzCubeIntersection {
  const cubePts = buildKiltz3DCubePoints(M, r, z4);
  const triples: readonly (readonly [number, number, number, number])[] = [
    [0, 1, 2, 3],
    [0, 1, 3, 2],
    [0, 2, 3, 1],
    [1, 2, 3, 0],
  ];

  for (const order of triples) {
    const [r0, r1, r2] = order;
    const wall1Pts = cubePts.filter((p) => p.hitRows.includes(r0));
    const linePts = wall1Pts.filter((p) => p.hitRows.includes(r1));
    const singlePts = linePts.filter((p) => p.hitRows.includes(r2));
    if (wall1Pts.length === r * r && linePts.length === r && singlePts.length === 1) {
      // Order the 7 line points geometrically along their primary varying axis for clean rendering
      const sortedLine = [...linePts].sort((a, b) => a.z1 - b.z1 || a.z2 - b.z2 || a.z3 - b.z3);
      return {
        order,
        wall1Pts,
        linePts: sortedLine,
        uniquePt: singlePts[0],
      };
    }
  }
  throw new Error("Kiltz matrix M failed to produce an invertible 3x3 mod-r intersection triple");
}
