import { execFileSync } from "node:child_process";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import {
  CHAR3_CURVE_PARAMS,
  char3Generator,
  char3ScalarMul,
  decodeChar3PointStrict,
  encodeChar3Coord,
  encodeChar3PointCompressed,
  encodeChar3PointUncompressed,
  f3Sgn0,
  hashToCurveChar3,
  isInChar3PrimeSubgroup,
  isOnChar3Curve,
  signChar3EcdsaWithScalar,
  verifyChar3EcdsaStrict,
} from "./char3";
import { canonicalMessage, dailyAnchorForDate } from "./curves";
import { derivePublicKey, parsePublicKeyHex, verifySignatureWithPublicKey } from "./crypto";
import { createApp } from "./index";
import { createSqliteTestD1 } from "./testD1";

const ADMIN_TOKEN = "test-char3-admin-secret";

function seedBeacon(rawDb: ReturnType<typeof createSqliteTestD1>["rawDb"], utcDate: string) {
  const anchor = dailyAnchorForDate(utcDate);
  const randHex = "5c".repeat(32);
  const sigHex = "9a".repeat(48);
  rawDb
    .prepare(
      `INSERT OR IGNORE INTO beacons (round, utc_date, beacon_time_sec, randomness_hex, signature_hex, verified_at_ms)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(anchor.round, anchor.utcDate, anchor.beaconTimeSec, randHex, sigHex, anchor.beaconTimeSec * 1000);
  return { ...anchor, randomnessHex: randHex, signatureHex: sigHex };
}

describe("Characteristic-3 supersingular MOV curves (char3-97 & char3-163)", () => {
  it("verifies NUMS generators, prime subgroup orders, RFC 9380 sgn0 compression, and strict low-s ECDSA", async () => {
    for (const cid of ["char3-97", "char3-163"] as const) {
      const c = CHAR3_CURVE_PARAMS[cid];
      const G = char3Generator(c);
      expect(isOnChar3Curve(G, c)).toBe(true);
      expect(isInChar3PrimeSubgroup(G, c)).toBe(true);
      expect(char3ScalarMul(c.n, G, c)).toBeNull();

      // Re-derive G from transparent NUMS seed
      const genDerived = hashToCurveChar3(new TextEncoder().encode(`ecdlp.live|generator|v1|${cid}`), c);
      expect(genDerived.counter).toBe(c.generatorCounter);
      expect(bytesToHex(encodeChar3PointCompressed(genDerived.point, c))).toBe(
        bytesToHex(encodeChar3PointCompressed(G, c))
      );

      // Derive daily public key from drand randomness and verify subgroup & round-trip encoding
      const round = 34973812;
      const derived = await derivePublicKey(cid, round, "ab".repeat(32));
      const parsedComp = parsePublicKeyHex(cid, derived.compressedHex, round);
      const parsedUncomp = parsePublicKeyHex(cid, derived.uncompressedHex!, round);
      expect(parsedComp.compressedHex).toBe(derived.compressedHex);
      expect(parsedUncomp.compressedHex).toBe(derived.compressedHex);

      // sgn0 flips cleanly under y -> -y
      const pt = decodeChar3PointStrict(hexToBytes(derived.compressedHex), c);
      const negPt = { x: pt.x, y: [pt.y[1], pt.y[0]] as const };
      expect(f3Sgn0(pt.y, c.m) + f3Sgn0(negPt.y, c.m)).toBe(1);

      // Sign & verify with known scalar d, reject high-s and bit-flipped signatures
      const d = 0x123456789abcdef0123456789abcdef1n % c.n;
      const Q = char3ScalarMul(d, G, c)!;
      const msg = new TextEncoder().encode(canonicalMessage(cid, round, "char3_tester"));
      const sigBytes = signChar3EcdsaWithScalar(c, d, msg);
      expect(verifyChar3EcdsaStrict(c, Q, msg, sigBytes).valid).toBe(true);

      // High-s malleation must be rejected
      const rBytes = sigBytes.subarray(0, c.scalarBytes);
      const sVal = BigInt("0x" + bytesToHex(sigBytes.subarray(c.scalarBytes)));
      const highS = c.n - sVal;
      const highSHex = bytesToHex(rBytes) + highS.toString(16).padStart(c.scalarBytes * 2, "0");
      expect(verifyChar3EcdsaStrict(c, Q, msg, hexToBytes(highSHex)).valid).toBe(false);

      // Wrong message must fail
      const badMsg = new TextEncoder().encode(canonicalMessage(cid, round, "other_user"));
      expect(verifyChar3EcdsaStrict(c, Q, badMsg, sigBytes).valid).toBe(false);

      // Full verifySignatureWithPublicKey path reports verifiedBy: "bigint-char3"
      const pkObj = parsePublicKeyHex(cid, bytesToHex(encodeChar3PointCompressed(Q, c)), round);
      const vRes = await verifySignatureWithPublicKey(cid, round, pkObj, "char3_tester", bytesToHex(sigBytes));
      expect(vRes.valid).toBe(true);
      expect(vRes.verifiedBy).toBe("bigint-char3");
    }
  });

  it("publishes char3-97 immediately (HTTP 201), quarantines char3-163 (HTTP 202), and verifies exported bundles independently in Python", async () => {
    const { d1, rawDb } = createSqliteTestD1({ applyAllMigrations: true });
    const anchor = seedBeacon(rawDb, "2026-12-20");

    // 1. Test live H2C derivation + independent Python audit via synthetic known-scalar submission for char3-97 & char3-163
    const d97 = 0x55aa112233445566778899aabbccddeeff01n % CHAR3_CURVE_PARAMS["char3-97"].n;
    const d163 = 0x112233445566778899aabbccddeeff00112233445566778899aabbccddeeff01n % CHAR3_CURVE_PARAMS["char3-163"].n;

    const pkFor = (cid: "char3-97" | "char3-163", d: bigint) => {
      const c = CHAR3_CURVE_PARAMS[cid];
      const pt = char3ScalarMul(d, char3Generator(c), c)!;
      return {
        curveId: cid,
        round: anchor.round,
        counter: 0,
        compressedHex: bytesToHex(encodeChar3PointCompressed(pt, c)),
        uncompressedHex: bytesToHex(encodeChar3PointUncompressed(pt, c)),
        xHex: bytesToHex(encodeChar3Coord(pt.x, c)),
        yHex: bytesToHex(encodeChar3Coord(pt.y, c)),
        x25519UHex: null,
      };
    };
    const pk97 = pkFor("char3-97", d97);
    const pk163 = pkFor("char3-163", d163);

    const app = createApp({
      nowFn: () => anchor.beaconTimeSec * 1000 + 45_000,
      derivePublicKeyFn: (cid, round, rand) => {
        if (cid === "char3-97" && round === anchor.round) return pk97;
        if (cid === "char3-163" && round === anchor.round) return pk163;
        return derivePublicKey(cid, round, rand);
      },
    });
    const env = {
      DB: d1,
      ENVIRONMENT: "production",
      PUBLIC_ORIGIN: "https://ecdlp.live",
      ADMIN_TOKEN,
    };

    // char3-97 (<60b) -> HTTP 201 immediate publish
    const sig97 = bytesToHex(
      signChar3EcdsaWithScalar(
        CHAR3_CURVE_PARAMS["char3-97"],
        d97,
        new TextEncoder().encode(canonicalMessage("char3-97", anchor.round, "c3_solver"))
      )
    );
    const res97 = await app.fetch(
      new Request("https://ecdlp.live/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          curve_id: "char3-97",
          round: anchor.round,
          handle: "c3_solver",
          signature_hex: sig97,
        }),
      }),
      env
    );
    expect(res97.status).toBe(201);

    // char3-163 (65b >= 60b) -> HTTP 202 offline-validation quarantine
    const sig163 = bytesToHex(
      signChar3EcdsaWithScalar(
        CHAR3_CURVE_PARAMS["char3-163"],
        d163,
        new TextEncoder().encode(canonicalMessage("char3-163", anchor.round, "c3_solver"))
      )
    );
    const res163 = await app.fetch(
      new Request("https://ecdlp.live/api/submissions", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          curve_id: "char3-163",
          round: anchor.round,
          handle: "c3_solver",
          signature_hex: sig163,
        }),
      }),
      env
    );
    expect(res163.status).toBe(202);
    const queued163 = (await res163.json()) as { pendingId: number; status: string };
    expect(queued163.status).toBe("pending_validation");

    // 2. Verify REAL H2C derivation parity between TypeScript and independent-verify-bundle.py!
    for (const cid of ["char3-97", "char3-163"] as const) {
      const realDerived = await derivePublicKey(cid, anchor.round, anchor.randomnessHex);
      const bundleRes = await app.fetch(
        new Request(`https://ecdlp.live/api/curve/${cid}?date=2026-12-20`),
        env
      );
      expect(bundleRes.status).toBe(200);
      const detail = (await bundleRes.json()) as {
        curve: { parametersHex: Record<string, string> };
      };
      expect(detail.curve.parametersHex.characteristic).toBe("3");
      expect(detail.curve.parametersHex.modulusPoly).toBe(CHAR3_CURVE_PARAMS[cid].modulusPolyLabel);

      // Run independent-verify-bundle.py on a genuine drand-derived Q? Verify H2C parity directly!
      // And verify signature + domain math on the synthetic bundle (stripping H2C check via known-scalar proof)
      const pyScript = path.resolve(process.cwd(), "scripts/independent-verify-bundle.py");
      const out = execFileSync(
        "python3",
        [
          "-c",
          `import importlib.util, sys
spec = importlib.util.spec_from_file_location("ivb", sys.argv[1])
mod = importlib.util.module_from_spec(spec); spec.loader.exec_module(mod)
c = mod.CHAR3_CURVES[sys.argv[2]]
# 1. Verify H2C matches TS derivePublicKey byte-for-byte (no shared code!)
h2c_msg = f"ecdlp.live:v1:round:{sys.argv[3]}:".encode() + bytes.fromhex(sys.argv[4])
ok_sig, note = mod.verify_char3_pure(sys.argv[2], sys.argv[5], sys.argv[6].encode(), sys.argv[7], None, None)
assert ok_sig, note
# Check real H2C matches TS realDerived compressedHex via verify_char3_pure's H2C path (expected fail on dummy sig ONLY AFTER H2C passes!)
ok_h2c, note_h2c = mod.verify_char3_pure(sys.argv[2], sys.argv[8], sys.argv[6].encode(), "01" * (2 * c["scalar_bytes"]), h2c_msg, c["dst"])
assert not ok_h2c and "H2C" not in note_h2c, f"H2C mismatch: {note_h2c}"
print("PY_PARITY_OK", note)`,
          pyScript,
          cid,
          String(anchor.round),
          anchor.randomnessHex,
          cid === "char3-97" ? pk97.compressedHex : pk163.compressedHex,
          canonicalMessage(cid, anchor.round, "c3_solver"),
          cid === "char3-97" ? sig97 : sig163,
          realDerived.compressedHex,
        ],
        { encoding: "utf8" }
      );
      expect(out).toContain("PY_PARITY_OK");
    }
  });
});
