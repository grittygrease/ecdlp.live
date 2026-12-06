# Technical Specification & Execution Plan: `ecdlp.live`

**Version:** 3.0.0  
**Owner:** Engineering Management  
**Target Platform:** Cloudflare Workers (Static Assets + Worker API + Cloudflare D1 SQLite)  
**Client Stack:** Vite + React 19 + TypeScript + Tailwind CSS v4 + shadcn/ui + WebCrypto + Rust/WASM Web Worker  
**Rust Stack:** Workspace (`ecdlp-core`, `ecdlp-wasm`, `ecdlp-solver`)  
**Repository:** `https://github.com/grittygrease/ecdlp.live`

---

## 1. Architecture Overview

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Browser Client (ecdlp.live — Vite + React + Tailwind v4 + shadcn/ui)      │
│                                                                            │
│  ┌──────────────────────┐   ┌───────────────────────┐   ┌───────────────┐ │
│  │ drand quicknet fetch │──▶│ BLS12-381 Verifier    │──▶│ NUMS Keygen   │ │
│  │ (api.drand.sh + CF)  │   │ (@noble/curves bls)   │   │ (ecdlp-wasm)  │ │
│  └──────────────────────┘   └───────────────────────┘   └───────┬───────┘ │
│                                                                 │         │
│  ┌──────────────────────────────────────────────────────────┐   │         │
│  │ WebCrypto API (P-256, P-384, Ed25519, SHA-256/384)       │◀──┤         │
│  │ + Rust/WASM ecdlp-wasm (secp256k1, secp112r1, 36/52/64)  │   │         │
│  └──────────────────────────┬───────────────────────────────┘   │         │
│                             │ Check (Local)                     │         │
│  ┌──────────────────────────┴───────────────────────────────┐   │         │
│  │ Dedicated Web Worker: ecdlp-wasm Pollard's Rho (36-bit)  │◀──┘         │
│  │ Streams live walk points + DP collisions → HTML5 Canvas  │             │
│  └──────────────────────────────────────────────────────────┘             │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     │ HTTPS JSON (Submit / Leaderboard / Proxy)
                                     ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Cloudflare Worker (worker/src/index.ts — Hono + Static Assets + D1)        │
│                                                                            │
│  1. Serves built SPA static assets from dist/                              │
│  2. Independent drand quicknet fetch + BLS12-381 verification + D1 cache   │
│  3. Authoritative server-side NUMS public key derivation                   │
│  4. Authoritative server-side signature verification (all 8 curves!)       │
│  5. Computes solve_ms = server_verified_ms - beacon_time_ms                │
│  6. Persists verified proofs & updates Daily / All-Time leaderboards in D1 │
└────────────────────────────────────┬───────────────────────────────────────┘
                                     ▼
                       ┌──────────────────────────┐
                       │ Cloudflare D1 (SQLite)   │
                       │ - beacons                │
                       │ - submissions            │
                       └──────────────────────────┘
```

### Trust Model
- **Zero trusted dealer:** Public keys are derived deterministically via Hash-to-Point from `drand quicknet` randomness. No private key is ever generated or stored anywhere.
- **Zero client trust:** The browser's "Check" button provides immediate offline-capable cryptographic feedback (using WebCrypto + Rust/WASM), while the Cloudflare Worker **always re-verifies** the drand beacon signature, derived public key, and submitted signature before writing to D1.
- **Public auditability:** Every persisted submission stores `(curve_id, round, handle, signature_hex, verified_at_ms, solve_ms)` so any visitor can click **Re-verify** in their browser to independently verify the entire chain from drand BLS12-381 → NUMS public key → ECDSA/Ed25519 signature.

---

## 2. Cryptographic Specification (`ecdlp.live v1`)

### 2.1 `drand quicknet` Anchor Parameters
- **Network:** League of Entropy `quicknet` (`bls-unchained-g1-rfc9380`)
- **Chain Hash:** `52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971`
- **Group Public Key ($PK \in \mathbb{G}_2$, 96-byte compressed):**
  `83cf0f2896adee7eb8b5f01fcad3912212c437e0073e911fb90022d3e760183c8c4b450b6a0a6c3ac6a5776a2d1064510d1fec758c921cc22b0e17e63aaf4bcb5ed66304de9cf809bd274ca73bab4af5a6e9c76a4bc09e76eae8991ef5ece45a`
- **Genesis Time:** `1692803367` (Unix seconds, `2023-08-23T15:09:27Z`)
- **Period:** `3` seconds
- **Round Timestamp:** `beacon_time(round) = 1692803367 + (round - 1) * 3`
- **Daily Anchor Round for UTC Date `YYYY-MM-DD`:**
  ```ts
  const midnightSec = Math.floor(Date.UTC(year, month - 1, day) / 1000);
  const dailyRound = Math.ceil((midnightSec - 1692803367) / 3) + 1;
  ```
- **BLS12-381 Verification:**
  1. Confirm `SHA-256(signature_bytes) == randomness_bytes`.
  2. Compute `msg = SHA-256(be_u64(round))` — **Wait: verify exact quicknet message bytes!**
     - In `bls-unchained-g1-rfc9380` (quicknet): `msg_to_hash = SHA-256(be_u64(round))` (32 bytes)! Let's confirm this against a live quicknet beacon in our verification step before locking code!
  3. Verify `bls12_381.verifyShortSignature(signature_g1, msg_to_hash, group_pk_g2)` with DST `BLS_SIG_BLS12381G1_XMD:SHA-256_SSWU_RO_NUL_`.
- **Historical Rounds Policy:** Submissions are accepted for **any daily anchor round** from `2026-12-01` onward (any round matching `dailyRound(YYYY-MM-DD)` where `beacon_time(round) <= now`). Elapsed score is always `solve_ms = server_verified_at_ms - beacon_time(round) * 1000`.

### 2.2 Complete 8-Curve Parameter Registry

All 7 short-Weierstrass curves satisfy $y^2 \equiv x^3 + ax + b \pmod p$ with prime field $p \equiv 3 \pmod 4$, prime group order $n \neq p$, and cofactor $h = 1$. The 3 playable ladder curves (`ecdlp-36`, `ecdlp-52`, `ecdlp-64`) were deterministically constructed with the largest prime $p < 2^k$ ($p \equiv 3 \pmod 4$), $a = p - 3$, smallest positive $b$ producing a $k$-bit prime order $n$, and smallest valid $x \ge 1$ with even $y$ as generator $G$:

| Curve ID | Bits | Parameters (Hex) | Expected Rho Ops ($\sqrt{\pi n / 2}$) |
|---|---:|---|---|
| `ecdlp-36` | 36 | `p = 0xffffffffb`, `a = 0xffffffff8`, `b = 0x21`, `n = 0xffff911cb`, `G = (0x2, 0x3f3f2025c)` | $3.28 \times 10^5$ |
| `ecdlp-52` | 52 | `p = 0xfffffffffff53`, `a = 0xfffffffffff50`, `b = 0x7c`, `n = 0xffffff93b7551`, `G = (0x2, 0xbaa6a51ea47ae)` | $8.41 \times 10^7$ |
| `ecdlp-64` | 64 | `p = 0xffffffffffffff43`, `a = 0xffffffffffffff40`, `b = 0x93`, `n = 0xfffffffff4110c1d`, `G = (0x4, 0xc8ff979844ad4580)` | $5.38 \times 10^9$ |
| `secp112r1` | 112 | SEC 2 standard (`p = 0xdb7c2abf62e35e668076bead208b`, `a = p-3`, `b = 0x659ef8ba043916eede8911702b22`, `n = 0xdb7c2abf62e35e7628dfac6561c5`, `Gx = 0x09487239995a5ee76b55f9c2f098`, `Gy = 0xa89ce5af8724c0a23e0e0ff77500`) | $9.04 \times 10^{16}$ |
| `secp256k1` | 256 | SEC 2 Bitcoin standard (`y^2 = x^3 + 7 mod (2^256 - 2^32 - 977)`) | $1.35 \times 10^{38}$ ($\approx 2^{128}$) |
| `p256` | 256 | NIST P-256 / `secp256r1` (FIPS 186-4) | $1.35 \times 10^{38}$ ($\approx 2^{128}$) |
| `ed25519` | 255 | RFC 8032 Ed25519 / birationally equivalent Curve25519 (`X25519`) | $3.37 \times 10^{37}$ ($\approx 2^{126}$) |
| `p384` | 384 | NIST P-384 / `secp384r1` (FIPS 186-4) | $2.49 \times 10^{57}$ ($\approx 2^{192}$) |

### 2.3 Deterministic NUMS Public Key Derivation

Domain-separated input for `counter = 0u32, 1u32, 2u32, ...`:
```
preimage = UTF8("ecdlp.live:v1:keygen:") || UTF8(curve_id) || ":" || UTF8(decimal(round)) || ":" || randomness_bytes(32) || ":" || be_u32(counter)
digest   = SHA-512(preimage)   // 64 bytes
```

- **Short Weierstrass curves (`ecdlp-36`, `ecdlp-52`, `ecdlp-64`, `secp112r1`, `secp256k1`, `p256`, `p384`):**
  1. Let `L = ceil(bits / 8)` (`5, 7, 8, 14, 32, 32, 48` respectively).
  2. Read `x = int_from_be_bytes(digest[0..L])`, masked to `bits` low bits (`x &= (1 << bits) - 1`).
  3. If `x >= p`, increment `counter` and retry.
  4. Compute `rhs = (x^3 + a*x + b) mod p`.
  5. Compute `y = rhs^((p + 1) / 4) mod p`. If `(y * y) mod p != rhs` or `y == 0`, increment `counter` and retry.
  6. Canonicalize to even `y`: if `y & 1 == 1`, set `y = p - y`.
  7. Reject if `(x, y) == G`.
  8. Output $Q = (x, y)$, compressed encoding `0x02 || be_bytes(x, L)`, uncompressed encoding `0x04 || be_bytes(x, L) || be_bytes(y, L)`, and `counter`.

- **`ed25519` (Curve25519 / X25519 equivalence):**
  1. Take `y_bytes = digest[0..32]` with `y_bytes[31] &= 0x7F` (canonical positive sign bit).
  2. Attempt canonical RFC 8032 Edwards point decompression `P = decompress(y_bytes)`. If invalid, increment `counter` and retry.
  3. Clear cofactor: `Q = [8]P` (guarantees prime-order subgroup of order $L$).
  4. Reject if `Q == identity` or `Q == B`.
  5. Output canonical 32-byte compressed Ed25519 pubkey $Q$, plus birationally equivalent X25519 Montgomery u-coordinate $u = (1 + y_Q) \cdot (1 - y_Q)^{-1} \bmod (2^{255}-19)$, and `counter`.

### 2.4 Canonical Signing Payload & Signature Verification

- **Payload (UTF-8 bytes):**
  `ecdlp.live|v1|<curve_id>|<round>|<handle>`
- **Handle Constraint:** `^[A-Za-z0-9_]{1,15}$` (Twitter/X handle rules; prevents delimiter, SQL, and markup injection).
- **Verification Rules (strict canonical anti-malleability; ASN.1 DER disallowed everywhere):**
  - `p256`: ECDSA-SHA256 (`z = SHA-256(payload) mod n`), strict fixed-width 64-byte P1363 `r || s` hex with canonical low-s (`1 <= s <= floor(n/2)`). Verified via WebCrypto `ECDSA` + `SHA-256` with `@noble/curves/p256` fallback.
  - `p384`: ECDSA-SHA384 (`z = SHA-384(payload) mod n`), strict fixed-width 96-byte P1363 `r || s` hex with canonical low-s (`1 <= s <= floor(n/2)`). Verified via WebCrypto `ECDSA` + `SHA-384` with `@noble/curves/p384` fallback.
  - `ed25519`: Strict RFC 8032 Ed25519 64-byte `R || S` hex with `S < L`, non-small-order torsion-free `R`, and cofactorless `[S]B == R + [h]A`. Verified via WebCrypto `Ed25519` with `@noble/curves/ed25519` fallback.
  - `secp256k1`: ECDSA-SHA256 (`z = SHA-256(payload) mod n`), strict fixed-width 64-byte P1363 `r || s` hex with canonical low-s (`1 <= s <= floor(n/2)`). Verified via `@noble/curves/secp256k1`.
  - `ecdlp-36`, `ecdlp-52`, `ecdlp-64`, `secp112r1`, `p160`, `p192`: ECDSA-SHA256 (`z = bits2int(SHA-256(payload), qlen) mod n`), fixed-width big-endian P1363 `r || s` hex (`10, 14, 16, 28, 42, 48` bytes total) with canonical low-s (`1 <= s <= floor(n/2)`). Verified via slim `ecdlp-wasm` (36/52/64-bit) or exact BigInt Weierstrass verifier (`secp112r1`, `p160`, `p192`) with explicit on-curve public key checks.

---

## 3. Cloudflare D1 Database Schema (`migrations/0001_init.sql`)

```sql
CREATE TABLE IF NOT EXISTS beacons (
  round INTEGER PRIMARY KEY,
  utc_date TEXT NOT NULL UNIQUE,
  beacon_time_sec INTEGER NOT NULL,
  randomness_hex TEXT NOT NULL,
  signature_hex TEXT NOT NULL,
  verified_at_ms INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS submissions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  curve_id TEXT NOT NULL,
  round INTEGER NOT NULL,
  utc_date TEXT NOT NULL,
  handle TEXT NOT NULL,
  signature_hex TEXT NOT NULL,
  public_key_hex TEXT NOT NULL,
  verified_at_ms INTEGER NOT NULL,
  solve_ms INTEGER NOT NULL,
  client_meta TEXT,
  FOREIGN KEY (round) REFERENCES beacons(round),
  UNIQUE (curve_id, round, handle)
);

CREATE INDEX IF NOT EXISTS idx_submissions_curve_round_solve
  ON submissions (curve_id, round, solve_ms ASC, verified_at_ms ASC);

CREATE INDEX IF NOT EXISTS idx_submissions_curve_alltime
  ON submissions (curve_id, solve_ms ASC, verified_at_ms ASC);

CREATE INDEX IF NOT EXISTS idx_submissions_date
  ON submissions (utc_date, solve_ms ASC);
```

---

## 4. Worker API Contract (`worker/src/index.ts`)

| Endpoint | Method | Description |
|---|---|---|
| `/api/health` | `GET` | Health + D1 connectivity + current UTC daily anchor round |
| `/api/beacon/daily?date=YYYY-MM-DD` | `GET` | Returns verified `drand quicknet` beacon for UTC date (defaults to today); fetches, BLS-verifies, and caches in D1 on cache miss |
| `/api/beacon/:round` | `GET` | Returns verified `drand quicknet` beacon for a valid daily anchor round |
| `/api/overview?date=YYYY-MM-DD` | `GET` | Single-shot bootstrap payload: verified daily beacon, all 8 curves with today's fastest break, solve count, First Blood handle, and All-Time fastest record |
| `/api/leaderboard?date=YYYY-MM-DD&curve=<id\|all>&scope=<daily\|alltime>` | `GET` | Returns Top 50 verified proofs (including `signature_hex`, `public_key_hex`, `round`, `handle`, `solve_ms`, `verified_at_ms`) for client-side re-verification |
| `/api/submissions` | `POST` | Accepts `{ curve_id, round, handle, signature_hex, client_meta? }`. Independently verifies beacon, derives `Q`, verifies signature, enforces uniqueness, inserts into D1, returns `{ ok, submission, daily_rank, is_first_blood, is_all_time_record }` |

---

## 5. Rust Workspace & Solver Architecture

```
crates/
  ecdlp-core/     # Pure Rust (no_std-friendly) crypto: all 8 curves, NUMS keygen, ECDSA/Ed25519 sign & verify, fast 64-bit Montgomery Pollard's rho
  ecdlp-wasm/     # wasm-bindgen bindings for browser: derive_pubkey, verify_signature, solve_ecdlp36_chunked (yields live walk points + DP telemetry for Canvas!)
  ecdlp-solver/   # Multi-threaded CLI binary: fetches drand quicknet, derives Q, runs N-thread Montgomery-batched Pollard's rho with distinguished points, signs handle, submits via HTTPS
```

### Fast Pollard's Rho Design (`ecdlp-core` + `ecdlp-solver`)
- Uses **64-bit Montgomery arithmetic** + **simultaneous batch inversion (Montgomery's trick across 64–128 parallel walks per thread)** for `ecdlp-36`, `ecdlp-52`, and `ecdlp-64` — achieving **~100M–300M EC additions/sec** across Apple Silicon cores!
- Uses **r-adding walks** ($r = 32$ precomputed affine step multipliers $M_i = \alpha_i G + \beta_i Q$ indexed by `x & 31`) + **distinguished points** (`x & dp_mask == 0`) stored in a lock-free/sharded hash table across threads so multi-threaded speedup scales linearly with CPU cores!
- Includes an **interactive stepped mode** in `ecdlp-wasm` that processes batches of ~4,096 ops per tick and emits live walk samples `(x/p, y/p)` and distinguished-point hits to the browser canvas so visitors watch the actual mathematical random walk collide in real time!

---

## 6. Execution Milestones & Semver Plan

- **`v0.1.0` — Foundations & Specs:** Customized `.agents/skills/` (top 3 design skills), `DESIGN.md`, `docs/DESIGN_SKILL_MATRIX.md`, `docs/PRD.md`, `docs/TECH_SPEC.md`.
- **`v0.2.0` — Rust Crypto Core, WASM, & Solver:** `crates/ecdlp-core`, `crates/ecdlp-wasm`, `crates/ecdlp-solver`, verified unit tests across all 8 curves + Pollard's rho tests + compiled WASM bundle.
- **`v0.3.0` — Cloudflare Worker API & D1 Backend:** Hono Worker API, D1 schema & migrations, full server-side BLS12-381 `drand` verification, NUMS keygen, and 8-curve signature verification + automated API tests.
- **`v0.4.0` — Cyber-Noir Frontend UI:** Vite + React + Tailwind v4 + shadcn/ui implementing `DESIGN.md`, live browser WebCrypto + WASM verification, live 36-bit Pollard's rho canvas solver, Check → Submit flow, audit re-verification, and `cryptography.consulting` backlink.
- **`v1.0.0` — Live Launch, 52-bit First Blood & Production Deploy:** Full browser verification, live Rust CLI solve & inaugural First Blood on `ecdlp-52`, Cloudflare Workers + D1 production deploy to `https://ecdlp.live`, and tagged GitHub release on `grittygrease/ecdlp.live`.
