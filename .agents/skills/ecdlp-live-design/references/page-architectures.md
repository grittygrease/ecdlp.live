# Page Architectures & Visual Assets

Exact layout recipes for all 7 routes, interactive canvases, and share/preview renders.

## 1. Homepage (`/`, `max-w-[920px]`)
1. **Compact Hero (`pt-6 pb-4 sm:pt-7 sm:pb-5 space-y-2.5`):**
   - `<h1>`: `How fast can `***`you`***` break an elliptic curve?` (`clamp(1.65rem, 3.3vw, 2.3rem)`, `font-semibold`, `tracking-[-0.025em]`, `leading-[1.12]`, italic bold `#6D2222` *you*).
   - Meta whisper row (`text-[12.5px] text-[#574A45] flex flex-wrap gap-x-4`): readable UTC date (`font-medium text-[#1B1414]`) + `<CountdownWhisper />`.
2. **Primary Artifact:** `<CanaryMatrix />` immediately above the fold — zero marketing splash pushing the ladder down.
3. **Progressive Disclosure Ledger (`mt-9`):** Collapsed by default behind a single quiet `View verified proof ledger` `editorial-link` button (`ChevronDown`/`ChevronUp`). Expands `<LeaderboardPanel />` (lazy-loaded) with `Daily` / `All-time fastest` underline tabs, curve filter row, scaling note (`≤64b` fastest only; `>64b` all proofs), and `<ProofLedgerTable />` (cards on mobile `< sm`, borderless archival table on desktop `sm:`).

## 2. Per-Curve Detail (`/curve/:curveId`, `max-w-[920px]`)
Vertical flow (`space-y-5` / `space-y-7`) keeping the daily key and results first:
1. **Wayfinding & UTC Date Bar:** Left `← Back to leaderboard`; right `< Prev` / clickable `Calendar` native date picker / `Next >` + `Back to today` (if historical) or `<CountdownWhisper />`.
2. **Editorial Masthead:** Curve name (`text-[26px] sm:text-[32px] font-semibold`) + pigment `bandLabel`, followed by a single concise metadata line (`bits · sigScheme · specAlias · ~2^k ops`).
3. **Curve-Tinted `DailyPubKeyCard`:** Rounded `3px` band tinted with `pres.rowBg` and `pres.rowBorder` containing full untruncated compressed public key `Q` (`font-mono text-[15px] sm:text-[17px] [overflow-wrap:anywhere] select-all`), `Copy Q` button, `Verified locally` green check, and collapsed `Derivation & encoding` disclosure (RFC 9380 suite, DST, drand randomness, uncompressed `04||X||Y`, X/Y coordinates, or X25519 `u`).
4. **Instant Browser Cracker (`ecdlp-36` only):** `<RhoCanvas />` with clustered `Handle` input + primary `Run Pollard's rho` button. Canvas (`#FAF7F1` archival rag grid, dark ink walk dots, ochre landmarks, oxblood collision crosshair) stays collapsed until the user clicks Run.
5. **Verified Proofs & Historical Bar Chart:** `Daily` / `All-time` tabs + `<ProofLedgerTable />` + SVG bar chart (`#FAF7F1`, accent-colored bars) when ≥ 2 days have solves.
6. **Collapsed Shelves (`border-y border-[#1B1414]/12 divide-y`):** Closed by default to keep visual calm — `Solve in your browser` (on `ecdlp-52`), `Run Rust CLI solver` (`RustCliQuickstart` on 36/52/64b), and `Submit a signature manually` (local dry-run Check + Submit proof).

## 3. Verified Proof Certificate (`/proof/:proofId`, `max-w-[920px]`)
1. **Certificate Hero Card:** Tinted with `pres.rowBg`, `pres.rowBorder`, and `border-t-[4px]` top accent bar (`pres.accent`). Displays proof number + UTC date, `<handle> solved <curve>`, `Copy proof link` + `Download PNG card`, inset `#FAF7F1` official `Solve time` readout, independent client-side `Signature verified` + `Randomness verified` checks, `Copy share text`, and `Offline JSON bundle` download.
2. **1200×630 PNG Certificate Canvas (`shareCardCanvas.ts`):** Generates a downloadable editorial certificate card on `#F4EFE6` paper with `10px` top pigment bar, inner hairline frame (`36px` inset), `ECDLP LIVE` wordmark, solver summary + solve time box left, and `#1B1414` dark `CRYPTOGRAPHIC PROOF RECEIPT` monospace block right.
3. **Cryptographic Evidence Panel:** `#FAF7F1` `<dl>` grid (`grid-cols-1 md:grid-cols-2`) with signed payload, RFC 9380 suite, full public key `Q`, canonical signature, and offline Rust CLI verify command.

## 4. How It Works (`/how-it-works` & `/protocol`, `max-w-[920px]`)
Strict **3-section, zero-column** single-column editorial architecture separated by `border-b border-[#1B1414]/14 pb-10`:
1. **`#the-game`:** Watchful canary illustration (`mix-blend-multiply` with subtle horizontal edge feather mask) + `max-w-[66ch]` warm prose explaining the daily ladder, ECDLP, handle-bound signatures, and the verifiable-upper-bounds caveat.
2. **`#trust-model`:** 3 plain narrative subsections (`max-w-[66ch]`): drand + RFC 9380 keylessness, nonce rules & anti-malleability, offline verifiability.
3. **`#protocol`:** Full-width `overflow-x-auto` `<pre>` anchor formula (`whitespace-pre`, zero jagged wrapping), concise `max-w-[68ch]` wire-format bullets, full-width single-line horizontally scrollable `REST API` list (`GET` moss `#27543E`, `POST` oxblood `#6D2222`), and two collapsed `<details>` parameter tables.

## 5. Algorithms & Visual Deep Dive (`/algorithms`, `max-w-[1060px]`)
1. **Header** with anchor links (`Visual walkthrough`, `Algorithms`, `10-curve parameters`).
2. **`EcdlpTutorial` (3-stage interactive canvas):** Underline tabs (`Real curve (ℝ)`, `Finite grid (𝔽₉₇)`, `Pollard's rho (ρ)`), `lg:grid-cols-12` (`7` canvas + scrubber slider / `5` concise explanation + live math readout on `#FAF7F1`).
3. **Algorithms Survey Table:** Borderless archival hairline table (`border-t border-[#1B1414]/15 divide-y divide-[#1B1414]/10`), monospace `Time` (`#6D2222`) and `Memory`, plus source links to solver crates.
4. **10-Curve Parameters Table:** Dot-badged curve names, bit length, expected ops, signature scheme, and parameters / RFC 9380 suites.

## 6. drand Beacon History (`/history`, `max-w-[920px]`)
Header with `Verify all BLS` + `Export JSON` buttons, underline curve-filter tab strip (`All 10 curves` + each curve), and accordion UTC-day rows expanding into a `#FAF7F1` seed/BLS signature strip + derived public-key table with a dashed crimson `Production use line` divider above `Ed25519`.

## 7. Hall of Fame (`/hall-of-fame`, `max-w-[1280px]`)
10-column matrix (`overflow-x-auto rounded-[3px] border border-[#1B1414]/14 bg-[#FAF7F1]`) with sticky left `#` rank column, pigment `border-t-[4px]` column headers tinted with each curve's `rowBg`, and a vertical `border-l-[2px] border-dashed border-l-[#7F1226]` Production Use Line divider between `P-192` and `Ed25519`.

## 8. Open Graph Preview Image (`1200×630` PNG)
- Template lives at [og-preview.html](../resources/og-preview.html) and reproduces the exact live homepage: warm radial rag-paper ground (no boxed outer frame, no heavy oxblood left spine), `TelemetryHeader` with the 36-bulb incandescent `LIVE` sign and active `Leaderboard` underline, `Archivo` 600 hero headline, all 10 mineral-pigment tinted rows with logarithmic `Expected ops` meters (no thick left bars), and the full 1:1 `WatchfulCanary` perched centered on the continuous dashed `Production use line`.
- Always bump the `?v=N` cache-buster query string on `og-image.png` URLs in `web/index.html` and `web/public/llms-full.txt` whenever regenerating the PNG.
