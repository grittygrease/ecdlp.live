/**
 * RFC 10049 (Roughtime) Wire Encoder, Parser, and Verifier
 *
 * Implements exact RFC 10049 §4 (Message Format), §5.1 (Requests), §5.2 (Responses),
 * §5.3 (SHA-512-256 Merkle Tree Root Verification), and §5.4 (Ed25519 DELE + SREP
 * Signature & Time-Window Verification).
 *
 * Pure TypeScript (runs identically in Cloudflare Workers, Vitest, and the
 * zero-network browser offline bundle verifier).
 */
import { ed25519 } from "@noble/curves/ed25519";
import { sha256 } from "@noble/hashes/sha256";
import { sha512 } from "@noble/hashes/sha512";
import { bytesToHex, concatBytes, constantTimeEqual, hexToBytes } from "./transparencyLog";

export const ROUGHTIME_MAGIC_ASCII = "ROUGHTIM";
export const ROUGHTIME_VERSION_1 = 0x00000001;
export const ROUGHTIME_MIN_REQUEST_LEN = 1024;
export const ROUGHTIME_DELE_CONTEXT = "Roughtime v1 delegation signature\0";
export const ROUGHTIME_SREP_CONTEXT = "Roughtime v1 response signature\0";

const TE = new TextEncoder();
const ROUGHTIME_MAGIC_BYTES = TE.encode(ROUGHTIME_MAGIC_ASCII); // 8 bytes
const DELE_CONTEXT_BYTES = TE.encode(ROUGHTIME_DELE_CONTEXT);
const SREP_CONTEXT_BYTES = TE.encode(ROUGHTIME_SREP_CONTEXT);

// RFC 10049 uint32 little-endian tags (4 ASCII bytes, zero-padded to 4 bytes)
export const RT_TAG_CERT = tagToUint32("CERT");
export const RT_TAG_DELE = tagToUint32("DELE");
export const RT_TAG_INDX = tagToUint32("INDX");
export const RT_TAG_MAXT = tagToUint32("MAXT");
export const RT_TAG_MIDP = tagToUint32("MIDP");
export const RT_TAG_MINT = tagToUint32("MINT");
export const RT_TAG_NONC = tagToUint32("NONC");
export const RT_TAG_PATH = tagToUint32("PATH");
export const RT_TAG_PUBK = tagToUint32("PUBK");
export const RT_TAG_RADI = tagToUint32("RADI");
export const RT_TAG_ROOT = tagToUint32("ROOT");
export const RT_TAG_SIG = tagToUint32("SIG");
export const RT_TAG_SREP = tagToUint32("SREP");
export const RT_TAG_SRV = tagToUint32("SRV");
export const RT_TAG_TYPE = tagToUint32("TYPE");
export const RT_TAG_VER = tagToUint32("VER");
export const RT_TAG_VERS = tagToUint32("VERS");
export const RT_TAG_ZZZZ = tagToUint32("ZZZZ");

export interface RoughtimeServerConfig {
  name: string;
  host: string;
  port: number;
  protocol: "tcp" | "udp";
  publicKeyHex: string; // 32B Ed25519 long-term public key
}

/**
 * Known public Roughtime servers (Ed25519 keys from public Roughtime ecosystem
 * registry). External relayers can also submit verified RFC 10049 receipts from
 * UDP servers via `POST /api/tlog/landmark/:index/roughtime`.
 */
export const KNOWN_ROUGHTIME_SERVERS: readonly RoughtimeServerConfig[] = [
  {
    name: "time.txryan.com",
    host: "time.txryan.com",
    port: 2002,
    protocol: "tcp",
    publicKeyHex: "881563c60ff58fbcb5fa44144c161d4dab710a9a5eb14ff4ec3e0f303264d960",
  },
  {
    name: "Cloudflare-Roughtime-2",
    host: "roughtime.cloudflare.com",
    port: 2003,
    protocol: "udp",
    publicKeyHex: "d060fb737c8ff3111ce19976cdebb8dd9294bbc35558a2c8ec3d22fcfd197fef",
  },
  {
    name: "int08h-Roughtime",
    host: "roughtime.int08h.com",
    port: 2002,
    protocol: "udp",
    publicKeyHex: "016e6e0284d24c37c6e4d7d8d5b4e1d3c1949ceaa545bf875616c9dce0c9bec1",
  },
  {
    name: "roughtime.se",
    host: "roughtime.se",
    port: 2002,
    protocol: "udp",
    publicKeyHex: "4b70337d92790a349d909db564919bc6a7583ff4a813c7d7298d3e8a272c7a12",
  },
] as const;

export function tagToUint32(ascii: string): number {
  if (ascii.length < 1 || ascii.length > 4) {
    throw new Error(`Invalid Roughtime tag: ${ascii}`);
  }
  const b0 = ascii.charCodeAt(0) & 0xff;
  const b1 = ascii.length > 1 ? ascii.charCodeAt(1) & 0xff : 0;
  const b2 = ascii.length > 2 ? ascii.charCodeAt(2) & 0xff : 0;
  const b3 = ascii.length > 3 ? ascii.charCodeAt(3) & 0xff : 0;
  return ((b0 | (b1 << 8) | (b2 << 16) | (b3 << 24)) >>> 0);
}

function u32le(n: number): Uint8Array {
  return new Uint8Array([n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff]);
}

function u64le(n: number | bigint): Uint8Array {
  let v = typeof n === "bigint" ? n : BigInt(n);
  const out = new Uint8Array(8);
  for (let i = 0; i < 8; i++) {
    out[i] = Number(v & 0xffn);
    v >>= 8n;
  }
  return out;
}

function readU32le(buf: Uint8Array, off: number): number {
  return (
    (buf[off] | (buf[off + 1] << 8) | (buf[off + 2] << 16) | (buf[off + 3] << 24)) >>> 0
  );
}

function readU64le(buf: Uint8Array, off: number): bigint {
  let v = 0n;
  for (let i = 7; i >= 0; i--) {
    v = (v << 8n) | BigInt(buf[off + i]);
  }
  return v;
}

/** RFC 10049 §5.3 hash: first 32 bytes of SHA-512. */
export function roughtimeHash(data: Uint8Array): Uint8Array {
  return sha512(data).subarray(0, 32);
}

/** RFC 10049 §5.1.4 SRV tag value: H(0xff || server_public_key_32B). */
export function computeRoughtimeSrvTag(serverPublicKey: Uint8Array): Uint8Array {
  if (serverPublicKey.length !== 32) {
    throw new Error("Roughtime server Ed25519 public key must be 32 bytes");
  }
  return roughtimeHash(concatBytes(new Uint8Array([0xff]), serverPublicKey));
}

/**
 * Encodes a map of `(uint32 tag -> Uint8Array value)` into an RFC 10049 §4 message
 * sorted strictly in ascending uint32 tag order, with 4-byte aligned offsets.
 */
export function encodeRoughtimeMessage(entries: ReadonlyMap<number, Uint8Array>): Uint8Array {
  const sorted = [...entries.entries()].sort((a, b) => a[0] - b[0]);
  const n = sorted.length;
  if (n === 0) throw new Error("Roughtime message must contain at least one tag");

  const offsets: number[] = [];
  let cursor = 0;
  for (let i = 0; i < n; i++) {
    const val = sorted[i][1];
    if (val.length % 4 !== 0) {
      throw new Error(`Roughtime tag 0x${sorted[i][0].toString(16)} length ${val.length} not multiple of 4`);
    }
    if (i > 0) offsets.push(cursor);
    cursor += val.length;
  }

  const parts: Uint8Array[] = [u32le(n)];
  for (const off of offsets) parts.push(u32le(off));
  for (const [tag] of sorted) parts.push(u32le(tag));
  for (const [, val] of sorted) parts.push(val);
  return concatBytes(...parts);
}

/**
 * Parses an RFC 10049 §4 message strictly validating tag ordering, 4-byte offset
 * alignment, monotonicity, and bounds.
 */
export function decodeRoughtimeMessage(buf: Uint8Array): Map<number, Uint8Array> {
  if (buf.length < 4 || buf.length % 4 !== 0) {
    throw new Error(`Invalid Roughtime message length: ${buf.length}`);
  }
  const n = readU32le(buf, 0);
  if (n === 0) return new Map();

  const headerLen = 4 + 4 * (n - 1) + 4 * n;
  if (headerLen > buf.length) {
    throw new Error(`Roughtime header truncated (need ${headerLen}, have ${buf.length})`);
  }

  const offsets: number[] = [0];
  for (let i = 1; i < n; i++) {
    const off = readU32le(buf, 4 + 4 * (i - 1));
    if (off % 4 !== 0 || off < offsets[i - 1]) {
      throw new Error(`Invalid Roughtime offset at index ${i}: ${off}`);
    }
    offsets.push(off);
  }

  const tags: number[] = [];
  const tagsStart = 4 + 4 * (n - 1);
  for (let i = 0; i < n; i++) {
    const tag = readU32le(buf, tagsStart + 4 * i);
    if (i > 0 && tag <= tags[i - 1]) {
      throw new Error("Roughtime tags are not strictly ascending");
    }
    tags.push(tag);
  }

  const valuesLen = buf.length - headerLen;
  const result = new Map<number, Uint8Array>();
  for (let i = 0; i < n; i++) {
    const start = offsets[i];
    const end = i + 1 < n ? offsets[i + 1] : valuesLen;
    if (end > valuesLen || start > end) {
      throw new Error(`Roughtime tag value out of bounds at index ${i}`);
    }
    result.set(tags[i], buf.slice(headerLen + start, headerLen + end));
  }
  return result;
}

/** Wraps a Roughtime message in the RFC 10049 §5 packet header (`ROUGHTIM || u32_le(len)`). */
export function wrapRoughtimePacket(message: Uint8Array): Uint8Array {
  return concatBytes(ROUGHTIME_MAGIC_BYTES, u32le(message.length), message);
}

/** Unwraps an RFC 10049 §5 packet header and returns the inner Roughtime message bytes. */
export function unwrapRoughtimePacket(packet: Uint8Array): Uint8Array {
  if (packet.length < 12) {
    throw new Error(`Roughtime packet too short (${packet.length} bytes)`);
  }
  if (!constantTimeEqual(packet.subarray(0, 8), ROUGHTIME_MAGIC_BYTES)) {
    throw new Error("Invalid Roughtime packet magic header (expected ROUGHTIM)");
  }
  const msgLen = readU32le(packet, 8);
  if (packet.length < 12 + msgLen) {
    throw new Error(`Truncated Roughtime packet (declared ${msgLen}, have ${packet.length - 12})`);
  }
  return packet.slice(12, 12 + msgLen);
}

/**
 * Builds an RFC 10049 §5.1 version-1 request packet (`>= 1024 B` via `ZZZZ` padding).
 */
export function buildRoughtimeRequestPacket(params: {
  nonce32B: Uint8Array;
  serverPublicKey?: Uint8Array | null;
  minMessageBytes?: number;
}): Uint8Array {
  if (params.nonce32B.length !== 32) {
    throw new Error(`Roughtime NONC must be 32 bytes (got ${params.nonce32B.length})`);
  }
  const minBytes = Math.max(256, params.minMessageBytes ?? ROUGHTIME_MIN_REQUEST_LEN);
  const map = new Map<number, Uint8Array>();
  map.set(RT_TAG_VER, u32le(ROUGHTIME_VERSION_1));
  map.set(RT_TAG_NONC, params.nonce32B);
  map.set(RT_TAG_TYPE, u32le(0));
  if (params.serverPublicKey) {
    map.set(RT_TAG_SRV, computeRoughtimeSrvTag(params.serverPublicKey));
  }
  // Pre-compute unpadded size with ZZZZ tag included (8 bytes extra header per tag)
  map.set(RT_TAG_ZZZZ, new Uint8Array(0));
  const baseLen = encodeRoughtimeMessage(map).length;
  const padLen = baseLen < minBytes ? Math.ceil((minBytes - baseLen) / 4) * 4 : 0;
  if (padLen > 0) {
    map.set(RT_TAG_ZZZZ, new Uint8Array(padLen));
  } else {
    map.delete(RT_TAG_ZZZZ);
  }
  return wrapRoughtimePacket(encodeRoughtimeMessage(map));
}

export interface VerifiedRoughtimeReceipt {
  valid: true;
  version: number;
  midpointSec: number;
  radiusSec: number;
  mintSec: number;
  maxtSec: number;
  nonceHex: string;
  rootHex: string;
  srepSha256Hex: string;
  serverPublicKeyHex: string;
}

export type VerifyRoughtimeResult =
  | VerifiedRoughtimeReceipt
  | { valid: false; error: string };

/**
 * Verifies an RFC 10049 §5.4 response packet against the original request packet,
 * expected 32-byte `NONC`, and known 32-byte Ed25519 long-term server public key.
 */
export function verifyRoughtimeResponsePacket(params: {
  requestPacket: Uint8Array;
  responsePacket: Uint8Array;
  expectedNonce32B: Uint8Array;
  serverPublicKey32B: Uint8Array;
}): VerifyRoughtimeResult {
  try {
    if (params.expectedNonce32B.length !== 32) {
      return { valid: false, error: "expectedNonce32B must be 32 bytes" };
    }
    if (params.serverPublicKey32B.length !== 32) {
      return { valid: false, error: "serverPublicKey32B must be 32 bytes" };
    }

    const respMsgBytes = unwrapRoughtimePacket(params.responsePacket);
    const resp = decodeRoughtimeMessage(respMsgBytes);

    const typeBytes = resp.get(RT_TAG_TYPE);
    if (!typeBytes || typeBytes.length !== 4 || readU32le(typeBytes, 0) !== 1) {
      return { valid: false, error: "Missing or invalid RFC 10049 response TYPE != 1" };
    }

    const nonc = resp.get(RT_TAG_NONC);
    if (!nonc || !constantTimeEqual(nonc, params.expectedNonce32B)) {
      return { valid: false, error: "Roughtime response NONC mismatch" };
    }

    const sigBytes = resp.get(RT_TAG_SIG);
    const srepBytes = resp.get(RT_TAG_SREP);
    const certBytes = resp.get(RT_TAG_CERT);
    const pathBytes = resp.get(RT_TAG_PATH);
    const indxBytes = resp.get(RT_TAG_INDX);

    if (!sigBytes || sigBytes.length !== 64 || !srepBytes || !certBytes || !pathBytes || !indxBytes || indxBytes.length !== 4) {
      return { valid: false, error: "Missing mandatory RFC 10049 response tags (SIG/SREP/CERT/PATH/INDX)" };
    }
    if (pathBytes.length % 32 !== 0 || pathBytes.length / 32 > 32) {
      return { valid: false, error: "Invalid RFC 10049 Merkle PATH length" };
    }

    // 1. Parse and verify CERT -> DELE delegation signed by server's long-term Ed25519 key
    const cert = decodeRoughtimeMessage(certBytes);
    const certSig = cert.get(RT_TAG_SIG);
    const deleBytes = cert.get(RT_TAG_DELE);
    if (!certSig || certSig.length !== 64 || !deleBytes) {
      return { valid: false, error: "CERT missing SIG or DELE" };
    }
    const deleSignedMsg = concatBytes(DELE_CONTEXT_BYTES, deleBytes);
    if (!ed25519.verify(certSig, deleSignedMsg, params.serverPublicKey32B)) {
      return { valid: false, error: "Roughtime CERT/DELE Ed25519 signature invalid" };
    }

    const dele = decodeRoughtimeMessage(deleBytes);
    const onlinePubk = dele.get(RT_TAG_PUBK);
    const mintBytes = dele.get(RT_TAG_MINT);
    const maxtBytes = dele.get(RT_TAG_MAXT);
    if (!onlinePubk || onlinePubk.length !== 32 || !mintBytes || mintBytes.length !== 8 || !maxtBytes || maxtBytes.length !== 8) {
      return { valid: false, error: "DELE missing PUBK/MINT/MAXT" };
    }

    // 2. Verify SREP signature under online delegated key
    const srepSignedMsg = concatBytes(SREP_CONTEXT_BYTES, srepBytes);
    if (!ed25519.verify(sigBytes, srepSignedMsg, onlinePubk)) {
      return { valid: false, error: "Roughtime SREP Ed25519 signature invalid" };
    }

    // 3. Parse SREP fields and enforce MINT <= MIDP <= MAXT, RADI > 0, VER == 1
    const srep = decodeRoughtimeMessage(srepBytes);
    const verBytes = srep.get(RT_TAG_VER);
    const radiBytes = srep.get(RT_TAG_RADI);
    const midpBytes = srep.get(RT_TAG_MIDP);
    const rootBytes = srep.get(RT_TAG_ROOT);
    if (!verBytes || verBytes.length !== 4 || !radiBytes || radiBytes.length !== 4 || !midpBytes || midpBytes.length !== 8 || !rootBytes || rootBytes.length !== 32) {
      return { valid: false, error: "SREP missing VER/RADI/MIDP/ROOT" };
    }

    const version = readU32le(verBytes, 0);
    if (version !== ROUGHTIME_VERSION_1) {
      return { valid: false, error: `Unsupported Roughtime SREP VER=${version}` };
    }
    const radiusSec = readU32le(radiBytes, 0);
    if (radiusSec === 0) {
      return { valid: false, error: "Roughtime RADI MUST NOT be 0 (RFC 10049 §5.2.5)" };
    }
    const midpBig = readU64le(midpBytes, 0);
    const mintBig = readU64le(mintBytes, 0);
    const maxtBig = readU64le(maxtBytes, 0);
    if (midpBig < mintBig || midpBig > maxtBig) {
      return { valid: false, error: "Roughtime MIDP outside delegated [MINT, MAXT] bounds" };
    }

    // 4. Verify RFC 10049 §5.3.1 Merkle tree path from H(0x00 || request_packet) -> ROOT
    let h = roughtimeHash(concatBytes(new Uint8Array([0x00]), params.requestPacket));
    let idx = readU32le(indxBytes, 0);
    const steps = pathBytes.length / 32;
    for (let i = 0; i < steps; i++) {
      const sibling = pathBytes.subarray(i * 32, (i + 1) * 32);
      if ((idx & 1) === 0) {
        h = roughtimeHash(concatBytes(new Uint8Array([0x01]), h, sibling));
      } else {
        h = roughtimeHash(concatBytes(new Uint8Array([0x01]), sibling, h));
      }
      idx >>>= 1;
    }
    if (idx !== 0 || !constantTimeEqual(h, rootBytes)) {
      return { valid: false, error: "Roughtime Merkle PATH failed to reproduce SREP ROOT" };
    }

    return {
      valid: true,
      version,
      midpointSec: Number(midpBig),
      radiusSec,
      mintSec: Number(mintBig),
      maxtSec: Number(maxtBig),
      nonceHex: bytesToHex(nonc),
      rootHex: bytesToHex(rootBytes),
      srepSha256Hex: bytesToHex(sha256(srepBytes)),
      serverPublicKeyHex: bytesToHex(params.serverPublicKey32B),
    };
  } catch (err) {
    return {
      valid: false,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Helper for creating synthetic RFC 10049 signed responses in deterministic unit
 * tests (and golden test vector generation). Never used in production paths.
 */
export function buildSyntheticRoughtimeResponsePacket(params: {
  requestPacket: Uint8Array;
  nonce32B: Uint8Array;
  rootPrivateKey32B: Uint8Array;
  onlinePrivateKey32B: Uint8Array;
  midpointSec: number;
  radiusSec?: number;
  mintSec?: number;
  maxtSec?: number;
}): { responsePacket: Uint8Array; serverPublicKey32B: Uint8Array } {
  const serverPublicKey32B = ed25519.getPublicKey(params.rootPrivateKey32B);
  const onlinePublicKey32B = ed25519.getPublicKey(params.onlinePrivateKey32B);
  const radiusSec = params.radiusSec ?? 3;
  const mintSec = params.mintSec ?? Math.max(0, params.midpointSec - 86400);
  const maxtSec = params.maxtSec ?? params.midpointSec + 86400;

  const deleMap = new Map<number, Uint8Array>([
    [RT_TAG_PUBK, onlinePublicKey32B],
    [RT_TAG_MINT, u64le(mintSec)],
    [RT_TAG_MAXT, u64le(maxtSec)],
  ]);
  const deleBytes = encodeRoughtimeMessage(deleMap);
  const certSig = ed25519.sign(concatBytes(DELE_CONTEXT_BYTES, deleBytes), params.rootPrivateKey32B);
  const certBytes = encodeRoughtimeMessage(
    new Map<number, Uint8Array>([
      [RT_TAG_SIG, certSig],
      [RT_TAG_DELE, deleBytes],
    ])
  );

  const rootHash = roughtimeHash(concatBytes(new Uint8Array([0x00]), params.requestPacket));
  const srepBytes = encodeRoughtimeMessage(
    new Map<number, Uint8Array>([
      [RT_TAG_VER, u32le(ROUGHTIME_VERSION_1)],
      [RT_TAG_RADI, u32le(radiusSec)],
      [RT_TAG_MIDP, u64le(params.midpointSec)],
      [RT_TAG_VERS, u32le(ROUGHTIME_VERSION_1)],
      [RT_TAG_ROOT, rootHash],
    ])
  );
  const srepSig = ed25519.sign(concatBytes(SREP_CONTEXT_BYTES, srepBytes), params.onlinePrivateKey32B);

  const respBytes = encodeRoughtimeMessage(
    new Map<number, Uint8Array>([
      [RT_TAG_SIG, srepSig],
      [RT_TAG_NONC, params.nonce32B],
      [RT_TAG_TYPE, u32le(1)],
      [RT_TAG_PATH, new Uint8Array(0)],
      [RT_TAG_SREP, srepBytes],
      [RT_TAG_CERT, certBytes],
      [RT_TAG_INDX, u32le(0)],
    ])
  );
  return {
    responsePacket: wrapRoughtimePacket(respBytes),
    serverPublicKey32B,
  };
}

/** Reads the uint32 little-endian payload length from an RFC 10049 packet header. */
export function readRoughtimePacketDeclaredLength(header12B: Uint8Array): number | null {
  if (header12B.length < 12) return null;
  if (!constantTimeEqual(header12B.subarray(0, 8), ROUGHTIME_MAGIC_BYTES)) return null;
  return 12 + readU32le(header12B, 8);
}
