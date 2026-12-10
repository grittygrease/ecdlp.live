/**
 * ecdlp.live Clause 10: Ordered Transparency Log
 *
 * Pure TypeScript cryptographic core shared across Cloudflare Workers, Vitest,
 * and the zero-network browser offline verifier (`/protocol#verify-bundle`):
 * - Level 1-3: Specialized Bucketized SEAL Public Snapshots
 *   (`draft-sullivan-cfrg-raae-04` §4.7.1-§4.7.3, `draft-sullivan-seal-concrete-01` §5.3, §5.3.1, §6.3)
 * - Outer Landmark History: Merkle Tree Ladder (MTL) Mode Signatures
 *   (`draft-harvey-cfrg-mtl-mode-09`, instantiation `ML-DSA-65-MTL-SHAKE-192`, n = 24 bytes)
 * - Curve-bucket salted hiding quarantine commitments (private until disclosed)
 * - Adaptive 98-slot/day tapered Landmark schedule (`3s -> 30s -> 5m -> 1h`)
 */
import { hkdf } from "@noble/hashes/hkdf";
import { sha256 } from "@noble/hashes/sha256";
import { sha384, sha512 } from "@noble/hashes/sha512";
import { cshake256 } from "@noble/hashes/sha3-addons";
import { ml_dsa65 } from "@noble/post-quantum/ml-dsa";

/**
 * Runtime signature of `@noble/post-quantum@0.4.1`'s FIPS 204 ML-DSA-65
 * (`ml-dsa.js` accepts optional `ctx?: Uint8Array` on both `sign` and `verify`,
 * though the 0.4.1 `.d.ts` `Signer` type omits the 4th `ctx` argument on `verify`).
 */
const mlDsa65 = ml_dsa65 as {
  keygen: (seed: Uint8Array) => { secretKey: Uint8Array; publicKey: Uint8Array };
  sign: (
    secretKey: Uint8Array,
    msg: Uint8Array,
    ctx?: Uint8Array,
    random?: Uint8Array
  ) => Uint8Array;
  verify: (
    publicKey: Uint8Array,
    msg: Uint8Array,
    sig: Uint8Array,
    ctx?: Uint8Array
  ) => boolean;
};

export const TLOG_PROTOCOL_ID = "ecdlp.live/transparency-log/v1";
export const TLOG_MTL_SUITE = "ML-DSA-65-MTL-SHAKE-192";
export const TLOG_MTL_N_BYTES = 24;
export const TLOG_MTL_SID_BYTES = 48;
export const TLOG_MTL_MLDSA65_PK_BYTES = 1952;
export const TLOG_MTL_MLDSA65_SIG_BYTES = 3309;
export const TLOG_MTL_CONTEXT = "ecdlp.live:mtl-v1:ML-DSA-65-MTL-SHAKE-192";
export const TLOG_MTL_MSG_CTX = "ecdlp.live:landmark:v1";
export const TLOG_MTL_SID_DOMAIN = "ecdlp.live:mtl-sid:v1";
export const TLOG_SEAL_HASH_BYTES = 48;
export const TLOG_BUCKET_SUBEPOCH_SHIFT = 8;
export const TLOG_BUCKET_SUBEPOCH_SIZE = 1 << TLOG_BUCKET_SUBEPOCH_SHIFT; // 256
export const TLOG_LEAF_BYTES = 129;
export const TLOG_LEAF_TYPE_PUBLIC = 0x01;
export const TLOG_LEAF_TYPE_QUARANTINE = 0x02;
export const TLOG_QUARANTINE_COMMIT_PREFIX = "ecdlp.live:quarantine-commit:v1:";
export const TLOG_ROUGHTIME_NONCE_PREFIX = "ecdlp.live:rt:v1:";
export const TLOG_LANDMARK_MAGIC = "ecdlp.live:landmark:v1";
export const TLOG_LANDMARKS_PER_DAY = 98;

const TE = new TextEncoder();
const ZERO_32 = new Uint8Array(32);
const ZERO_40 = new Uint8Array(40);
const ZERO_72 = new Uint8Array(72);
const MTL_CONTEXT_BYTES = TE.encode(TLOG_MTL_CONTEXT);
const MTL_MSG_CTX_BYTES = TE.encode(TLOG_MTL_MSG_CTX);
const MTL_SID_DOMAIN_BYTES = TE.encode(TLOG_MTL_SID_DOMAIN);
const LANDMARK_MAGIC_BYTES = TE.encode(TLOG_LANDMARK_MAGIC);
const EMPTY_BYTES = new Uint8Array(0);
const SHA384_EMPTY = sha384(EMPTY_BYTES);

// ---------------------------------------------------------------------------
// Byte & hex helpers (zero Node/DOM dependency)
// ---------------------------------------------------------------------------

export function bytesToHex(bytes: Uint8Array): string {
  let out = "";
  for (let i = 0; i < bytes.length; i++) {
    out += bytes[i].toString(16).padStart(2, "0");
  }
  return out;
}

export function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().replace(/^0x/i, "").toLowerCase();
  if (clean.length % 2 !== 0 || !/^[0-9a-f]*$/.test(clean)) {
    throw new Error(`Invalid hex string (length ${clean.length})`);
  }
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

export function concatBytes(...parts: Uint8Array[]): Uint8Array {
  let total = 0;
  for (const p of parts) total += p.length;
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.length;
  }
  return out;
}

export function constantTimeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export function u16be(n: number): Uint8Array {
  if (!Number.isInteger(n) || n < 0 || n > 0xffff) {
    throw new RangeError(`u16be out of range: ${n}`);
  }
  return new Uint8Array([(n >>> 8) & 0xff, n & 0xff]);
}

export function u32be(n: number): Uint8Array {
  if (!Number.isInteger(n) || n < 0 || n > 0xffffffff) {
    throw new RangeError(`u32be out of range: ${n}`);
  }
  return new Uint8Array([
    (n >>> 24) & 0xff,
    (n >>> 16) & 0xff,
    (n >>> 8) & 0xff,
    n & 0xff,
  ]);
}

export function u64be(n: number | bigint): Uint8Array {
  const v = typeof n === "bigint" ? n : BigInt(n);
  if (v < 0n || v > 0xffffffffffffffffn) {
    throw new RangeError(`u64be out of range: ${v}`);
  }
  const out = new Uint8Array(8);
  let rem = v;
  for (let i = 7; i >= 0; i--) {
    out[i] = Number(rem & 0xffn);
    rem >>= 8n;
  }
  return out;
}

function readU16be(buf: Uint8Array, offset: number): number {
  return (buf[offset] << 8) | buf[offset + 1];
}

function readU32be(buf: Uint8Array, offset: number): number {
  return (
    ((buf[offset] << 24) >>> 0) |
    (buf[offset + 1] << 16) |
    (buf[offset + 2] << 8) |
    buf[offset + 3]
  );
}

function readU64be(buf: Uint8Array, offset: number): bigint {
  let v = 0n;
  for (let i = 0; i < 8; i++) {
    v = (v << 8n) | BigInt(buf[offset + i]);
  }
  return v;
}

function readSafeU64be(buf: Uint8Array, offset: number): number {
  const v = readU64be(buf, offset);
  if (v > BigInt(Number.MAX_SAFE_INTEGER)) {
    throw new RangeError(`u64 value exceeds MAX_SAFE_INTEGER: ${v}`);
  }
  return Number(v);
}

// ---------------------------------------------------------------------------
// Adaptive Tapered Landmark Schedule (98 slots / UTC day)
// ---------------------------------------------------------------------------

export interface TaperedPhaseSpec {
  readonly phase: 1 | 2 | 3 | 4;
  readonly label: string;
  readonly windowUtc: string;
  readonly startSec: number;
  readonly endSec: number;
  readonly cadenceSec: number;
  readonly slotOffset: number;
  readonly slotCount: number;
}

export const TLOG_TAPERED_PHASES: readonly TaperedPhaseSpec[] = [
  {
    phase: 1,
    label: "Opening sprint",
    windowUtc: "00:00:00-00:02:00",
    startSec: 0,
    endSec: 120,
    cadenceSec: 3,
    slotOffset: 0,
    slotCount: 40,
  },
  {
    phase: 2,
    label: "Active race",
    windowUtc: "00:02:00-00:15:00",
    startSec: 120,
    endSec: 900,
    cadenceSec: 30,
    slotOffset: 40,
    slotCount: 26,
  },
  {
    phase: 3,
    label: "First-hour settle",
    windowUtc: "00:15:00-01:00:00",
    startSec: 900,
    endSec: 3600,
    cadenceSec: 300,
    slotOffset: 66,
    slotCount: 9,
  },
  {
    phase: 4,
    label: "Quiet tail",
    windowUtc: "01:00:00-24:00:00",
    startSec: 3600,
    endSec: 86400,
    cadenceSec: 3600,
    slotOffset: 75,
    slotCount: 23,
  },
] as const;

export interface LandmarkSlotInfo {
  utcDate: string;
  slotIndex: number; // 0..97
  phase: 1 | 2 | 3 | 4;
  cadenceSec: number;
  slotStartMs: number;
  slotEndMs: number;
  slotKey: string; // YYYY-MM-DD#SS
}

/**
 * Maps any UTC millisecond timestamp to its deterministic tapered Landmark slot
 * (`0..97` per UTC day).
 */
export function landmarkSlotForTime(utcMs: number): LandmarkSlotInfo {
  const safeMs = Math.max(0, Math.floor(utcMs));
  const dayMs = Math.floor(safeMs / 86_400_000) * 86_400_000;
  const utcDate = new Date(dayMs).toISOString().slice(0, 10);
  const secOfDay = Math.floor((safeMs - dayMs) / 1000);

  for (const p of TLOG_TAPERED_PHASES) {
    if (secOfDay >= p.startSec && secOfDay < p.endSec) {
      const localIdx = Math.floor((secOfDay - p.startSec) / p.cadenceSec);
      const slotIndex = p.slotOffset + localIdx;
      const slotStartMs = dayMs + (p.startSec + localIdx * p.cadenceSec) * 1000;
      const slotEndMs = slotStartMs + p.cadenceSec * 1000;
      return {
        utcDate,
        slotIndex,
        phase: p.phase,
        cadenceSec: p.cadenceSec,
        slotStartMs,
        slotEndMs,
        slotKey: `${utcDate}#${String(slotIndex).padStart(2, "0")}`,
      };
    }
  }

  // Fallback (unreachable for valid UTC ms)
  const last = TLOG_TAPERED_PHASES[TLOG_TAPERED_PHASES.length - 1];
  const slotIndex = TLOG_LANDMARKS_PER_DAY - 1;
  return {
    utcDate,
    slotIndex,
    phase: last.phase,
    cadenceSec: last.cadenceSec,
    slotStartMs: dayMs + 82_800_000,
    slotEndMs: dayMs + 86_400_000,
    slotKey: `${utcDate}#${String(slotIndex).padStart(2, "0")}`,
  };
}

// ---------------------------------------------------------------------------
// Level 1: Bucket Keys, Proof Content Hash, Salted Quarantine Commitments, Leaves
// ---------------------------------------------------------------------------

export function dailyBucketKey(utcDate: string, curveId: string): string {
  return `curve:${utcDate}:${curveId}`;
}

export function vaultBucketKey(specialSlug: string): string {
  return `vault:${specialSlug}`;
}

export type CanonicalLeafProofInput =
  | {
      kind: "curve";
      curveId: string;
      round: number;
      handle: string;
      binding?: string | null;
      publicKeyHex: string;
      signatureHex: string;
    }
  | {
      kind: "special";
      specialSlug: string;
      handle: string;
      binding?: string | null;
      publicKeyHex: string;
      signatureHex: string;
    };

/**
 * Canonical UTF-8 proof preimage hashed into `PublicLeafMeta` or committed with
 * a 32-byte randomizer inside `BlindedLeafMeta` during HTTP 202 quarantine.
 */
export function canonicalLeafDigestInput(input: CanonicalLeafProofInput): string {
  const binding = input.binding && input.binding.trim().length > 0 ? input.binding.trim() : "";
  const pk = input.publicKeyHex.trim().toLowerCase();
  const sig = input.signatureHex.trim().toLowerCase();
  if (input.kind === "curve") {
    return `ecdlp.live:leaf:v1:curve|${input.curveId}|${input.round}|${input.handle}|${binding}|${pk}|${sig}`;
  }
  return `ecdlp.live:leaf:v1:special|${input.specialSlug}|${input.handle}|${binding}|${pk}|${sig}`;
}

export function computePublicProofContentHash(input: CanonicalLeafProofInput): Uint8Array {
  return sha256(TE.encode(canonicalLeafDigestInput(input)));
}

/**
 * Salted hiding commitment for HTTP 202 quarantined submissions:
 *   C = SHA-256("ecdlp.live:quarantine-commit:v1:" || rand_32B || UTF8(canonicalLeafDigestInput))
 *
 * Unlike a bare digest (`draft-sullivan-cfrg-raae-04` §4.7.3), a uniform 32-byte
 * withheld randomizer prevents offline equality testing against deterministic
 * RFC 6979 / Ed25519 signatures.
 */
export function computeQuarantineCommitment(
  randomizer32B: Uint8Array,
  input: CanonicalLeafProofInput
): Uint8Array {
  if (randomizer32B.length !== 32) {
    throw new Error(`Quarantine randomizer must be 32 bytes (got ${randomizer32B.length})`);
  }
  return sha256(
    concatBytes(
      TE.encode(TLOG_QUARANTINE_COMMIT_PREFIX),
      randomizer32B,
      TE.encode(canonicalLeafDigestInput(input))
    )
  );
}

export function verifyQuarantineCommitmentOpening(params: {
  randomizerHex: string;
  commitmentHex: string;
  proofInput: CanonicalLeafProofInput;
}): boolean {
  try {
    const rand = hexToBytes(params.randomizerHex);
    const expected = hexToBytes(params.commitmentHex);
    if (rand.length !== 32 || expected.length !== 32) return false;
    const actual = computeQuarantineCommitment(rand, params.proofInput);
    return constantTimeEqual(actual, expected);
  } catch {
    return false;
  }
}

export function generateQuarantineRandomizerHex(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

export interface PublicBucketLeafInput {
  leafIndex: number;
  isFinal?: boolean;
  receivedAtMs: number;
  solveMs: number; // 0 for Vault submissions
  contentHash32B: Uint8Array;
  binding?: string | null;
  quarantineOrigin?: {
    quarantineLeafIndex: number;
    commitment32B: Uint8Array;
  } | null;
}

export interface QuarantineBucketLeafInput {
  leafIndex: number;
  isFinal?: boolean;
  receivedAtMs: number;
  solveMs: number; // 0 for Vault submissions
  commitment32B: Uint8Array;
}

/**
 * Encodes a fixed 129-byte public submission leaf (`leaf_type = 0x01`).
 */
export function encodePublicBucketLeaf(input: PublicBucketLeafInput): Uint8Array {
  if (input.contentHash32B.length !== 32) {
    throw new Error("contentHash32B must be 32 bytes");
  }
  const indexAndFinal = (BigInt(input.leafIndex) << 1n) | (input.isFinal ? 1n : 0n);
  const trimmedBinding =
    input.binding && input.binding.trim().length > 0 ? input.binding.trim() : null;
  const bindingHash = trimmedBinding ? sha256(TE.encode(trimmedBinding)) : ZERO_32;

  let qLink: Uint8Array = ZERO_40;
  if (input.quarantineOrigin) {
    if (input.quarantineOrigin.commitment32B.length !== 32) {
      throw new Error("quarantineOrigin.commitment32B must be 32 bytes");
    }
    qLink = concatBytes(
      u64be(input.quarantineOrigin.quarantineLeafIndex),
      input.quarantineOrigin.commitment32B
    );
  }

  const out = concatBytes(
    new Uint8Array([TLOG_LEAF_TYPE_PUBLIC]),
    u64be(indexAndFinal),
    u64be(Math.max(0, Math.floor(input.receivedAtMs))),
    u64be(Math.max(0, Math.floor(input.solveMs))),
    input.contentHash32B,
    bindingHash,
    qLink
  );
  if (out.length !== TLOG_LEAF_BYTES) {
    throw new Error(`Internal leaf encoding size mismatch: ${out.length}`);
  }
  return out;
}

/**
 * Encodes a fixed 129-byte salted quarantine commitment leaf (`leaf_type = 0x02`).
 */
export function encodeQuarantineBucketLeaf(input: QuarantineBucketLeafInput): Uint8Array {
  if (input.commitment32B.length !== 32) {
    throw new Error("commitment32B must be 32 bytes");
  }
  const indexAndFinal = (BigInt(input.leafIndex) << 1n) | (input.isFinal ? 1n : 0n);
  const out = concatBytes(
    new Uint8Array([TLOG_LEAF_TYPE_QUARANTINE]),
    u64be(indexAndFinal),
    u64be(Math.max(0, Math.floor(input.receivedAtMs))),
    u64be(Math.max(0, Math.floor(input.solveMs))),
    input.commitment32B,
    ZERO_72
  );
  if (out.length !== TLOG_LEAF_BYTES) {
    throw new Error(`Internal quarantine leaf encoding size mismatch: ${out.length}`);
  }
  return out;
}

export type DecodedBucketLeaf =
  | {
      leafType: typeof TLOG_LEAF_TYPE_PUBLIC;
      leafIndex: number;
      isFinal: boolean;
      receivedAtMs: number;
      solveMs: number;
      contentHashHex: string;
      bindingHashHex: string;
      hasQuarantineOrigin: boolean;
      quarantineLeafIndex: number | null;
      quarantineCommitmentHex: string | null;
    }
  | {
      leafType: typeof TLOG_LEAF_TYPE_QUARANTINE;
      leafIndex: number;
      isFinal: boolean;
      receivedAtMs: number;
      solveMs: number;
      commitmentHex: string;
    };

export function decodeBucketLeaf(bytes: Uint8Array): DecodedBucketLeaf {
  if (bytes.length !== TLOG_LEAF_BYTES) {
    throw new Error(`Bucket leaf must be ${TLOG_LEAF_BYTES} bytes (got ${bytes.length})`);
  }
  const leafType = bytes[0];
  const idxFinal = readU64be(bytes, 1);
  const leafIndex = Number(idxFinal >> 1n);
  const isFinal = (idxFinal & 1n) === 1n;
  const receivedAtMs = readSafeU64be(bytes, 9);
  const solveMs = readSafeU64be(bytes, 17);

  if (leafType === TLOG_LEAF_TYPE_PUBLIC) {
    const contentHashHex = bytesToHex(bytes.subarray(25, 57));
    const bindingHashHex = bytesToHex(bytes.subarray(57, 89));
    const qSlice = bytes.subarray(89, 129);
    const hasQuarantineOrigin = !constantTimeEqual(qSlice, ZERO_40);
    const quarantineLeafIndex = hasQuarantineOrigin ? readSafeU64be(bytes, 89) : null;
    const quarantineCommitmentHex = hasQuarantineOrigin
      ? bytesToHex(bytes.subarray(97, 129))
      : null;
    return {
      leafType: TLOG_LEAF_TYPE_PUBLIC,
      leafIndex,
      isFinal,
      receivedAtMs,
      solveMs,
      contentHashHex,
      bindingHashHex,
      hasQuarantineOrigin,
      quarantineLeafIndex,
      quarantineCommitmentHex,
    };
  }

  if (leafType === TLOG_LEAF_TYPE_QUARANTINE) {
    return {
      leafType: TLOG_LEAF_TYPE_QUARANTINE,
      leafIndex,
      isFinal,
      receivedAtMs,
      solveMs,
      commitmentHex: bytesToHex(bytes.subarray(25, 57)),
    };
  }

  throw new Error(`Unknown bucket leaf type: 0x${leafType.toString(16)}`);
}

// ---------------------------------------------------------------------------
// Levels 1-3: Specialized Bucketized SEAL Public Snapshots
// ---------------------------------------------------------------------------

/**
 * Unkeyed domain-separated KDF (`ikm = []`) matching SEAL public snapshots
 * (`draft-sullivan-seal-concrete-01` §5.3.1, §6.3 wide-chaining SHA-384).
 */
export function sealKdfPub(label: string, info: Uint8Array): Uint8Array {
  const salt = TE.encode(`${TLOG_PROTOCOL_ID}:${label}`);
  return hkdf(sha384, EMPTY_BYTES, salt, info, TLOG_SEAL_HASH_BYTES);
}

/**
 * Computes the 48-byte SEAL linear-tree bucket head `pd_b` from its contiguous
 * 129-byte leaf run:
 * - `m_b == 0` (`Unbroken`): binds `uint64(0) || SHA-384("")` (`seal-concrete-01` §5.3).
 * - `1 <= m_b <= 256`: single contiguous `SHA-384(Leaf_0 || ... || Leaf_{m_b-1})`.
 * - `m_b > 256`: two-level `2^8`-leaf sub-epoch fold (`sub_head(b, e)` -> `pd_b`).
 */
export function computeBucketHead(
  bucketKey: string,
  leaves: readonly Uint8Array[]
): Uint8Array {
  const keyBytes = TE.encode(bucketKey);
  const count = leaves.length;

  if (count === 0) {
    return sealKdfPub("bucket", concatBytes(keyBytes, u64be(0), SHA384_EMPTY));
  }

  for (let i = 0; i < count; i++) {
    if (leaves[i].length !== TLOG_LEAF_BYTES) {
      throw new Error(`Leaf ${i} in bucket ${bucketKey} has invalid length ${leaves[i].length}`);
    }
  }

  if (count <= TLOG_BUCKET_SUBEPOCH_SIZE) {
    const runDigest = sha384(concatBytes(...leaves));
    return sealKdfPub("bucket", concatBytes(keyBytes, u64be(count), runDigest));
  }

  // Two-level SEAL Epoch Digest Tree for high-volume buckets (> 256 leaves)
  const subHeads: Uint8Array[] = [];
  for (let start = 0, epoch = 0; start < count; start += TLOG_BUCKET_SUBEPOCH_SIZE, epoch++) {
    const slice = leaves.slice(start, start + TLOG_BUCKET_SUBEPOCH_SIZE);
    const subDigest = sha384(concatBytes(...slice));
    const subHead = sealKdfPub(
      "subepoch",
      concatBytes(keyBytes, u64be(epoch), u64be(slice.length), subDigest)
    );
    subHeads.push(subHead);
  }
  const epochsDigest = sha384(concatBytes(...subHeads));
  return sealKdfPub("bucket_epochs", concatBytes(keyBytes, u64be(count), epochsDigest));
}

export function computeEmptyBucketHead(bucketKey: string): Uint8Array {
  return computeBucketHead(bucketKey, []);
}

export function computeDayHead(params: {
  utcDate: string;
  drandRound: number;
  dayLeafCount: number;
  bucketHeads: readonly Uint8Array[];
}): Uint8Array {
  const joined =
    params.bucketHeads.length > 0 ? sha384(concatBytes(...params.bucketHeads)) : SHA384_EMPTY;
  return sealKdfPub(
    "day",
    concatBytes(
      TE.encode(params.utcDate),
      u64be(params.drandRound),
      u64be(params.dayLeafCount),
      joined
    )
  );
}

export function computeVaultHead(params: {
  vaultLeafCount: number;
  vaultBucketHeads: readonly Uint8Array[];
}): Uint8Array {
  const joined =
    params.vaultBucketHeads.length > 0
      ? sha384(concatBytes(...params.vaultBucketHeads))
      : SHA384_EMPTY;
  return sealKdfPub("vault", concatBytes(u64be(params.vaultLeafCount), joined));
}

export function computePublicSnapshot(params: {
  dayCount: number;
  totalLeafCount: number;
  vaultHead: Uint8Array;
  dayHeads: readonly Uint8Array[];
}): Uint8Array {
  if (params.vaultHead.length !== TLOG_SEAL_HASH_BYTES) {
    throw new Error(`vaultHead must be ${TLOG_SEAL_HASH_BYTES} bytes`);
  }
  const allHeads = [params.vaultHead, ...params.dayHeads];
  const joined = sha384(concatBytes(...allHeads));
  return sealKdfPub(
    "snapshot",
    concatBytes(u64be(params.dayCount), u64be(params.totalLeafCount), joined)
  );
}

// ---------------------------------------------------------------------------
// Landmark Canonical Encoding & RFC 10049 Roughtime Nonce Derivation
// ---------------------------------------------------------------------------

export interface LandmarkRecord {
  landmarkIndex: number;
  sealedAtMs: number;
  drandRound: number;
  drandRandomnessHex: string; // 32B hex
  pubSnapshotHex: string; // 48B hex
  totalLeafCount: number;
  dayCount: number;
  prevRoughtimeSrepSha256Hex: string; // 32B hex (all zeros if none)
}

/**
 * Encodes a Landmark record into its exact 174-byte canonical binary message
 * hashed into the outer MTL Mode Ladder.
 */
export function encodeLandmarkMessage(lm: LandmarkRecord): Uint8Array {
  const drandRand = hexToBytes(lm.drandRandomnessHex);
  const pubSnap = hexToBytes(lm.pubSnapshotHex);
  const prevRt = hexToBytes(lm.prevRoughtimeSrepSha256Hex);
  if (drandRand.length !== 32) throw new Error("drandRandomnessHex must be 32 bytes");
  if (pubSnap.length !== TLOG_SEAL_HASH_BYTES) {
    throw new Error(`pubSnapshotHex must be ${TLOG_SEAL_HASH_BYTES} bytes`);
  }
  if (prevRt.length !== 32) throw new Error("prevRoughtimeSrepSha256Hex must be 32 bytes");

  return concatBytes(
    LANDMARK_MAGIC_BYTES, // 22B
    u64be(lm.landmarkIndex), // 8B
    u64be(lm.sealedAtMs), // 8B
    u64be(lm.drandRound), // 8B
    drandRand, // 32B
    pubSnap, // 48B
    u64be(lm.totalLeafCount), // 8B
    u64be(lm.dayCount), // 8B
    prevRt // 32B
  );
}

/**
 * Derives the 32-byte RFC 10049 Roughtime `NONC` committing to a Signed Ladder
 * (SHA-512 truncated to first 32 bytes per RFC 10049 §5.1.2 & §8.2).
 */
export function deriveRoughtimeNonceForLadder(signedLadderBytes: Uint8Array): Uint8Array {
  return sha512(concatBytes(TE.encode(TLOG_ROUGHTIME_NONCE_PREFIX), signedLadderBytes)).subarray(
    0,
    32
  );
}

// ---------------------------------------------------------------------------
// Outer Landmark Log: Burt Kaliski's MTL Mode (`draft-harvey-cfrg-mtl-mode-09`)
// Instantiation: `ML-DSA-65-MTL-SHAKE-192` (`n = 24`, `SID = 48`, `cSHAKE256`)
// ---------------------------------------------------------------------------

export interface MtlKeypair {
  publicKey: Uint8Array; // 1,952 B
  secretKey: Uint8Array; // 4,032 B
  sid: Uint8Array; // 48 B (2n)
  publicKeyHex: string;
  sidHex: string;
}

const keypairCache = new Map<string, MtlKeypair>();

/**
 * Deterministically derives the FIPS 204 `ML-DSA-65` keypair and 48-byte MTL
 * Series Identifier (`SID`) from a 32-byte seed. Read-only cache per seed avoids
 * repeating keygen across requests in the same Worker isolate.
 */
export function deriveMtlKeypairFromSeedHex(seedHex: string): MtlKeypair {
  const clean = seedHex.trim().toLowerCase();
  const cached = keypairCache.get(clean);
  if (cached) return cached;

  const seed = hexToBytes(clean);
  if (seed.length !== 32) {
    throw new Error(`MTL ML-DSA-65 seed must be 32 bytes (got ${seed.length})`);
  }
  const { publicKey, secretKey } = mlDsa65.keygen(seed);
  const sid = cshake256(publicKey, {
    dkLen: TLOG_MTL_SID_BYTES,
    personalization: MTL_SID_DOMAIN_BYTES,
  });
  const kp: MtlKeypair = {
    publicKey,
    secretKey,
    sid,
    publicKeyHex: bytesToHex(publicKey),
    sidHex: bytesToHex(sid),
  };
  keypairCache.set(clean, kp);
  return kp;
}

export function deriveMtlSidFromPublicKey(publicKey: Uint8Array): Uint8Array {
  return cshake256(publicKey, {
    dkLen: TLOG_MTL_SID_BYTES,
    personalization: MTL_SID_DOMAIN_BYTES,
  });
}

function mtlAdrs(leftIndex: number, rightIndex: number): Uint8Array {
  return concatBytes(u64be(leftIndex), u64be(rightIndex));
}

/**
 * MTL Mode §8.2.1 & §11.1 `H_leaf` (`cSHAKE256`, `n = 24`):
 *   H_leaf(SID, ADRS(L, L), Rand, ctx_msg, msg)
 *     = cSHAKE256(SID || ADRS(L, L) || Rand || u8(len(ctx_msg)) || ctx_msg || msg, 192, "", TLOG_MTL_CONTEXT)
 */
export function mtlHashLeaf(
  sid: Uint8Array,
  leafIndex: number,
  randomizer: Uint8Array,
  message: Uint8Array,
  ctxMsg: Uint8Array = MTL_MSG_CTX_BYTES
): Uint8Array {
  if (sid.length !== TLOG_MTL_SID_BYTES) {
    throw new Error(`MTL SID must be ${TLOG_MTL_SID_BYTES} bytes`);
  }
  if (randomizer.length !== TLOG_MTL_N_BYTES) {
    throw new Error(`MTL randomizer must be ${TLOG_MTL_N_BYTES} bytes`);
  }
  if (ctxMsg.length > 255) {
    throw new Error("MTL ctx_msg must be <= 255 bytes");
  }
  return cshake256(
    concatBytes(
      sid,
      mtlAdrs(leafIndex, leafIndex),
      randomizer,
      new Uint8Array([ctxMsg.length]),
      ctxMsg,
      message
    ),
    {
      dkLen: TLOG_MTL_N_BYTES,
      personalization: MTL_CONTEXT_BYTES,
    }
  );
}

/**
 * MTL Mode §8.2.2 & §11.1 `H_int` (`cSHAKE256`, `n = 24`):
 *   H_int(SID, ADRS(L, R), H_L, H_R)
 *     = cSHAKE256(SID || ADRS(L, R) || H_L || H_R, 192, "", TLOG_MTL_CONTEXT)
 */
export function mtlHashInt(
  sid: Uint8Array,
  leftIndex: number,
  rightIndex: number,
  leftHash: Uint8Array,
  rightHash: Uint8Array
): Uint8Array {
  if (sid.length !== TLOG_MTL_SID_BYTES) {
    throw new Error(`MTL SID must be ${TLOG_MTL_SID_BYTES} bytes`);
  }
  if (leftIndex >= rightIndex) {
    throw new Error(`MTL internal node requires L < R (got ${leftIndex}, ${rightIndex})`);
  }
  if (leftHash.length !== TLOG_MTL_N_BYTES || rightHash.length !== TLOG_MTL_N_BYTES) {
    throw new Error(`MTL child hashes must be ${TLOG_MTL_N_BYTES} bytes`);
  }
  return cshake256(
    concatBytes(sid, mtlAdrs(leftIndex, rightIndex), leftHash, rightHash),
    {
      dkLen: TLOG_MTL_N_BYTES,
      personalization: MTL_CONTEXT_BYTES,
    }
  );
}

export interface MtlRung {
  leftIndex: number;
  rightIndex: number;
  hash: Uint8Array; // 24B
}

export interface MtlLadder {
  flags: number; // 0
  sid: Uint8Array; // 48B
  rungs: MtlRung[];
}

export interface MtlSignedLadder {
  ladder: MtlLadder;
  signature: Uint8Array; // 3,309 B ML-DSA-65
}

export interface MtlAuthPath {
  flags: number; // 0
  sid: Uint8Array; // 48B
  randomizer: Uint8Array; // 24B
  leafIndex: number;
  rungLeft: number;
  rungRight: number;
  siblingHashes: Uint8Array[]; // each 24B
}

export function mtlNodeKey(leftIndex: number, rightIndex: number): string {
  return `${leftIndex}:${rightIndex}`;
}

/**
 * MTL Mode §6.6 Binary Rung Strategy: decomposes `totalCount = N` into
 * `popcount(N)` left-to-right perfect binary subtree ranges `(L, R)`.
 */
export function mtlBinaryRungRanges(totalCount: number): Array<[number, number]> {
  if (!Number.isInteger(totalCount) || totalCount < 0) {
    throw new RangeError(`Invalid totalCount: ${totalCount}`);
  }
  const ranges: Array<[number, number]> = [];
  let cursor = 0;
  let remaining = totalCount;
  while (remaining > 0) {
    let size = 1;
    while (size * 2 <= remaining) size *= 2;
    ranges.push([cursor, cursor + size - 1]);
    cursor += size;
    remaining -= size;
  }
  return ranges;
}

/**
 * Appends `leafIndex` (with precomputed 24-byte `leafHash`) to an MTL node set,
 * computing only the `v_B + 1` new nodes along the right spine (§6.6) and
 * returning them so the caller can persist only the incremental delta in D1.
 */
export function mtlAppendLeafToNodeSet(
  nodeMap: Map<string, Uint8Array>,
  sid: Uint8Array,
  leafIndex: number,
  leafHash: Uint8Array
): Array<{ leftIndex: number; rightIndex: number; hash: Uint8Array }> {
  const created: Array<{ leftIndex: number; rightIndex: number; hash: Uint8Array }> = [];
  nodeMap.set(mtlNodeKey(leafIndex, leafIndex), leafHash);
  created.push({ leftIndex: leafIndex, rightIndex: leafIndex, hash: leafHash });

  let curLeft = leafIndex;
  let curRight = leafIndex;
  let curHash = leafHash;
  let width = 1;

  // Whenever current right-aligned block is the right child of a power-of-two pair, merge left.
  while (Math.floor(curLeft / width) % 2 === 1 && curLeft >= width) {
    const siblingLeft = curLeft - width;
    const siblingRight = curLeft - 1;
    const siblingHash = nodeMap.get(mtlNodeKey(siblingLeft, siblingRight));
    if (!siblingHash) {
      throw new Error(`Missing MTL left sibling node (${siblingLeft}, ${siblingRight})`);
    }
    const parentLeft = siblingLeft;
    const parentRight = curRight;
    const parentHash = mtlHashInt(sid, parentLeft, parentRight, siblingHash, curHash);
    nodeMap.set(mtlNodeKey(parentLeft, parentRight), parentHash);
    created.push({ leftIndex: parentLeft, rightIndex: parentRight, hash: parentHash });

    curLeft = parentLeft;
    curHash = parentHash;
    width *= 2;
  }

  return created;
}

/**
 * Extracts the current §7.1 `MtlLadder` covering `totalCount` leaves.
 */
export function mtlExtractLadder(
  nodeMap: Map<string, Uint8Array>,
  sid: Uint8Array,
  totalCount: number
): MtlLadder {
  const ranges = mtlBinaryRungRanges(totalCount);
  if (ranges.length === 0) {
    throw new Error("Cannot build an MTL ladder for 0 leaves");
  }
  const rungs: MtlRung[] = ranges.map(([leftIndex, rightIndex]) => {
    const hash = nodeMap.get(mtlNodeKey(leftIndex, rightIndex));
    if (!hash) {
      throw new Error(`Missing MTL ladder rung (${leftIndex}, ${rightIndex})`);
    }
    return { leftIndex, rightIndex, hash };
  });
  return { flags: 0, sid, rungs };
}

/**
 * Computes the §6.7 / §7.3 `MtlAuthPath` from `leafIndex` up to its covering rung
 * in the ladder of size `totalCount`.
 */
export function mtlBuildAuthPath(
  nodeMap: Map<string, Uint8Array>,
  sid: Uint8Array,
  leafIndex: number,
  totalCount: number,
  randomizer: Uint8Array
): MtlAuthPath {
  if (leafIndex < 0 || leafIndex >= totalCount) {
    throw new RangeError(`leafIndex ${leafIndex} out of range [0, ${totalCount})`);
  }
  const ranges = mtlBinaryRungRanges(totalCount);
  const target = ranges.find(([l, r]) => leafIndex >= l && leafIndex <= r);
  if (!target) {
    throw new Error(`No binary rung covers leafIndex ${leafIndex} for N=${totalCount}`);
  }
  const [rungLeft, rungRight] = target;
  const rungWidth = rungRight - rungLeft + 1;
  const siblingHashes: Uint8Array[] = [];

  for (let width = 1; width < rungWidth; width *= 2) {
    const blockStart = leafIndex - ((leafIndex - rungLeft) % (width * 2));
    const mid = blockStart + width;
    const sibLeft = leafIndex < mid ? mid : blockStart;
    const sibRight = sibLeft + width - 1;
    const sibHash = nodeMap.get(mtlNodeKey(sibLeft, sibRight));
    if (!sibHash) {
      throw new Error(`Missing MTL auth path sibling (${sibLeft}, ${sibRight})`);
    }
    siblingHashes.push(sibHash);
  }

  return {
    flags: 0,
    sid,
    randomizer,
    leafIndex,
    rungLeft,
    rungRight,
    siblingHashes,
  };
}

// --- Exact MTL Mode binary wire encodings (§7.1-§7.3, §9.1-§9.3) ---

export function encodeMtlLadder(ladder: MtlLadder): Uint8Array {
  const parts: Uint8Array[] = [
    u16be(ladder.flags),
    ladder.sid,
    u16be(ladder.rungs.length),
  ];
  for (const r of ladder.rungs) {
    parts.push(u64be(r.leftIndex), u64be(r.rightIndex), r.hash);
  }
  return concatBytes(...parts);
}

export function decodeMtlLadder(bytes: Uint8Array): MtlLadder {
  const headerLen = 2 + TLOG_MTL_SID_BYTES + 2;
  if (bytes.length < headerLen) {
    throw new Error(`MTL ladder too short (${bytes.length} bytes)`);
  }
  const flags = readU16be(bytes, 0);
  if (flags !== 0) throw new Error(`Unsupported MTL ladder flags: ${flags}`);
  const sid = bytes.slice(2, 2 + TLOG_MTL_SID_BYTES);
  const rungCount = readU16be(bytes, 2 + TLOG_MTL_SID_BYTES);
  const rungSize = 16 + TLOG_MTL_N_BYTES;
  const expectedLen = headerLen + rungCount * rungSize;
  if (rungCount < 1 || bytes.length !== expectedLen) {
    throw new Error(`MTL ladder byte length mismatch (${bytes.length} != ${expectedLen})`);
  }
  const rungs: MtlRung[] = [];
  let off = headerLen;
  for (let i = 0; i < rungCount; i++) {
    const leftIndex = readSafeU64be(bytes, off);
    const rightIndex = readSafeU64be(bytes, off + 8);
    const hash = bytes.slice(off + 16, off + 16 + TLOG_MTL_N_BYTES);
    rungs.push({ leftIndex, rightIndex, hash });
    off += rungSize;
  }
  return { flags, sid, rungs };
}

export function encodeMtlSignedLadder(signedLadder: MtlSignedLadder): Uint8Array {
  const ladderBytes = encodeMtlLadder(signedLadder.ladder);
  return concatBytes(ladderBytes, u32be(signedLadder.signature.length), signedLadder.signature);
}

export function decodeMtlSignedLadder(bytes: Uint8Array): MtlSignedLadder {
  const headerLen = 2 + TLOG_MTL_SID_BYTES + 2;
  if (bytes.length < headerLen + 4) {
    throw new Error("MTL signed ladder truncated");
  }
  const rungCount = readU16be(bytes, 2 + TLOG_MTL_SID_BYTES);
  const ladderLen = headerLen + rungCount * (16 + TLOG_MTL_N_BYTES);
  if (bytes.length < ladderLen + 4) {
    throw new Error("MTL signed ladder missing signature length");
  }
  const ladder = decodeMtlLadder(bytes.subarray(0, ladderLen));
  const sigLen = readU32be(bytes, ladderLen);
  if (bytes.length !== ladderLen + 4 + sigLen) {
    throw new Error("MTL signed ladder trailing/truncated signature bytes");
  }
  const signature = bytes.slice(ladderLen + 4, ladderLen + 4 + sigLen);
  return { ladder, signature };
}

export function encodeMtlAuthPathBody(authPath: MtlAuthPath): Uint8Array {
  return concatBytes(
    u16be(authPath.flags),
    authPath.randomizer,
    u64be(authPath.leafIndex),
    u64be(authPath.rungLeft),
    u64be(authPath.rungRight),
    u16be(authPath.siblingHashes.length),
    ...authPath.siblingHashes
  );
}

/**
 * MTL Mode §9.2 Condensed Signature (`SID || auth_path`, `0 B` PQ signature).
 */
export function encodeMtlCondensedSignature(authPath: MtlAuthPath): Uint8Array {
  return concatBytes(authPath.sid, encodeMtlAuthPathBody(authPath));
}

export function decodeMtlCondensedSignature(bytes: Uint8Array): MtlAuthPath {
  const minLen = TLOG_MTL_SID_BYTES + 2 + TLOG_MTL_N_BYTES + 24 + 2;
  if (bytes.length < minLen) {
    throw new Error(`MTL condensed signature too short (${bytes.length} bytes)`);
  }
  const sid = bytes.slice(0, TLOG_MTL_SID_BYTES);
  let off = TLOG_MTL_SID_BYTES;
  const flags = readU16be(bytes, off);
  if (flags !== 0) throw new Error(`Unsupported MTL auth_path flags: ${flags}`);
  off += 2;
  const randomizer = bytes.slice(off, off + TLOG_MTL_N_BYTES);
  off += TLOG_MTL_N_BYTES;
  const leafIndex = readSafeU64be(bytes, off);
  const rungLeft = readSafeU64be(bytes, off + 8);
  const rungRight = readSafeU64be(bytes, off + 16);
  const sibCount = readU16be(bytes, off + 24);
  off += 26;
  const expectedLen = off + sibCount * TLOG_MTL_N_BYTES;
  if (bytes.length !== expectedLen) {
    throw new Error(`MTL condensed signature length mismatch (${bytes.length} != ${expectedLen})`);
  }
  const siblingHashes: Uint8Array[] = [];
  for (let i = 0; i < sibCount; i++) {
    siblingHashes.push(bytes.slice(off, off + TLOG_MTL_N_BYTES));
    off += TLOG_MTL_N_BYTES;
  }
  return { flags, sid, randomizer, leafIndex, rungLeft, rungRight, siblingHashes };
}

/**
 * MTL Mode §9.1 Full Signature (`SID || auth_path || signed_ladder`).
 */
export function encodeMtlFullSignature(
  authPath: MtlAuthPath,
  signedLadder: MtlSignedLadder
): Uint8Array {
  return concatBytes(encodeMtlCondensedSignature(authPath), encodeMtlSignedLadder(signedLadder));
}

/**
 * Signs an MTL Ladder using FIPS 204 `ML-DSA-65` with `TLOG_MTL_CONTEXT` as
 * the context string (§9.4 step 6).
 */
export function mtlSignLadder(secretKey: Uint8Array, ladder: MtlLadder): MtlSignedLadder {
  const ladderBytes = encodeMtlLadder(ladder);
  const signature = mlDsa65.sign(secretKey, ladderBytes, MTL_CONTEXT_BYTES);
  return { ladder, signature };
}

/**
 * Verifies an `ML-DSA-65` Signed Ladder (`draft-harvey-cfrg-mtl-mode-09` §9.5.1).
 */
export function mtlVerifySignedLadder(
  publicKey: Uint8Array,
  signedLadder: MtlSignedLadder
): boolean {
  if (
    publicKey.length !== TLOG_MTL_MLDSA65_PK_BYTES ||
    signedLadder.signature.length !== TLOG_MTL_MLDSA65_SIG_BYTES
  ) {
    return false;
  }
  try {
    const ladderBytes = encodeMtlLadder(signedLadder.ladder);
    return mlDsa65.verify(publicKey, ladderBytes, signedLadder.signature, MTL_CONTEXT_BYTES);
  } catch {
    return false;
  }
}

function isPowerOfTwo(n: number): boolean {
  return n > 0 && (n & (n - 1)) === 0;
}

function trailingZeros(n: number): number {
  if (n === 0) return 53;
  let c = 0;
  let x = n;
  while (x % 2 === 0) {
    c++;
    x = Math.floor(x / 2);
  }
  return c;
}

/**
 * MTL Mode Algorithm 7 (`mtl_rung`, §8.7) with §6.8 Backward Compatibility:
 * selects the lowest-degree compatible rung in `ladder` covering `authPath.leafIndex`
 * (allowing verification against any older cached ladder `N'` with `leafIndex < N' <= N`).
 */
export function mtlSelectRung(authPath: MtlAuthPath, ladder: MtlLadder): MtlRung | null {
  if (!constantTimeEqual(authPath.sid, ladder.sid)) return null;

  const leafIndex = authPath.leafIndex;
  const sibCount = authPath.siblingHashes.length;
  const targetWidth = 2 ** sibCount;
  const expectedLeft = leafIndex - (leafIndex % targetWidth);
  const expectedRight = expectedLeft + targetWidth - 1;
  if (authPath.rungLeft !== expectedLeft || authPath.rungRight !== expectedRight) {
    return null;
  }

  let best: MtlRung | null = null;
  let bestDegree = Number.POSITIVE_INFINITY;

  for (const rung of ladder.rungs) {
    const width = rung.rightIndex - rung.leftIndex + 1;
    if (
      rung.leftIndex <= leafIndex &&
      rung.rightIndex >= leafIndex &&
      isPowerOfTwo(width)
    ) {
      const degree = Math.round(Math.log2(width));
      const aligned = rung.leftIndex === 0 || degree <= trailingZeros(rung.leftIndex);
      if (aligned && degree <= sibCount && degree < bestDegree) {
        best = rung;
        bestDegree = degree;
      }
    }
  }

  return best;
}

/**
 * MTL Mode Algorithm 8 (`mtl_verify`, §8.8): verifies `message` and `authPath`
 * against a selected ladder rung `assocRung`.
 */
export function mtlVerifyAuthPath(
  message: Uint8Array,
  authPath: MtlAuthPath,
  assocRung: MtlRung,
  ctxMsg: Uint8Array = MTL_MSG_CTX_BYTES
): boolean {
  let targetHash = mtlHashLeaf(
    authPath.sid,
    authPath.leafIndex,
    authPath.randomizer,
    message,
    ctxMsg
  );

  if (
    authPath.leafIndex === assocRung.leftIndex &&
    authPath.leafIndex === assocRung.rightIndex
  ) {
    return constantTimeEqual(targetHash, assocRung.hash);
  }

  const leafIndex = authPath.leafIndex;
  for (let i = 1; i <= authPath.siblingHashes.length; i++) {
    const width = 2 ** i;
    const half = 2 ** (i - 1);
    const leftIndex = leafIndex - (leafIndex % width);
    const rightIndex = leftIndex + width - 1;
    const midIndex = leftIndex + half;
    const siblingHash = authPath.siblingHashes[i - 1];

    if (leafIndex < midIndex) {
      targetHash = mtlHashInt(authPath.sid, leftIndex, rightIndex, targetHash, siblingHash);
    } else {
      targetHash = mtlHashInt(authPath.sid, leftIndex, rightIndex, siblingHash, targetHash);
    }

    if (leftIndex === assocRung.leftIndex && rightIndex === assocRung.rightIndex) {
      return constantTimeEqual(targetHash, assocRung.hash);
    }
  }

  return false;
}

/**
 * MTL Mode Algorithm 11 (`mtl_vrfy`, §9.5.1): verifies a Full signature
 * (`ML-DSA-65` signature on the Ladder + Condensed authentication path to a
 * compatible rung).
 */
export function mtlVerifyFullSignature(params: {
  publicKey: Uint8Array;
  message: Uint8Array;
  authPath: MtlAuthPath;
  signedLadder: MtlSignedLadder;
  ctxMsg?: Uint8Array;
}): { ok: boolean; error?: string; matchedRung?: [number, number] } {
  if (!mtlVerifySignedLadder(params.publicKey, params.signedLadder)) {
    return { ok: false, error: "ML-DSA-65 Signed Ladder signature verification failed" };
  }
  const rung = mtlSelectRung(params.authPath, params.signedLadder.ladder);
  if (!rung) {
    return { ok: false, error: "No compatible rung found in Signed Ladder for auth_path" };
  }
  if (!mtlVerifyAuthPath(params.message, params.authPath, rung, params.ctxMsg)) {
    return { ok: false, error: "MTL authentication path hash verification failed" };
  }
  return { ok: true, matchedRung: [rung.leftIndex, rung.rightIndex] };
}
