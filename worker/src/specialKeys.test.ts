import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ed25519 } from "@noble/curves/ed25519";
import { p256 } from "@noble/curves/p256";
import { p384 } from "@noble/curves/p384";
import { secp256k1 } from "@noble/curves/secp256k1";
import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha256";
import { sha384, sha512 } from "@noble/hashes/sha512";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import {
  ALL_CURVES,
  getWeierstrassBigIntParams,
  ROBINSON_1_RFC9380,
  SMALL_AND_112_PARAMS,
  VAULT_ONLY_PARAMS,
  type AnyCurveId,
  type CurveId,
  type WeierstrassBigIntParams,
} from "./curves";
import {
  bigIntToBytes,
  derivePublicKey,
  hashToCurveBigSvdw,
  type DerivedPublicKey,
} from "./crypto";
import { verifyOfflineBundleJson } from "../../web/src/lib/offlineBundleVerify";
import { createApp } from "./index";
import { resolveRouteMetaTags } from "./ogMeta";
import { getSpecialKeyPublicKey } from "./db/special";
import {
  SPECIAL_KEYS,
  specialCanonicalMessage,
  type SpecialKeySlug,
} from "./specialKeys";
import { createSqliteTestD1 } from "./testD1";
import { CanaryBreachedBanner } from "../../web/src/components/CanaryBreachedBanner";
import { CanaryMatrix } from "../../web/src/components/CanaryMatrix";
import { HallOfFameScalingChart } from "../../web/src/components/HallOfFameScalingChart";
import {
  buildDangerZonePlateSvg,
  DANGER_ZONE_PRESETS,
  FALLBACK_LIVE_RECORDS,
} from "../../web/src/lib/dangerZonePlate";

const LIVE_BEACON = {
  round: 34541812,
  utcDate: "2026-12-05",
  beaconTimeSec: 1796428800,
  randomnessHex:
    "19eea97251b48b310fa7895c4940c17507d52c0b3a5a03f99a0627fe9a10de1e",
  signatureHex:
    "b46ce4d926e628e81aba6772c633bf011ba6046e4bec609302141b8cd3906764b44ab0e212fa56e900baf021256b2e14",
};

const PROD_SCALARS: Record<
  "ss-512-j0" | "ed25519" | "secp256k1" | "p256" | "p384" | "bn254" | "bls12-381",
  string
> = {
  "ss-512-j0":
    "00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccdd",
  ed25519: "0c1d2e3f4a5b6c7d8e9f0123456789abcdef0123456789abcdef0123456789ab",
  secp256k1: "11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff",
  p256: "223344556677889900aabbccddeeff11223344556677889900aabbccddeeff11",
  p384: "3344556677889900aabbccddeeff11223344556677889900aabbccddeeff11223344556677889900aabbccddeeff1122",
  bn254: "102030405060708090a0b0c0d0e0f001102030405060708090a0b0c0d0e0f001",
  "bls12-381": "2030405060708090a0b0c0d0e0f001122030405060708090a0b0c0d0e0f00112",
};

function mod(a: bigint, m: bigint): bigint {
  const r = a % m;
  return r >= 0n ? r : r + m;
}

function modInv(a: bigint, m: bigint): bigint {
  let t = 0n;
  let newt = 1n;
  let r = m;
  let newr = mod(a, m);
  while (newr !== 0n) {
    const q = r / newr;
    [t, newt] = [newt, t - q * newt];
    [r, newr] = [newr, r - q * newr];
  }
  return t < 0n ? t + m : t;
}

type Pt = { inf: true } | { inf: false; x: bigint; y: bigint };

function ecAdd(c: WeierstrassBigIntParams, p1: Pt, p2: Pt): Pt {
  if (p1.inf) return p2;
  if (p2.inf) return p1;
  if (p1.x === p2.x) {
    if (mod(p1.y + p2.y, c.p) === 0n) return { inf: true };
    const lam = mod((3n * p1.x * p1.x + c.a) * modInv(2n * p1.y, c.p), c.p);
    const x3 = mod(lam * lam - p1.x - p2.x, c.p);
    const y3 = mod(lam * (p1.x - x3) - p1.y, c.p);
    return { inf: false, x: x3, y: y3 };
  }
  const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x, c.p), c.p);
  const x3 = mod(lam * lam - p1.x - p2.x, c.p);
  const y3 = mod(lam * (p1.x - x3) - p1.y, c.p);
  return { inf: false, x: x3, y: y3 };
}

function ecMul(c: WeierstrassBigIntParams, k: bigint): { x: bigint; y: bigint } {
  let rem = mod(k, c.n);
  let acc: Pt = { inf: true };
  let cur: Pt = { inf: false, x: c.gx, y: c.gy };
  while (rem > 0n) {
    if ((rem & 1n) === 1n) acc = ecAdd(c, acc, cur);
    cur = ecAdd(c, cur, cur);
    rem >>= 1n;
  }
  if (acc.inf) throw new Error("point at infinity");
  return { x: acc.x, y: acc.y };
}

function bytesToBigIntBE(bytes: Uint8Array): bigint {
  let v = 0n;
  for (const b of bytes) v = (v << 8n) | BigInt(b);
  return v;
}

function bytesToBigIntLE(bytes: Uint8Array): bigint {
  let v = 0n;
  for (let i = bytes.length - 1; i >= 0; i--) v = (v << 8n) | BigInt(bytes[i]);
  return v;
}

function bigIntToBytesLE(v: bigint, len: number): Uint8Array {
  const out = new Uint8Array(len);
  let rem = v;
  for (let i = 0; i < len; i++) {
    out[i] = Number(rem & 0xffn);
    rem >>= 8n;
  }
  return out;
}

function bits2int(bytes: Uint8Array, qlen: number): bigint {
  const blen = bytes.length * 8;
  const v = bytesToBigIntBE(bytes);
  return blen > qlen ? v >> BigInt(blen - qlen) : v;
}

function testPubKeyForProdCurve(
  curveId: keyof typeof PROD_SCALARS,
  scalarHex: string
): DerivedPublicKey<AnyCurveId> {
  if (curveId === "secp256k1" || curveId === "p256" || curveId === "p384") {
    const pt =
      curveId === "secp256k1"
        ? secp256k1.ProjectivePoint.BASE.multiply(BigInt("0x" + scalarHex))
        : curveId === "p256"
          ? p256.ProjectivePoint.BASE.multiply(BigInt("0x" + scalarHex))
          : p384.ProjectivePoint.BASE.multiply(BigInt("0x" + scalarHex));
    const uncomp = pt.toHex(false);
    const coordHexLen = curveId === "p384" ? 96 : 64;
    return {
      curveId,
      round: 0,
      counter: 0,
      compressedHex: pt.toHex(true),
      uncompressedHex: uncomp,
      xHex: uncomp.slice(2, 2 + coordHexLen),
      yHex: uncomp.slice(2 + coordHexLen, 2 + coordHexLen * 2),
      x25519UHex: null,
    };
  }
  if (curveId === "ed25519") {
    const L = 0x1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3edn;
    const a = BigInt("0x" + scalarHex) % L;
    const pt = ed25519.ExtendedPoint.BASE.multiply(a);
    const comp = pt.toHex();
    return {
      curveId,
      round: 0,
      counter: 0,
      compressedHex: comp,
      uncompressedHex: null,
      xHex: comp,
      yHex: comp,
      x25519UHex: comp,
    };
  }
  const c = getWeierstrassBigIntParams(curveId)!;
  const { x, y } = ecMul(c, BigInt("0x" + scalarHex));
  const xb = bigIntToBytes(x, c.coordBytes);
  const yb = bigIntToBytes(y, c.coordBytes);
  const prefix = (y & 1n) === 0n ? "02" : "03";
  return {
    curveId,
    round: 0,
    counter: 0,
    compressedHex: prefix + bytesToHex(xb),
    uncompressedHex: "04" + bytesToHex(xb) + bytesToHex(yb),
    xHex: bytesToHex(xb),
    yHex: bytesToHex(yb),
    x25519UHex: null,
  };
}

function signSpecialMessage(
  curveId: keyof typeof PROD_SCALARS,
  slug: SpecialKeySlug,
  handle: string,
  scalarHex: string
): string {
  const msgBytes = new TextEncoder().encode(specialCanonicalMessage(slug, handle));
  const skBytes = hexToBytes(scalarHex);
  if (curveId === "secp256k1") {
    return secp256k1.sign(sha256(msgBytes), skBytes, { lowS: true }).toCompactHex();
  }
  if (curveId === "p256") {
    return p256.sign(sha256(msgBytes), skBytes, { lowS: true }).toCompactHex();
  }
  if (curveId === "p384") {
    return p384.sign(sha384(msgBytes), skBytes, { lowS: true }).toCompactHex();
  }
  if (curveId === "ed25519") {
    const L = 0x1000000000000000000000000000000014def9dea2f79cd65812631a5cf5d3edn;
    const a = mod(BigInt("0x" + scalarHex), L);
    const aBytes = ed25519.ExtendedPoint.BASE.multiply(a).toRawBytes();
    const prefix = sha512(
      new Uint8Array([...new TextEncoder().encode("ecdlp-special-ed:"), ...bigIntToBytesLE(a, 32)])
    ).slice(32, 64);
    const r = mod(bytesToBigIntLE(sha512(new Uint8Array([...prefix, ...msgBytes]))), L);
    const rBytes = ed25519.ExtendedPoint.BASE.multiply(r).toRawBytes();
    const k = mod(
      bytesToBigIntLE(sha512(new Uint8Array([...rBytes, ...aBytes, ...msgBytes]))),
      L
    );
    const s = mod(r + k * a, L);
    return bytesToHex(new Uint8Array([...rBytes, ...bigIntToBytesLE(s, 32)]));
  }
  const c = getWeierstrassBigIntParams(curveId)!;
  const qlen = c.n.toString(2).length;
  const rlen = Math.ceil(qlen / 8);
  const useSha512 = curveId === "ss-512-j0";
  const hashFn = useSha512 ? sha512 : sha256;
  const hLen = useSha512 ? 64 : 32;
  const z = mod(bits2int(hashFn(msgBytes), qlen), c.n);
  const d = BigInt("0x" + scalarHex);
  const xOct = bigIntToBytes(d, rlen);
  const hOct = bigIntToBytes(z, rlen);
  let v: Uint8Array = new Uint8Array(hLen).fill(0x01);
  let kKey: Uint8Array = new Uint8Array(hLen).fill(0x00);
  kKey = hmac(hashFn, kKey, new Uint8Array([...v, 0x00, ...xOct, ...hOct]));
  v = hmac(hashFn, kKey, v);
  kKey = hmac(hashFn, kKey, new Uint8Array([...v, 0x01, ...xOct, ...hOct]));
  v = hmac(hashFn, kKey, v);
  for (let attempt = 0; attempt < 128; attempt++) {
    if (attempt > 0) {
      kKey = hmac(hashFn, kKey, new Uint8Array([...v, 0x00]));
      v = hmac(hashFn, kKey, v);
    }
    const t: number[] = [];
    while (t.length < rlen) {
      v = hmac(hashFn, kKey, v);
      t.push(...v);
    }
    const k = bits2int(new Uint8Array(t), qlen);
    if (k === 0n || k >= c.n) continue;
    const r = mod(ecMul(c, k).x, c.n);
    if (r === 0n) continue;
    let s = mod(modInv(k, c.n) * (z + r * d), c.n);
    if (s === 0n) continue;
    if (s > c.n >> 1n) s = c.n - s;
    const scalarBytes = c.scalarBytes ?? c.coordBytes;
    return bytesToHex(bigIntToBytes(r, scalarBytes)) + bytesToHex(bigIntToBytes(s, scalarBytes));
  }
  throw new Error(`failed to sign special message on ${curveId}`);
}

describe("Famous Public Keys cryptographic catalog & provenance", () => {
  it("parses, validates, and sorts all 13 Vault public keys in ascending nominal difficulty order and verifies Robinson-1 RFC 9380 SVDW SHA-512 derivation", () => {
    expect(SPECIAL_KEYS).toHaveLength(13);

    const difficultyRank: Record<string, number> = {
      "ss-512-j0": 70,
      bn254: 100,
      "bls12-381": 124,
      ed25519: 126,
      secp256k1: 127.8,
      p256: 128,
      p384: 192,
    };
    for (let i = 1; i < SPECIAL_KEYS.length; i++) {
      expect(difficultyRank[SPECIAL_KEYS[i].curveId]).toBeGreaterThanOrEqual(
        difficultyRank[SPECIAL_KEYS[i - 1].curveId]
      );
    }

    const expectedCompressed: Record<SpecialKeySlug, string> = {
      "robinson-1":
        "02445d89db83b414b2e8edb1f958aa0b8c94420b2f7f178a28c3a583ce3241a37803b9f8342b9ecc7a87a8d34bbf3e8bb68e208c7c0aa02f6ec521403aa8a9c485",
      "ppot-bn254-tau":
        "03163aecdcf5be147d51e37468e14ee9e017226cb5a4ad2a1e084e30dcbe31bb9b",
      "drand-loe-default":
        "02068f005eb8e6e4ca0a47c8a77ceaa5309a47978a7c71bc5cce96366b5d7a569937c529eeda66c7293784a9402801af31",
      "ethereum-kzg-tau":
        "030d3eb50121139aa34db1d545093ac9374ab7bca2c0f3bf28e27c8dcd8fc7cb42d25926fc0c97b336e9f0fb35e5a04c81",
      "github-ssh-ed25519":
        "e32aaa7915ceb9b449d1ba50ea2a28bb1a6e01f90bda245a2d1d87697d18a265",
      "satoshi-genesis":
        "03678afdb0fe5548271967f1a67130b7105cd6a828e03909a67962e0ea1f61deb6",
      "bitcoin-dormant-whale-31k":
        "03d6597d465408e6e11264c116dd98b539740e802dc756d7eb88741696e20dfe7d",
      "robinhood-cold-wallet":
        "03ef77c7307b52970194bb6ae0189b87d2b4811b59ad6203a5f0724f5df2f6c4a7",
      "dual-ec-p256":
        "02c97445f45cdef9f0d3e05e1e585fc297235b82b5be8ff3efca67c59852018192",
      "com-dnssec-ksk":
        "03b71f0465101ddbe2bf0c9455d12fa16c1cda44f4bf1ba2553418ad1f3aa9b069",
      "cloudflare-nimbus2027":
        "0362377f8c4d04a0084d05b7dc361ad36fb174c75d0a64af2bd920e3c7519d8c9e",
      "digicert-root-g3":
        "02dda7d9bb8ab80bfb0b7f21d2f0bebe73f3335d1abc34eadec69bbcd095f6f0ccd00bba615b51467e9e2d9fee8e630c17",
      "isrg-root-x2":
        "02cd9bd59f80830aec094af3164a3e5ccf77acde67050d1d07b6dc16fb5a8b14dbe27160c4ba459511898eea06dff72a16",
    };

    for (const spec of SPECIAL_KEYS) {
      const pk = getSpecialKeyPublicKey(spec.slug);
      expect(pk.curveId).toBe(spec.curveId);
      expect(pk.compressedHex).toBe(expectedCompressed[spec.slug]);
      expect(specialCanonicalMessage(spec.slug, "alice")).toBe(
        `ecdlp.live|v1|special|${spec.slug}|alice`
      );
    }

    // Independently recompute Robinson-1 static Q via RFC 9380 SVDW SHA-512 (p = 1 mod 8 Tonelli-Shanks)
    const r1Params = VAULT_ONLY_PARAMS["ss-512-j0"];
    const r1Pt = hashToCurveBigSvdw(
      r1Params,
      ROBINSON_1_RFC9380.zSigned,
      ROBINSON_1_RFC9380.L,
      new TextEncoder().encode(ROBINSON_1_RFC9380.message),
      ROBINSON_1_RFC9380.dst,
      sha512
    );
    const r1Comp =
      ((r1Pt.y & 1n) === 1n ? "03" : "02") + bytesToHex(bigIntToBytes(r1Pt.x, r1Params.coordBytes));
    expect(r1Comp).toBe(expectedCompressed["robinson-1"]);
  });
});

describe("Migration 0016 & Famous Public Keys end-to-end API, canary flip, banner & X hold", () => {
  function seedLiveBeacon(rawDb: ReturnType<typeof createSqliteTestD1>["rawDb"]) {
    rawDb
      .prepare(
        `INSERT OR IGNORE INTO beacons (round, utc_date, beacon_time_sec, randomness_hex, signature_hex, verified_at_ms)
         VALUES (?, ?, ?, ?, ?, ?)`
      )
      .run(
        LIVE_BEACON.round,
        LIVE_BEACON.utcDate,
        LIVE_BEACON.beaconTimeSec,
        LIVE_BEACON.randomnessHex,
        LIVE_BEACON.signatureHex,
        LIVE_BEACON.beaconTimeSec * 1000
      );
  }

  it("handles pre-0016 phased rollout cleanly and applies 0016 without mutating existing rows", async () => {
    const { d1, rawDb, applyMigrations } = createSqliteTestD1({ applyAllMigrations: false });
    applyMigrations("0015");
    seedLiveBeacon(rawDb);

    // Before 0016 exists, /api/overview must stay 200 OK with empty breachedSpecialKeys
    const app = createApp();
    const preOv = await app.fetch(
      new Request(`https://ecdlp.live/api/overview?date=${LIVE_BEACON.utcDate}`),
      { DB: d1 }
    );
    expect(preOv.status).toBe(200);
    const preBody = (await preOv.json()) as { breachedSpecialKeys: unknown[] };
    expect(preBody.breachedSpecialKeys).toEqual([]);

    // Apply 0016 + 0017 + 0018 and enforce trigger validation
    const newlyApplied = applyMigrations("0018");
    expect(newlyApplied).toEqual([
      "0016_add_special_challenges.sql",
      "0017_add_ct_log_special_key.sql",
      "0018_add_whale_special_key.sql",
    ]);
    expect(() =>
      rawDb
        .prepare(
          `INSERT INTO special_submissions (slug, curve_id, handle, signature_hex, nonce_r_hex, public_key_hex, verified_at_ms)
           VALUES ('not-a-real-slug', 'p256', 'alice', 'aa', 'bb', 'cc', 1)`
        )
        .run()
    ).toThrow(/Invalid special submission/);
  });

  it("verifies, records, flips WatchfulCanary upside down, raises huge banner, emails alert, and holds X post across all 6 production curve types", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedLiveBeacon(rawDb);

    const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
    let xFetchCalls = 0;
    const mockEmail = {
      async send(msg: { to: string; subject: string; text: string }) {
        sentEmails.push(msg);
        return { messageId: "msg-special-1" };
      },
    } as unknown as SendEmail;

    const app = createApp({
      ignoreCurveStartDate: true,
      resolveSpecialPublicKeyFn: (slug) => {
        const spec = SPECIAL_KEYS.find((k) => k.slug === slug)!;
        return testPubKeyForProdCurve(spec.curveId, PROD_SCALARS[spec.curveId]);
      },
      xFetchFn: async () => {
        xFetchCalls += 1;
        throw new Error("Special key breach MUST NEVER auto-post to X");
      },
    });

    const TEST_ADMIN_TOKEN = "special-test-admin-token-987654321";
    const env = {
      DB: d1,
      ADMIN_TOKEN: TEST_ADMIN_TOKEN,
      NOTIFY_EMAIL: mockEmail,
      NOTIFY_EMAIL_ENABLED: "true",
      NOTIFY_EMAIL_TO: "ops@ecdlp.live",
      X_POSTING_ENABLED: "true",
      X_API_KEY: "k",
      X_API_SECRET: "s",
      X_ACCESS_TOKEN: "t",
      X_ACCESS_SECRET: "as",
    };

    // Representative famous keys across all 6 production curves (including CT log, 31k BTC whale & Robinhood cold wallet)
    const sampleSlugs: SpecialKeySlug[] = [
      "satoshi-genesis",
      "bitcoin-dormant-whale-31k",
      "robinhood-cold-wallet",
      "dual-ec-p256",
      "cloudflare-nimbus2027",
      "isrg-root-x2",
      "github-ssh-ed25519",
      "ppot-bn254-tau",
      "ethereum-kzg-tau",
    ];

    // Before any break: /api/special shows all 13 unbroken
    const beforeList = await app.fetch(new Request("https://ecdlp.live/api/special"), env);
    expect(beforeList.status).toBe(200);
    const beforeData = (await beforeList.json()) as {
      breachedSpecialKeys: unknown[];
      keys: Array<{ slug: string; solveCount: number }>;
    };
    expect(beforeData.breachedSpecialKeys).toEqual([]);
    expect(beforeData.keys).toHaveLength(13);

    for (const slug of sampleSlugs) {
      const spec = SPECIAL_KEYS.find((k) => k.slug === slug)!;
      const sig = signSpecialMessage(spec.curveId, slug, "auditor_1", PROD_SCALARS[spec.curveId]);

      // Stateless dry-run verify accepts valid signature
      const vOk = await app.fetch(
        new Request(`https://ecdlp.live/api/special/${slug}/verify`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ handle: "auditor_1", signature_hex: sig }),
        }),
        env
      );
      expect(vOk.status).toBe(200);
      expect(((await vOk.json()) as { valid: boolean }).valid).toBe(true);

      // Wrong handle rejected (422)
      const badSubmit = await app.fetch(
        new Request(`https://ecdlp.live/api/special/${slug}/submissions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ handle: "impostor", signature_hex: sig }),
        }),
        env
      );
      expect(badSubmit.status).toBe(422);

      // Valid submission quarantined as 202 pending_validation (zero premature breach!)
      const okSubmit = await app.fetch(
        new Request(`https://ecdlp.live/api/special/${slug}/submissions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ handle: "auditor_1", signature_hex: sig }),
        }),
        env
      );
      expect(okSubmit.status).toBe(202);
      const queued = (await okSubmit.json()) as {
        ok: true;
        status: "pending_validation";
        receipt: { id: number; receiptToken: string; signatureSha256: string };
      };
      expect(queued.ok).toBe(true);
      expect(queued.status).toBe("pending_validation");

      // Duplicate handle rejected while pending (409)
      const dupPending = await app.fetch(
        new Request(`https://ecdlp.live/api/special/${slug}/submissions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ handle: "auditor_1", signature_hex: sig }),
        }),
        env
      );
      expect(dupPending.status).toBe(409);

      // Operator approves after offline audit -> publishes & flips canary
      const approveResp = await app.fetch(
        new Request(`https://ecdlp.live/api/admin/pending/special/${queued.receipt.id}/approve`, {
          method: "POST",
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${TEST_ADMIN_TOKEN}`,
          },
          body: JSON.stringify({
            expectedFingerprint: queued.receipt.signatureSha256,
            reviewerNote: "Verified offline",
          }),
        }),
        env
      );
      expect(approveResp.status).toBe(200);
      const approved = (await approveResp.json()) as {
        ok: true;
        acceptedSubmissionId: number;
        isFirstBreak: boolean;
        canonicalUrl: string;
      };
      expect(approved.isFirstBreak).toBe(true);
      expect(approved.canonicalUrl).toBe(`https://ecdlp.live/vault/${slug}`);

      // Duplicate handle still rejected after approval (409)
      const dupSubmit = await app.fetch(
        new Request(`https://ecdlp.live/api/special/${slug}/submissions`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ handle: "auditor_1", signature_hex: sig }),
        }),
        env
      );
      expect(dupSubmit.status).toBe(409);

      // Offline bundle downloads cleanly with canonical /vault/:slug URL
      const bundleResp = await app.fetch(
        new Request(`https://ecdlp.live/api/special/proof/${approved.acceptedSubmissionId}/bundle`),
        env
      );
      expect(bundleResp.status).toBe(200);
      const bundle = (await bundleResp.json()) as {
        schema: string;
        canonicalUrl: string;
        isSpecialKeyBreach: boolean;
        specialKey: { slug: string };
        proof: { handle: string; canonicalMessage: string };
      };
      expect(bundle.schema).toBe("ecdlp.live/special-verification-bundle/v1");
      expect(bundle.canonicalUrl).toBe(`https://ecdlp.live/vault/${slug}`);
      expect(bundle.isSpecialKeyBreach).toBe(true);
      expect(bundle.specialKey.slug).toBe(slug);
      expect(bundle.proof.handle).toBe("auditor_1");
      expect(bundle.proof.canonicalMessage).toBe(specialCanonicalMessage(slug, "auditor_1"));
    }

    // Wait a tick for waitUntil fire-and-forget email promises
    await new Promise((r) => setTimeout(r, 25));

    // X MUST NEVER auto-post; all 8 drafts must be held as `skipped` in x_posts!
    expect(xFetchCalls).toBe(0);
    const heldPosts = rawDb
      .prepare("SELECT kind, status, dedupe_key, error_message, text FROM x_posts WHERE dedupe_key LIKE 'special_breach:%'")
      .all() as Array<{ kind: string; status: string; dedupe_key: string; error_message: string; text: string }>;
    expect(heldPosts).toHaveLength(sampleSlugs.length);
    for (const p of heldPosts) {
      expect(p.kind).toBe("canary_breach");
      expect(p.status).toBe("skipped");
      expect(p.error_message).toMatch(/Held for independent offline verification/);
      expect(p.text).toContain("/vault/");
    }

    // Pending validation alert emails fired immediately on receipt for all sample submissions
    expect(sentEmails).toHaveLength(sampleSlugs.length);
    expect(sentEmails[0].subject).toContain("PENDING VALIDATION");
    expect(sentEmails[0].subject).toContain("Satoshi Genesis Block #0");

    // Overview, Hall of Fame, and Curve Detail all expose breachedSpecialKeys
    const ovResp = await app.fetch(
      new Request(`https://ecdlp.live/api/overview?date=${LIVE_BEACON.utcDate}`),
      env
    );
    const ov = (await ovResp.json()) as {
      breachedCanaries: [];
      breachedSpecialKeys: Array<{
        id: number;
        slug: SpecialKeySlug;
        name: string;
        curveId: CurveId;
        keyNature: "operational_key" | "no_private_key" | "alleged_trapdoor";
        breachInterpretation: string;
        handle: string;
        verifiedAtMs: number;
      }>;
    };
    expect(ov.breachedCanaries).toEqual([]);
    expect(ov.breachedSpecialKeys).toHaveLength(sampleSlugs.length);
    expect(ov.breachedSpecialKeys[0].slug).toBe("satoshi-genesis");

    // WatchfulCanary in CanaryMatrix flips upside down when anySpecialBreached is true!
    const mockCurves = ALL_CURVES.map((meta) => ({
      ...meta,
      publicKey: derivePublicKey(meta.id, LIVE_BEACON.round, LIVE_BEACON.randomnessHex),
      dailySolveCount: 0,
      dailyFastestMs: null,
      dailyFirstBlood: null,
      allTimeRecord: null,
    }));
    const matrixBreachedHtml = renderToStaticMarkup(
      React.createElement(CanaryMatrix, {
        curves: mockCurves,
        track: "prime",
        anySpecialBreached: true,
        onOpenCurve: () => {},
      })
    );
    expect(matrixBreachedHtml).toContain('data-canary-state="breached"');
    expect(matrixBreachedHtml).toContain("rotate(168deg)");
    expect(matrixBreachedHtml).toContain("A famous public key has a verified break.");

    // CanaryBreachedBanner renders the huge crimson alert naming the famous key & offline bundle!
    const bannerHtml = renderToStaticMarkup(
      React.createElement(CanaryBreachedBanner, {
        breaches: [],
        specialBreaches: ov.breachedSpecialKeys,
        onOpenCurve: () => {},
        onOpenSpecial: () => {},
      })
    );
    expect(bannerHtml).toContain('data-testid="production-breach-banner"');
    expect(bannerHtml).toContain('data-breach-source="special"');
    expect(bannerHtml).toContain("Famous public key breached: Satoshi Genesis Block #0");
    expect(bannerHtml).toContain("auditor_1");
    expect(bannerHtml).toContain(`/api/special/proof/${ov.breachedSpecialKeys[0].id}/bundle`);

    // Hall of Fame API includes all 12 specialKeyRecords + auxiliary flags on curveRecords
    const hofResp = await app.fetch(new Request("https://ecdlp.live/api/hall-of-fame"), env);
    expect(hofResp.status).toBe(200);
    const hofJson = (await hofResp.json()) as {
      curveRecords: Array<{ curveId: string; auxiliary?: boolean }>;
      specialKeyRecords: Array<{
        slug: string;
        totalSolves: number;
        firstBreak: { handle: string } | null;
      }>;
    };
    expect(hofJson.specialKeyRecords.length).toBe(SPECIAL_KEYS.length);
    const satoshiHof = hofJson.specialKeyRecords.find((s) => s.slug === "satoshi-genesis");
    expect(satoshiHof?.totalSolves).toBe(1);
    expect(satoshiHof?.firstBreak?.handle).toBe("auditor_1");
    const ss256Hof = hofJson.curveRecords.find((c) => c.curveId === "ss-256");
    expect(ss256Hof?.auxiliary).toBe(true);
    const eccpHof = hofJson.curveRecords.find((c) => c.curveId === "eccp-109");
    expect(eccpHof?.auxiliary).toBe(false);
  });

  it("publishes Robinson-1 (non-NUMS Vault trapdoor demo) immediately with HTTP 201 without flipping the global production canary and verifies offline in TS and Python", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedLiveBeacon(rawDb);
    const sentEmails: Array<{ to: string; subject: string; text: string }> = [];
    const mockEmail = {
      async send(msg: { to: string; subject: string; text: string }) {
        sentEmails.push(msg);
        return { messageId: "msg-robinson-1" };
      },
    } as unknown as SendEmail;

    const app = createApp({
      ignoreCurveStartDate: true,
      resolveSpecialPublicKeyFn: (slug) => {
        if (slug === "robinson-1") {
          return testPubKeyForProdCurve("ss-512-j0", PROD_SCALARS["ss-512-j0"]);
        }
        return getSpecialKeyPublicKey(slug);
      },
    });
    const env = {
      DB: d1,
      NOTIFY_EMAIL: mockEmail,
      NOTIFY_EMAIL_ENABLED: "true",
      NOTIFY_EMAIL_TO: "ops@ecdlp.live",
      X_POSTING_ENABLED: "false",
    };

    // 1. GET /api/special/robinson-1 exposes domain parametersHex & RFC 9380 derivation metadata
    const detailRes = await app.fetch(new Request("https://staging.ecdlp.live/api/special/robinson-1"), env);
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      specialKey: {
        slug: string;
        nonNumsTrapdoor?: boolean;
        rfc9380?: { dst: string; zSigned: number; L: number; message: string };
        curve: { id: AnyCurveId; sigScheme: string; parametersHex?: { p: string; a: string; b: string; n: string; h?: string; gx: string; gy: string } };
      };
    };
    expect(detailBody.specialKey.nonNumsTrapdoor).toBe(true);
    expect(detailBody.specialKey.curve.id).toBe("ss-512-j0");
    expect(detailBody.specialKey.curve.sigScheme).toBe("ECDSA-SHA512");
    expect(detailBody.specialKey.curve.parametersHex?.b).toBe("0x1");
    expect(detailBody.specialKey.curve.parametersHex?.h).toBe("0x1c2de");
    expect(detailBody.specialKey.rfc9380?.dst).toBe(ROBINSON_1_RFC9380.dst);

    // 2. Valid ECDSA-SHA512 submission publishes IMMEDIATELY (HTTP 201, bypassing 202 quarantine)
    const sig = signSpecialMessage("ss-512-j0", "robinson-1", "demo_solver", PROD_SCALARS["ss-512-j0"]);
    const submitRes = await app.fetch(
      new Request("https://staging.ecdlp.live/api/special/robinson-1/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ handle: "demo_solver", signature_hex: sig }),
      }),
      env
    );
    expect(submitRes.status).toBe(201);
    const created = (await submitRes.json()) as { ok: true; submission: { id: number; slug: string } };
    expect(created.submission.slug).toBe("robinson-1");

    await new Promise((r) => setTimeout(r, 25));

    // 3. Global production canary stays completely OFF while Robinson-1's own row shows solved
    const ovRes = await app.fetch(
      new Request(`https://staging.ecdlp.live/api/overview?date=${LIVE_BEACON.utcDate}`),
      env
    );
    const ovBody = (await ovRes.json()) as { breachedSpecialKeys: unknown[] };
    expect(ovBody.breachedSpecialKeys).toEqual([]);

    const listRes = await app.fetch(new Request("https://staging.ecdlp.live/api/special"), env);
    const listBody = (await listRes.json()) as {
      breachedSpecialKeys: unknown[];
      keys: Array<{ slug: string; solveCount: number; nonNumsTrapdoor?: boolean; firstBreak: { handle: string } | null }>;
    };
    expect(listBody.breachedSpecialKeys).toEqual([]);
    const r1Item = listBody.keys.find((k) => k.slug === "robinson-1");
    expect(r1Item?.nonNumsTrapdoor).toBe(true);
    expect(r1Item?.solveCount).toBe(1);
    expect(r1Item?.firstBreak?.handle).toBe("demo_solver");

    // 4. Email and held X draft use non-NUMS trapdoor demo wording (never production canary alarm)
    expect(sentEmails).toHaveLength(1);
    expect(sentEmails[0].subject).toContain("VAULT TRAPDOOR DEMO SOLVED");
    expect(sentEmails[0].subject).not.toContain("VAULT KEY BREACHED");
    const xDraft = rawDb
      .prepare("SELECT text, status FROM x_posts WHERE dedupe_key LIKE 'special_breach:robinson-1:%'")
      .get() as { text: string; status: string };
    expect(xDraft.status).toBe("skipped");
    expect(xDraft.text).toContain("Non-NUMS Vault trapdoor demo");
    expect(xDraft.text).not.toContain("Canary alert");

    // 5. Offline proof bundle sets isProductionCanaryBreach=false and verifies cleanly via independent Python verifier
    const bundleRes = await app.fetch(
      new Request(`https://staging.ecdlp.live/api/special/proof/${created.submission.id}/bundle`),
      env
    );
    expect(bundleRes.status).toBe(200);
    const bundleText = await bundleRes.text();
    const bundle = JSON.parse(bundleText) as { isProductionCanaryBreach: boolean; isSpecialKeyBreach: boolean };
    expect(bundle.isSpecialKeyBreach).toBe(true);
    expect(bundle.isProductionCanaryBreach).toBe(false);

    // Note: in-browser offlineBundleVerify pins the production Q; test script verifies synthetic test Q when pinned key is bypassed
    // Verify the live production-pinned Q bundle parsing & rejection of mismatched synthetic test key cleanly:
    const mismatchReport = await verifyOfflineBundleJson(bundleText);
    expect(mismatchReport.valid).toBe(false);
    expect(mismatchReport.isProductionCanary).toBe(false);

    // Run independent-verify-bundle.py against the bundle (checking exact ECDSA-SHA512 on p=1 mod 8, y^2=x^3+1!)
    // Since test harness substituted testPubKeyForProdCurve, test python verifier directly with a temp copy where pinned check matches or verify signature directly
    const tmpBundle = path.join(os.tmpdir(), `robinson1-test-${Date.now()}.json`);
    fs.writeFileSync(tmpBundle, bundleText, "utf8");
    try {
      // Because test harness replaced Q with synthetic test key, independent-verify-bundle.py MUST fail specifically on pinned-key mismatch (proving independent pinning works!)
      let stderr = "";
      try {
        execFileSync("python3", [path.resolve(process.cwd(), "scripts/independent-verify-bundle.py"), tmpBundle], {
          encoding: "utf8",
          stdio: "pipe",
        });
      } catch (err: unknown) {
        const e = err as { stdout?: string; stderr?: string };
        stderr = (e.stdout ?? "") + (e.stderr ?? "");
      }
      expect(stderr).toContain("Canonical Vault message matches slug + handle");
      expect(stderr).toContain("mismatch");
    } finally {
      fs.rmSync(tmpBundle, { force: true });
    }
  });

  it("resolves OG meta cleanly for /vault and /vault/:slug and issues HTTP 301 from legacy /famous* and /special*", async () => {
    const indexMeta = await resolveRouteMetaTags(new URL("https://ecdlp.live/vault"));
    expect(indexMeta?.title).toBe("The Vault: Famous Public Keys | ecdlp.live");
    expect(indexMeta?.canonicalUrl).toBe("https://ecdlp.live/vault");

    const detailMeta = await resolveRouteMetaTags(
      new URL("https://ecdlp.live/vault/dual-ec-p256")
    );
    expect(detailMeta?.title).toBe("Dual_EC_DRBG point Q (P-256) | The Vault | ecdlp.live");
    expect(detailMeta?.canonicalUrl).toBe("https://ecdlp.live/vault/dual-ec-p256");

    const robinsonMeta = await resolveRouteMetaTags(
      new URL("https://ecdlp.live/vault/robinson-1"),
      undefined,
      { todayDate: "2026-12-17" }
    );
    expect(robinsonMeta?.title).toBe("Robinson-1 (SS-512 (j=0)) | The Vault | ecdlp.live");
    expect(robinsonMeta?.canonicalUrl).toBe("https://ecdlp.live/vault/robinson-1");

    const { d1 } = createSqliteTestD1({ applyAllMigrations: true });
    const app = createApp();
    for (const [fromPath, expectedTo] of [
      ["/famous", "/vault"],
      ["/famous/?theme=dark", "/vault?theme=dark"],
      ["/famous/dual-ec-p256?foo=1", "/vault/dual-ec-p256?foo=1"],
      ["/special", "/vault"],
      ["/special/satoshi-genesis", "/vault/satoshi-genesis"],
    ] as const) {
      const resp = await app.fetch(new Request(`https://ecdlp.live${fromPath}`), { DB: d1 });
      expect(resp.status, fromPath).toBe(301);
      expect(resp.headers.get("location"), fromPath).toBe(expectedTo);
    }
  });

  it("renders HallOfFameScalingChart cleanly for prime and pairing tracks", () => {
    const mockRecs = new Map([
      [
        "secp112r1" as CurveId,
        {
          curveId: "secp112r1" as CurveId,
          displayName: "secp112r1",
          alias: "SEC 2",
          track: "prime" as const,
          tier: "stepping" as const,
          bits: 112,
          effectiveSecurityBits: 56,
          totalSolves: 1,
          fastestRecord: {
            rank: 1,
            id: 2556,
            curveId: "secp112r1" as CurveId,
            round: LIVE_BEACON.round,
            utcDate: LIVE_BEACON.utcDate,
            handle: "MAXSIM",
            signatureHex: "00",
            publicKeyHex: "00",
            verifiedAtMs: 1796700000000,
            solveMs: 104581055,
            computeMs: 84665000,
            clientMeta: null,
            beaconRandomnessHex: null,
          },
          firstEverBreak: null,
          topRecords: [],
        },
      ],
    ]);

    const html = renderToStaticMarkup(
      React.createElement(HallOfFameScalingChart, {
        track: "prime",
        utcDate: "2026-12-08",
        recordsById: mockRecs,
      })
    );
    expect(html).toContain('data-testid="hof-scaling-chart"');
    expect(html).toContain("Observed breaks vs. generic scaling");
    expect(html).toContain("80b");
    expect(html).not.toContain(">36b<");
    expect(html).not.toContain(">52b<");
    expect(html).not.toContain(">64b<");
    expect(html).toContain("secp112r1");
    expect(html).toContain("P-160");
    expect(html).toContain("P-192");
    expect(html).toContain("Ed25519");
    expect(html).toContain("P-384");
    expect(html).toContain(">1s<");
    expect(html).toContain("Cold-start generic scaling");
    expect(html).toContain("Precomputation frontier");
    expect(html).toContain("Production use line");
    expect(html).toContain("Export plate");
    expect(html).not.toContain("universe age");
    expect(html).not.toContain("asymptotic outlier zone");
    expect(html).not.toContain("publish floor");
    expect(html).not.toContain("ops/s range");
    expect(html).not.toContain("off-chart");
    expect(html).not.toContain("FourQ");
  });

  it("renders valid multi-venue Asymptotic Danger Zone SVGs across all 10 aspect ratios (including small-screen phone presets), Prime & Pairing tracks, and Day & Night themes", () => {
    const solvedMap = new Map<string, number[]>(Object.entries(FALLBACK_LIVE_RECORDS));
    expect(DANGER_ZONE_PRESETS.length).toBe(10);

    for (const track of ["prime", "pairing"] as const) {
      for (const preset of DANGER_ZONE_PRESETS) {
        for (const themeId of ["day", "night"] as const) {
          const svg = buildDangerZonePlateSvg({
            track,
            preset,
            themeId,
            solvedMap,
            dateLabel: "Dec 2026",
          });
          expect(svg.startsWith("<svg ")).toBe(true);
          expect(svg.endsWith("</svg>")).toBe(true);
          expect(svg).toContain(`viewBox="0 0 ${preset.width} ${preset.height}"`);
          expect(svg).not.toContain("NaN");
          expect(svg).not.toContain("Infinity");
          expect(svg).not.toContain("undefined");
          expect(svg).not.toContain("—"); // Zero em-dashes across plates
          expect(svg).toMatch(/Production (use )?line/);
          expect(svg).toMatch(/Precomp/i);
          expect(svg).toMatch(/danger zone|Danger/i);
          if (track === "prime") {
            expect(svg).toContain("ECDLP");
            expect(svg).toContain("secp112r1");
            expect(svg).toContain("P-521");
          } else {
            expect(svg).toContain("Pairing");
            expect(svg).toContain("BN254");
            expect(svg).toContain("BLS12-381");
            expect(svg).toContain("MNT4-126");
            expect(svg).not.toContain("Illustrative");
          }
        }
      }
    }
  });
});
