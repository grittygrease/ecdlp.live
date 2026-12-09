import { describe, expect, it } from "vitest";
import { secp256k1 } from "@noble/curves/secp256k1";
import { sha256 } from "@noble/hashes/sha256";
import { hexToBytes } from "@noble/hashes/utils";
import { createApp } from "./index";
import { createSqliteTestD1 } from "./testD1";
import { fetchRemoteAndPersistBeacon } from "./db/beacons";
import { canonicalMessage, SMALL_AND_112_PARAMS, type CurveId } from "./curves";
import type { DerivedPublicKey } from "./crypto";

// Authentic BLS12-381-verified live drand quicknet daily anchor (2026-12-09 00:00:00 UTC).
const LIVE_BEACON = {
  round: 34657012,
  utcDate: "2026-12-09",
  beaconTimeSec: 1796774400,
  randomnessHex: "343e6d67b74836d9e5b27eca1f90af3260475be4f4cb7941d37390f47ebad46e",
  signatureHex:
    "a2abbbf3fbe3bdfd1342b517e6ecf6cfa249abc8a8a6686da5cda757e87b8130e7c3fcea19ff9dd1fd9e7754dac06481",
};
const BEACON_MS = LIVE_BEACON.beaconTimeSec * 1000;

const K1_SCALAR = 0x123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdefn;
const K1_PRIV = hexToBytes(K1_SCALAR.toString(16).padStart(64, "0"));

function testSecp256k1PubKey(round: number): DerivedPublicKey {
  const pt = secp256k1.ProjectivePoint.fromPrivateKey(K1_PRIV);
  const uncomp = pt.toHex(false);
  return {
    curveId: "secp256k1",
    round,
    counter: 0,
    compressedHex: pt.toHex(true),
    uncompressedHex: uncomp,
    xHex: uncomp.slice(2, 66),
    yHex: uncomp.slice(66, 130),
    x25519UHex: null,
  };
}

function signSecp256k1(msg: string): string {
  return secp256k1
    .sign(sha256(new TextEncoder().encode(msg)), K1_PRIV, { lowS: true })
    .toCompactHex();
}

function seedBeacon(rawDb: ReturnType<typeof createSqliteTestD1>["rawDb"]) {
  rawDb
    .prepare(
      `INSERT INTO beacons (round, utc_date, beacon_time_sec, randomness_hex, signature_hex, verified_at_ms)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(
      LIVE_BEACON.round,
      LIVE_BEACON.utcDate,
      LIVE_BEACON.beaconTimeSec,
      LIVE_BEACON.randomnessHex,
      LIVE_BEACON.signatureHex,
      BEACON_MS
    );
}

function submissionBody(handle: string): string {
  const msg = canonicalMessage("secp256k1", LIVE_BEACON.round, handle);
  return JSON.stringify({
    curve_id: "secp256k1",
    round: LIVE_BEACON.round,
    handle,
    signature_hex: signSecp256k1(msg),
  });
}

describe("Arrival-based timing pipeline (Issue #5 / PR #6)", () => {
  it("scores quarantined submissions from arrival, not post-verification wall clock", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedBeacon(rawDb);

    // Arrival at beacon + 1000ms; derivation then burns 5000ms of server time.
    let now = BEACON_MS + 1000;
    const app = createApp({
      nowFn: () => now,
      derivePublicKeyFn: (curveId: CurveId, round: number) => {
        if (curveId !== "secp256k1") throw new Error(`unexpected curve ${curveId}`);
        now += 5000;
        return testSecp256k1PubKey(round);
      },
    });

    const env = { DB: d1, NOTIFY_EMAIL_ENABLED: "false" } as never;
    const resp = await app.fetch(
      new Request("https://ecdlp.live/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: submissionBody("arrival_tester"),
      }),
      env
    );

    expect(resp.status).toBe(202);
    const body = (await resp.json()) as {
      receipt: { receivedAtMs: number; solveMs: number; verifiedAtMs: number };
    };
    expect(body.receipt.receivedAtMs).toBe(BEACON_MS + 1000);
    expect(body.receipt.solveMs).toBe(1000);
    expect(body.receipt.verifiedAtMs).toBe(BEACON_MS + 6000);

    const row = rawDb
      .prepare("SELECT solve_ms, submitted_at_ms FROM pending_validations WHERE round = ?")
      .get(LIVE_BEACON.round) as { solve_ms: number; submitted_at_ms: number } | undefined;
    expect(row).toMatchObject({ solve_ms: 1000, submitted_at_ms: BEACON_MS + 6000 });
  });

function testEcdlp36KeyAndSig(round: number, msg: string): {
  publicKey: DerivedPublicKey;
  signatureHex: string;
} {
  const c = SMALL_AND_112_PARAMS["ecdlp-36"];
  const mod = (a: bigint, m: bigint) => {
    const r = a % m;
    return r >= 0n ? r : r + m;
  };
  const modInv = (a: bigint, m: bigint) => {
    let t = 0n;
    let nt = 1n;
    let r = m;
    let nr = mod(a, m);
    while (nr !== 0n) {
      const q = r / nr;
      [t, nt] = [nt, t - q * nt];
      [r, nr] = [nr, r - q * nr];
    }
    return t < 0n ? t + m : t;
  };
  type Pt = { inf: true } | { inf: false; x: bigint; y: bigint };
  const add = (p1: Pt, p2: Pt): Pt => {
    if (p1.inf) return p2;
    if (p2.inf) return p1;
    if (p1.x === p2.x) {
      if (mod(p1.y + p2.y, c.p) === 0n) return { inf: true };
      const lam = mod((3n * p1.x * p1.x + c.a) * modInv(2n * p1.y, c.p), c.p);
      const x3 = mod(lam * lam - 2n * p1.x, c.p);
      return { inf: false, x: x3, y: mod(lam * (p1.x - x3) - p1.y, c.p) };
    }
    const lam = mod((p2.y - p1.y) * modInv(p2.x - p1.x, c.p), c.p);
    const x3 = mod(lam * lam - p1.x - p2.x, c.p);
    return { inf: false, x: x3, y: mod(lam * (p1.x - x3) - p1.y, c.p) };
  };
  const mul = (k: bigint): { x: bigint; y: bigint } => {
    let rem = mod(k, c.n);
    let acc: Pt = { inf: true };
    let cur: Pt = { inf: false, x: c.gx, y: c.gy };
    while (rem > 0n) {
      if ((rem & 1n) === 1n) acc = add(acc, cur);
      cur = add(cur, cur);
      rem >>= 1n;
    }
    if (acc.inf) throw new Error("point at infinity");
    return { x: acc.x, y: acc.y };
  };

  const d = 0x05a7b3c91dn;
  const k = 0x0311223344n;
  const qPt = mul(d);
  const rPt = mul(k);
  const rVal = mod(rPt.x, c.n);
  const hashBytes = sha256(new TextEncoder().encode(msg));
  let hInt = 0n;
  for (const b of hashBytes) hInt = (hInt << 8n) | BigInt(b);
  const nBits = c.n.toString(2).length;
  const z = mod(hInt >> BigInt(256 - nBits), c.n);
  let sVal = mod(modInv(k, c.n) * (z + rVal * d), c.n);
  if (sVal > c.n / 2n) sVal = c.n - sVal;

  const coordHex = c.coordBytes * 2;
  const xHex = qPt.x.toString(16).padStart(coordHex, "0");
  const yHex = qPt.y.toString(16).padStart(coordHex, "0");
  const prefix = (qPt.y & 1n) === 0n ? "02" : "03";
  const scalarHex = c.scalarBytes * 2;
  return {
    publicKey: {
      curveId: "ecdlp-36",
      round,
      counter: 0,
      compressedHex: `${prefix}${xHex}`,
      uncompressedHex: `04${xHex}${yHex}`,
      xHex,
      yHex,
      x25519UHex: null,
    },
    signatureHex:
      rVal.toString(16).padStart(scalarHex, "0") + sVal.toString(16).padStart(scalarHex, "0"),
  };
}

  it("scores instant-publish submissions (<2^60) from arrival while keeping verifiedAtMs truthful", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedBeacon(rawDb);

    const msg = canonicalMessage("ecdlp-36", LIVE_BEACON.round, "fast_solver");
    const { publicKey: smallPub, signatureHex } = testEcdlp36KeyAndSig(LIVE_BEACON.round, msg);

    let now = BEACON_MS + 420;
    const app = createApp({
      nowFn: () => now,
      derivePublicKeyFn: (curveId: CurveId, round: number) => {
        if (curveId !== "ecdlp-36") throw new Error(`unexpected curve ${curveId}`);
        now += 3500;
        return { ...smallPub, round };
      },
    });

    const env = { DB: d1, NOTIFY_EMAIL_ENABLED: "false", X_POSTING_ENABLED: "false" } as never;
    const resp = await app.fetch(
      new Request("https://ecdlp.live/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          curve_id: "ecdlp-36",
          round: LIVE_BEACON.round,
          handle: "fast_solver",
          signature_hex: signatureHex,
        }),
      }),
      env
    );

    expect(resp.status).toBe(201);
    const body = (await resp.json()) as {
      submission: { receivedAtMs: number; solveMs: number; verifiedAtMs: number };
    };
    expect(body.submission.receivedAtMs).toBe(BEACON_MS + 420);
    expect(body.submission.solveMs).toBe(420);
    expect(body.submission.verifiedAtMs).toBe(BEACON_MS + 3920);

    const row = rawDb
      .prepare("SELECT solve_ms, verified_at_ms FROM submissions WHERE curve_id = 'ecdlp-36' AND round = ?")
      .get(LIVE_BEACON.round) as { solve_ms: number; verified_at_ms: number } | undefined;
    expect(row).toMatchObject({ solve_ms: 420, verified_at_ms: BEACON_MS + 3920 });
  });

  it("stamps arrival at body completion, preventing open-early streaming backdating", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedBeacon(rawDb);

    // Clock starts 2000ms BEFORE the beacon and reaches beacon + 700ms only when body finishes streaming.
    let now = BEACON_MS - 2000;
    const app = createApp({
      nowFn: () => now,
      derivePublicKeyFn: (curveId: CurveId, round: number) => {
        if (curveId !== "secp256k1") throw new Error(`unexpected curve ${curveId}`);
        return testSecp256k1PubKey(round);
      },
    });

    const payload = new TextEncoder().encode(submissionBody("stream_tester"));
    let delivered = false;
    const body = new ReadableStream<Uint8Array>({
      pull(controller) {
        if (delivered) {
          controller.close();
          return;
        }
        now = BEACON_MS + 700;
        controller.enqueue(payload);
        delivered = true;
      },
    });
    const init = {
      method: "POST",
      headers: { "content-type": "application/json" },
      body,
    } as RequestInit;
    (init as { duplex?: string }).duplex = "half";

    const env = { DB: d1, NOTIFY_EMAIL_ENABLED: "false" } as never;
    const resp = await app.fetch(new Request("https://ecdlp.live/api/submissions", init), env);

    expect(resp.status).toBe(202);
    const parsed = (await resp.json()) as { receipt: { solveMs: number } };
    expect(parsed.receipt.solveMs).toBe(700);
  });

  it("rejects (422) a submission whose arrival predates the beacon round time without clamping to 0", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    seedBeacon(rawDb);

    let seenFirst = false;
    const app = createApp({
      nowFn: () => {
        if (!seenFirst) {
          seenFirst = true;
          return BEACON_MS - 1000;
        }
        return BEACON_MS + 5000;
      },
      derivePublicKeyFn: (curveId: CurveId, round: number) => {
        if (curveId !== "secp256k1") throw new Error(`unexpected curve ${curveId}`);
        return testSecp256k1PubKey(round);
      },
    });

    const env = { DB: d1, NOTIFY_EMAIL_ENABLED: "false" } as never;
    const resp = await app.fetch(
      new Request("https://ecdlp.live/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: submissionBody("too_early"),
      }),
      env
    );

    expect(resp.status).toBe(422);
    expect(rawDb.prepare("SELECT COUNT(*) AS c FROM pending_validations").get()).toEqual({ c: 0 });
    const fa = rawDb
      .prepare("SELECT attempt_count FROM failed_attempt_stats WHERE reason = 'pre_beacon_arrival'")
      .get() as { attempt_count: number } | undefined;
    expect(fa?.attempt_count).toBe(1);
  });

  it("races drand quicknet endpoints in parallel and fails over cleanly on bad primary signature", async () => {
    const { d1 } = createSqliteTestD1({ applyAllMigrations: true });
    const calledUrls: string[] = [];

    const mockFetch: typeof fetch = async (input) => {
      const url = typeof input === "string" ? input : input instanceof URL ? input.toString() : input.url;
      calledUrls.push(url);
      if (url.includes("api.drand.sh")) {
        // Primary responds fast with a corrupted BLS signature; must be rejected inside race branch.
        return new Response(
          JSON.stringify({
            round: LIVE_BEACON.round,
            randomness: LIVE_BEACON.randomnessHex,
            signature: "00".repeat(48),
          }),
          { status: 200, headers: { "content-type": "application/json" } }
        );
      }
      // Secondary (drand.cloudflare.com) responds with the authentic BLS12-381 beacon.
      return new Response(
        JSON.stringify({
          round: LIVE_BEACON.round,
          randomness: LIVE_BEACON.randomnessHex,
          signature: LIVE_BEACON.signatureHex,
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      );
    };

    const beacon = await fetchRemoteAndPersistBeacon(
      d1,
      LIVE_BEACON.round,
      LIVE_BEACON.utcDate,
      LIVE_BEACON.beaconTimeSec,
      mockFetch
    );

    expect(calledUrls.length).toBe(2);
    expect(beacon.blsVerified).toBe(true);
    expect(beacon.randomnessHex).toBe(LIVE_BEACON.randomnessHex);
  });
});
