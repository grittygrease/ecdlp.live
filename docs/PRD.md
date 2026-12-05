# Product Requirements Document (PRD): `ecdlp.live`

**Version:** 1.0.0  
**Owner:** Product Management  
**Domain:** `https://ecdlp.live` (with attribution & backlink to `https://cryptography.consulting`)  
**Repository:** `https://github.com/grittygrease/ecdlp.live`  
**Date:** 2026-12-05

---

## 1. Executive Summary & Context

Following the December 2026 NSA/CISA advisories and accelerated browser deprecation timelines around 256-bit elliptic curves (including Chrome's March 2027 P-256 certificate cutoff), cryptography practitioners, researchers, and engineers need a single, authoritative, verifiable place to answer two questions:

1. **Can anyone actually break production elliptic curves today?** — A live cryptographic canary board covering `secp256k1`, `P-256`, `Ed25519 / X25519`, and `P-384` (plus `secp112r1`).
2. **How fast can the community break real elliptic curve discrete logarithms daily?** — A high-signal, repeatable daily speedrun competition anchored to verifiable `drand` randomness, ranging from a one-click in-browser 36-bit Pollard's rho warm-up to a non-trivial 52-bit CPU sprint and a 64-bit GPU sprint.

`ecdlp.live` combines both into one zero-fluff single-page observatory and arena designed to become a widely referenced daily destination across cryptography communities, X/Mastodon, Hacker News, and security research labs.

---

## 2. Goals & Non-Goals

### Goals
- **Trustless, Nothing-Up-My-Sleeve (NUMS) Challenges:** Every challenge public key $Q$ is deterministically derived from a League of Entropy `drand quicknet` beacon via transparent Hash-to-Curve. **No private key is ever generated or known by the site operator.**
- **Zero-Knowledge / Front-Run-Resistant Proofs:** Competitors prove they recovered discrete log $d$ by submitting a valid cryptographic signature over a canonical handle-bound message (`ecdlp.live|v1|<curve>|<round>|<handle>`). Private keys are never transmitted, preventing MITM stealing and enabling multi-place daily leaderboards.
- **Full Browser Verification:** Beacon fetching, BLS12-381 beacon verification, deterministic public key derivation, and signature verification all run natively in the browser (WebCrypto for NIST P-256 / P-384 / Ed25519 + SHA-256/384; Rust/WASM for `secp256k1`, `secp112r1`, small/mid curves, and BLS12-381) — and every submission is independently re-verified server-side in the Cloudflare Worker before writing to D1.
- **Instant First-Visit Hook:** Visitors can click a single button on `ecdlp-36` to watch a real Rust/WASM Pollard's rho solver break today's 36-bit public key live in their browser, sign their handle, verify locally, and claim a place on today's leaderboard within seconds.
- **Serious Speedrun & Canary Depth:** Provide `ecdlp-52` (~multi-minute standard CPU sprint; solved during launch verification by our bundled Rust CLI solver), `ecdlp-64` (multi-core/GPU daily sprint), `secp112r1` (standardized cluster challenge), and the four headline production canaries (`secp256k1`, `P-256`, `Ed25519/X25519`, `P-384`).
- **Historical Round Acceptance:** Anchor each daily drop to `00:00:00 UTC` via `drand quicknet`, while accepting valid proofs against *any* past daily round (scoring `verified_at - beacon_time`) so multi-day or multi-week cryptanalysis efforts are never invalidated at midnight.
- **Craft-First Cyber-Noir Aesthetic:** Built using customized `impeccable`, `emil-craft`, and `taste-skill` design skills aligned with the `encryptyourthoughts` aesthetic — obsidian ground, olive-slate panels, 1px hairlines, safety-lime functional accents, crisp `Space Grotesk` + `JetBrains Mono` (`tabular-nums`), and zero AI-slop templates.

### Non-Goals
- No user accounts, passwords, OAuth walls, or email collection — handles are self-asserted (`^[a-zA-Z0-9._-]{1,32}$`) and bound cryptographically inside the submitted signature.
- No custodial financial payouts or cryptocurrency prize smart contracts in v1 (though every proof is publicly verifiable and exportable for third-party bounties).
- No server-side private key generation or trusted-dealer key storage.

---

## 3. Target Personas

1. **Curious Engineer / First-Time Visitor:** Lands from social media or HN. Immediately sees the live canary status of Bitcoin (`secp256k1`), TLS (`P-256`), and Signal/SSH (`Ed25519/X25519`), clicks **Solve 36-bit in browser**, watches the Pollard's rho random walk collide, enters their handle, verifies locally, and submits to the daily board in <10 seconds.
2. **Daily Competitive Cryptanalyst / Speedrunner:** Returns around `00:00 UTC` with a custom Rust/C++/CUDA Pollard's rho / Kangaroo solver, fetches today's `drand` anchor via API or CLI, breaks `ecdlp-52` or `ecdlp-64`, and submits a signed proof to chase First Blood and All-Time Fastest records.
3. **Security Researcher / Skeptic / Journalist:** Inspects the exact `drand` BLS12-381 signature verification, audits the NUMS derivation counter, clicks **Re-verify** on any leaderboard entry directly in the browser, and links to `ecdlp.live` as a live public canary for 256-bit ECC health.

---

## 4. Functional Requirements

### FR-1: Live `drand quicknet` Beacon & Daily Anchor
- Fetch today's `00:00:00 UTC` anchor round from League of Entropy `drand quicknet` (`https://api.drand.sh/52db9ba70e0cc0f6eaf7803dd07447a1f5477735fd3f661792ba94600c84e971/public/<round>` with automatic fallback to `drand.cloudflare.com` and Worker proxy cache).
- Cryptographically verify `SHA-256(sig) == randomness` and the RFC 9380 BLS12-381 G1/G2 pairing signature inside the browser and display an explicit `DRAND VERIFIED` indicator with round number, UTC timestamp, randomness hex, and live countdown to the next `00:00 UTC` drop.
- Support switching to any historical daily date/round (back to launch anchor) to view past targets or submit multi-day solves.

### FR-2: 8-Curve Canary & Speedrun Matrix
Single-page primary scoreboard displaying all 8 curves grouped clearly by tier:

| Tier | Curve ID | Display Name | Field / Group Bits | Expected Rho Work | Signature Verification | Role |
|---|---|---|---:|---|---|---|
| Daily Playable | `ecdlp-36` | `ECDLP-36` | 36-bit prime | ~3.3 × 10⁵ ops | ECDSA-SHA256 (Rust/WASM) | 1-click in-browser Pollard's rho |
| Daily Playable | `ecdlp-52` | `ECDLP-52` | 52-bit prime | ~8.4 × 10⁷ ops | ECDSA-SHA256 (Rust/WASM) | Non-trivial daily CPU sprint |
| Daily Playable | `ecdlp-64` | `ECDLP-64` | 64-bit prime | ~5.4 × 10⁹ ops | ECDSA-SHA256 (Rust/WASM) | Multi-core / GPU daily sprint |
| Stepping Stone | `secp112r1` | `secp112r1` | 112-bit SECG | ~9.0 × 10¹⁶ ops | ECDSA-SHA256 (Rust/WASM) | Standardized cluster challenge |
| Production Canary | `secp256k1` | `secp256k1` (Bitcoin) | 256-bit SECG | ~2¹²⁸ ops | ECDSA-SHA256 (Rust/WASM) | Bitcoin / Ethereum canary |
| Production Canary | `p256` | `P-256` (`secp256r1`) | 256-bit NIST | ~2¹²⁸ ops | ECDSA-SHA256 (**WebCrypto**) | TLS / WebAuthn / Chrome canary |
| Production Canary | `ed25519` | `Ed25519 / X25519` | 255-bit Curve25519 | ~2¹²⁶ ops | Ed25519 (**WebCrypto** + WASM) | SSH / Signal / TLS key-exchange canary |
| Production Canary | `p384` | `P-384` (`secp384r1`) | 384-bit NIST | ~2¹⁹² ops | ECDSA-SHA384 (**WebCrypto**) | CNSA / Post-256 fallback canary |

For each curve, display:
- Curve ID, bit security, and real-world usage context.
- Today's status (`UNBROKEN`, or `BROKEN` with First Blood handle & fastest solve time).
- All-Time fastest confirmed break time and holder (`UNBROKEN` if never broken).
- Direct selection into the active challenge bench (with an immediate `Solve` trigger for `ecdlp-36`).

### FR-3: Deterministic Public Key Inspector
- Selecting any curve displays its derived public key $Q$ (compressed & uncompressed hex, plus birationally equivalent X25519 u-coordinate for `ed25519`), the exact try-and-increment counter, the canonical signing payload `ecdlp.live|v1|<curve>|<round>|<handle>`, and copyable JSON/CLI parameters.

### FR-4: One-Click In-Browser Pollard's Rho (`ecdlp-36`)
- Clicking **Solve 36-bit in browser** launches a non-blocking Web Worker running the Rust/WASM Pollard's rho distinguished-point solver.
- Streams real-time telemetry (iterations, ops/sec, distinguished points collected, elapsed ms, live trajectory coordinates) into an HTML5 canvas visualizing the random walk and exact birthday collision.
- On collision, recovers scalar $d$, verifies $d \cdot G = Q$, signs `ecdlp.live|v1|ecdlp-36|<round>|<handle>` locally in-browser, and pre-populates the Check → Submit form (never submitting without the user's explicit click!).

### FR-5: Two-Step Check → Submit Workflow & Server Verification
- **Step 1 — Check (Client-Side):** User enters handle + hex signature (or uses auto-populated signature from 36-bit browser solver). Clicking **Check signature** validates handle syntax, parses signature format (raw P1363 `r||s` or DER), verifies cryptographically in-browser using WebCrypto (for `p256`, `p384`, `ed25519`) or Rust/WASM (for `secp256k1`, `secp112r1`, `ecdlp-36/52/64`), and unlocks the **Submit proof** button only on cryptographic pass.
- **Step 2 — Submit (Server-Side Authoritative):** `POST /api/submissions` sends `{ curve, round, handle, signature }`. The Cloudflare Worker independently fetches/verifies the `drand` beacon, re-derives $Q$, verifies the signature cryptographically, computes `solve_ms = server_now_ms - beacon_time_ms`, rejects duplicates (`(curve, round, handle)` unique), persists to Cloudflare D1, and returns rank + First Blood / New All-Time Record badges.

### FR-6: Leaderboards & Client-Side Re-Verification
- **Daily Leaderboard:** Top 50 fastest solves for the selected UTC day (filterable by curve or all curves), highlighting First Blood (`#1`) and exact elapsed time from beacon release.
- **All-Time Curve Records:** Fastest confirmed break ever recorded per curve across all daily rounds.
- **In-Browser Audit:** Every leaderboard row includes a **Verify** button that re-checks the stored signature against the independently verified `drand` public key right inside the visitor's browser.

### FR-7: Bundled Rust Solver CLI (`ecdlp-solver`)
- Standalone high-performance multi-threaded Rust binary capable of fetching today's live `drand` round, deriving `Q`, running multi-threaded Montgomery-batched Pollard's rho with distinguished points, recovering $d$, signing the canonical payload for a user handle, and optionally submitting directly to `https://ecdlp.live/api/submissions`.
- Used during launch verification to legitimately break `ecdlp-52` and record the inaugural First Blood entry.

### FR-8: Brand Attribution & Transparency
- Footer includes a prominent, tasteful link to [cryptography.consulting](https://cryptography.consulting), a link to the open-source repository `grittygrease/ecdlp.live`, and a self-contained Protocol & Verification drawer explaining the math, NUMS derivation, and API endpoints.

---

## 5. Non-Functional Requirements

- **Performance:** Initial load < 1.5s on broadband; WASM module lazy-instantiated cleanly without blocking first paint; Web Worker keeps UI at 60fps during 36-bit solving.
- **Security & Integrity:** Server-side verification in Cloudflare Worker is mandatory and strictly equivalent to client-side verification; strict input validation & parameterized D1 SQL queries; rate-limiting/duplicate guards on `POST /api/submissions`; zero XSS via strict React text escaping; CSP headers compatible with WASM and `drand` APIs.
- **Responsiveness & Accessibility:** WCAG AA contrast (≥4.5:1), full keyboard navigation, zero horizontal overflow from `320px` to `1920px`, `prefers-reduced-motion` compliance.
- **Versioning & Release Discipline:** Semantic versioning (`v0.1.0`, `v0.2.0`, …, `v1.0.0`) tagged and pushed to `grittygrease/ecdlp.live` on each major milestone.
