# `AGENTS.md`: Editorial, Design, and Release Standards for `ecdlp.live`

Apply these rules whenever drafting, revising, or reviewing any paper, preprint, README, protocol specification, benchmark note, or public web copy in this repository. When editing existing text or components, actively upgrade prose and layout drift rather than preserving legacy wording.

---

## 1. Title Architecture (Venue-Calibrated)

A strong cryptography or systems title names the mechanism and problem in **5–13 words** (47-paper top-venue corpus median: **8 words**, IQR **7–10**). It is never a table of contents.

### Six Proven Title Archetypes (Pick One Matched to Venue)
1. **Bare Object / Mechanism Declarative** (3–8 words, no colon): theory, cryptanalysis, and implementation venues.
   - *Models:* `The syzygy distinguisher`; `ECM on Graphics Cards`; `High-Order Galois Automorphisms for TNFS Linear Algebra`; `Strong Bounds for 3-Progressions`.
2. **Concrete Action / Impact Declarative** (7–11 words, no colon): cryptanalysis records, empirical systems, theory.
   - *Models:* `Breaking Rainbow Takes a Weekend on a Laptop`; `The First Practical Collision for 31-Step SHA-256`; `Good Quantum LDPC Codes with Linear Time Decoders`.
3. **Coined Nameplate : Crisp Value Clause** (5–12 words, colon): systems, applied security, and protocol artifacts (avoid in pure theory venues).
   - *Models:* `STIR: Reed-Solomon Proximity Testing with Fewer Queries`; `KyberSlash: Exploiting secret-dependent division timings in Kyber implementations`; `ecdlp.live: Daily Verifiable Elliptic Curve Discrete Logarithm Challenges`.
4. **Named-Method : Exact-Result** (9–13 words, one clean clause after colon): algorithmic cryptanalysis and complexity bounds.
   - *Models:* `Extended Tower Number Field Sieve: A New Complexity for the Medium Prime Case`; `Inert Index-NFS: A One-Sided Sieve for Discrete Logarithms in Even Extensions`.
5. **Memorable Idiom : Plain Technical Subtitle** (6–13 words, colon): applied security and hardware venues only, when the 2–4 word idiom maps literally to the mechanism.
   - *Models:* `Mining Your Ps and Qs: Detection of Widespread Weak Keys in Network Devices`; `Closing the Gap: Leakage Contracts for Processors with Transitions and Glitches`.
6. **Track-Prefixed SoK (`SoK:`)** (5–12 words, colon): mandatory prefix for Systematization of Knowledge submissions (`SoK: Dlog-based Distributed Key Generation`).

### Hard Bans on Titles
- **No `Main Phrase: A, B, and C` three-item section-list subtitles.**
- **No antithesis or newsletter phrasing:** never use `"X, Not Y"`, `"X Is Enough"`, `"Beyond X"`, `"Rethinking X"`, `"Demystifying X"`, `"Unleashing X"`, or rhetorical questions.
- **No stacked modifier chains** of 4+ adjectives/nouns before a head noun.
- **No raw math formulas or experiment counts** unless the single bound or record is the paper's sole identity (e.g., `31-Step SHA-256`).
- **Workshop before locking:** never freeze a manuscript title or abstract without explicit author review.

---

## 2. Abstract Structure (Venue-Calibrated)

Target **120–210 words in 1–2 plain paragraphs** (corpus medians: theory and cryptanalysis **149–158 words**, systems security **206 words**).
- **Hard bans:** **zero** bullet lists, **zero** inline bolding, **zero** footnotes, **zero** benchmark changelogs (keep the 2–3 headline numbers that carry the thesis), and **zero** formal-proof declaration tallies.
- **Four-beat order:**
  1. **Exact state of the art and barrier** (1–2 sentences, domain jargon, no textbook warmup).
  2. **Concrete mechanism or organizing axis** (1–2 sentences; for SoKs, state the sharp question and taxonomy axes).
  3. **Headline result** (exact asymptotic constant, matched-baseline speedup, or empirical rate).
  4. **Verification scope, heuristic condition, and boundary** (1 matter-of-fact sentence stating what is proved or measured and where the method stops).

---

## 3. Positive Craft Around the Core Novelty

Ban-lists remove crude AI tells; the positive habits below produce thoughtful, high-density prose modeled on working cryptographers and systems engineers.

### A. Sentence Composition, Rhythm & Density
- **One load-bearing idea per main clause:** keep parentheticals at **`<= 1.1` per 100 words**. Offload secondary caveats, file paths, parameter tuples, and alternate metrics to **tables, footnotes, or a dedicated follow-up sentence**.
- **No inline telemetry dumps:** outside tables and formal theorems, target **`<= 2.0` numerals per prose sentence**. Prose explains *why* a mechanism works; tables carry the full numeric ledger.
- **Anchor-and-Expand cadence:** target mean sentence length **20–27 words**, split prose sentences above **38 words**, and ensure **`>= 20%` of sentences in Introductions and Overviews are short anchors (`<= 15` words)** so core claims land cleanly.
- **Given-Before-New (topic-stress positioning):** place the known mathematical object or prior barrier in subject position and place the single new twist in the final stress position of the sentence.

### B. Thoughtfulness Around Novelties (Barrier -> Mechanism -> Consequence)
- **Make the reader feel the trap first:** before introducing a novel construction, spend one tight paragraph showing *precisely* why an intelligent expert gets stuck under standard methods.
- **Minimal concrete instance before full generality:** introduce any new algebraic or architectural mechanism on its smallest illuminating case (`n = 2`, a single vertex or edge, an 8-line code box, a single 4D slice) before generalizing.
- **Pre-theorem motivation and post-theorem interpretation:** never drop a bare theorem after a heading. Write 1–2 sentences before the statement explaining what fails without it, and 1–2 sentences after the proof translating the bound into geometric or operational meaning and naming where it stops.
- **Early visual anchor & notation table:** place Figure 1 or Table 1 (SOTA comparison or pipeline schematic) on Pages 1–3 with a **self-contained caption** stating setup and takeaway. If a paper introduces more than 6 non-standard symbols, include a compact Notation Table at the start of Section 2.
- **Structural hygiene:** use unified section-scoped numbering (`Theorem 3.2`, `Lemma 3.3`), start multi-step proofs with a one-sentence strategy plan, steelman competing baselines, place Related Work *after* informal theorems and contributions, and close on limits and open questions rather than a mechanical recap of the abstract.

---

## 4. Anti-AI-Tell Bans, Scientific Honesty & Double-Blind Hygiene

### Banned Vocabulary & Rhetorical Tics
Remove on sight unless used in their strict mathematical or statistical sense:
- `delve`, `tapestry`, `testament`, `paradigm`, `synergy`, `holistic`, `leverage` (verb), `landscape` (as filler), `robust` (outside statistics/protocols).
- `crucially`, `remarkably`, `interestingly`, `notably`, `importantly`, `dramatically`, `strikingly`, `profoundly`, `fundamentally`, `compellingly`.
- `breakthrough`, `game-changing`, `groundbreaking`, `unprecedented`, `airtight`, `unbeatable`, `slam-dunk`, `crown jewel`, `jaw-dropping`.
- `paves the way`, `opens the door`, `sheds light on`, `at the heart of`, `serves as`, `stands as`, `it is worth noting that`, `in recent years, X has witnessed...`.
- **Antithesis crutches:** ban `"Conventional wisdom holds X. We refute it."`, `"It is not X; it is Y."`, `"Not merely X, but also Y."` State what is true directly.
- **Em-dashes:** **zero** em-dashes anywhere in `ecdlp.live` UI copy, protocol specs, docs, or release notes (and at most one parenthetical dash per subsection in external papers). Use commas, colons, parentheses, or periods. En-dashes (`–`) are fine for numeric ranges.
- **Forced triads & throat-clearing:** do not pad lists to three items when one or two are exact; start Sentence 1 of every section with a concrete object, constraint, or claim.
- **Terminology precision:** write plain **`elliptic curve`** (never hyphenated `elliptic-curve` in prose or titles) and **`IRTF CFRG`** (never `IETF CFRG`). Never steal or overload an established mathematical term.

### Scientific Honesty & Double-Blind Hygiene
- **Claims match evidence:** tag modeled or projected numbers distinctly from measured end-to-end runs; report negative results and applicability ceilings plainly.
- **No proof-count inflation:** cite formal verification only for non-trivial algebraic or combinatorial theorems, never counts of trivial `omega`/`decide` arithmetic checks.
- **Double-blind & public-site hygiene:** blind submissions must use the venue's official blind class and contain zero author names, handles, repo URLs, local paths, live receipt IDs, or internal working labels. Never publish upcoming blind conference targets, submission deadlines, unannounced sister sites, local filesystem paths, or private solver hostnames on `ecdlp.live` public pages or in this repository.
- **Mechanical protocol prose:** keep Clause 9 (Disclosure & Privacy Properties) strictly mechanical and neutral, describing protocol mechanics (method-free proofs, HTTP 202 quarantine, direct offline verification, optional `binding`) without recommending external institutions or reporting processes.

---

## 5. Venue-Specific Paper Checklists

- **Cryptology theory & cryptanalysis (general):** Make the main body 100% self-contained without requiring appendices; include a 1-page Technical Overview before Section 2; state all smoothness and lattice heuristics explicitly; never conflate zero-alpha asymptotics with concrete key-size breaks.
- **Hardware & implementation security:** Respect page limits; steelman baselines (disclose thread-starvation or buffer-sizing confounds); isolate architectural claims with single-variable ablations; ship an exercisable artifact; zero `[PENDING]` cells.
- **Systems security:** Include a concrete Ethics & Responsible Disclosure section and an Open-Science Appendix; calibrate real-world exposure soberly without alarmism.
- **SoK tracks:** Prefix title with `SoK:`; lead with a falsifiable thesis, empirical audit, or unifying taxonomy rather than a chronological survey.
- **Theoretical CS / quantum theory:** State Theorem 1.1 and the exact prior barrier on Page 1; avoid coined system nameplates and colons in titles; include a non-specialist proof-idea overview.

---

## 6. `ecdlp.live` Design, Timing & UI Invariants

Follow the full design playbook in `.agents/skills/ecdlp-live-design/SKILL.md` whenever editing `web/` or `worker/` UI and docs:

- **Steady `920px` Spine:** `TelemetryHeader` and `Footer` stay locked to `max-w-[920px] px-5 sm:px-8` on every route. Only wide reference tables (`/algorithms` `1060px`) and scaling charts (`/history` `1280px`) break out symmetrically below `920px` editorial headers and controls. `/hall-of-fame` stays inside `920px` with uniform `w-[140px]` fixed columns.
- **Locked 6-Step Modular Type Scale:** use only `11px`, `12px` (`text-xs`), `14px` (`text-sm`), `16px` (`text-base`), `22px`, and `34px` (`28px` mobile H1). Ban off-scale or half-pixel sizes.
- **Hairlines & Surfaces:** use strictly 3 hairline opacities (`/12`, `/18`, `/24`, plus `hover:border-ink/35`) and booktabs (`border-t border-t-ink/24 border-b border-b-ink/12`). Use borderless `.ledger-specimen-row` mineral washes separated by `2px` rag-paper seams (`space-y-[2px]` / `border-t-[2px] border-paper`) rather than SaaS card boxes.
- **Wall-Clock Timing Display (`worker/src/durationFormat.ts`):** all public wall-clock `solveMs` readouts, tooltips, OG meta tags, Proof/Solver OG PNG cards, and notifications use `formatDurationMs` / `formatCompactDurationMs`, displaying `<1s` for all `ms < 1000` and `0.1s` tenths above 1 second while preserving exact `solveMs` in D1, API responses, tie-breaking, and offline audit bundles. Use `formatExactDurationMs` only for local non-network-jittered timings (self-reported `computeMs`, in-browser WASM timers, and private `/admin` audit views).
- **Native Math Glyphs:** render all superscripts and subscripts in JSX with `<Sup>`, `<Sub>`, `<Pow2>`, and `<FieldStar>` from `web/src/components/MathText.tsx`. Ban raw Unicode superscript/subscript digits (`¹²³⁰⁴⁵⁶⁷⁸⁹₁₂₀`) in component source so Archivo and IBM Plex Mono never hit mismatched system-font fallbacks.
- **Editorial Subtraction:** keep the homepage masthead calm with zero explanatory hero paragraphs and zero decorative SVGs behind H1s; keep `WatchfulCanary` strictly silent with zero hover/tap text; omit verification millisecond timings beside BLS/signature badges; omit `h-px w-12` chapter ornaments; never add theme-toggle chrome (Day/Night follows IP solar time with `?theme=day|night` QA override).
- **Mobile & Dual-Theme Proofreading:** every route must render with `0px` horizontal overflow at `390px` mobile and clean WCAG AA contrast in both `?theme=day` and `?theme=night`. Single-row underline tablists use `flex-nowrap overflow-x-auto`.

---

## 7. Git, Testing & Release Workflow

- **Branch & Deploy Flow:** iterate on `staging` and deploy to `staging.ecdlp.live` with `npm run deploy:staging` (uses content-addressed `build:web:fast` and spawns detached low-priority background verification via `scripts/test-cache.mjs`). Never deploy production (`main` / `ecdlp.live`) without explicit maintainer approval. When promoting to production, squash `staging` onto `main`, verify all 4 cached test tiers (`typecheck`, `fast`, `crypto-core`, `e2e-quarantine`; or use `npm run deploy:prod:rush` for urgent patches), ensure required Worker secrets (such as `TLOG_MLDSA_SEED_HEX`) are provisioned, regenerate OG previews if versions or ladders changed, and re-align `staging` onto `main`.
- **Untracked & Secret Hygiene:** never commit `ops.bin`, `.backups/`, `.dev.vars*`, or `.agents/`.
- **Mandatory Cleanup Pass:** before finishing any edit to prose, docs, specs, or components:
  1. Check paper/note titles (`<= 13` words, approved venue archetype, no `A, B, and C` subtitles, no antithesis phrasing) and abstracts (`<= 210` words, plain prose).
  2. Audit prose density in introductions and overviews (`20–27w` mean sentence length, `>= 20%` short anchors `<= 15w`, `<= 1.1` parentheticals/100w, `<= 2.0` numerals/prose sentence, Barrier -> Mechanism -> Consequence).
  3. Grep edited files for banned vocabulary, em-dashes, `elliptic-curve`, `IETF CFRG`, `[PENDING]`, unannounced domains, blind conference names, and raw Unicode math digits.
  4. Confirm every section opens with a direct claim or concrete object and run `npm run typecheck` plus relevant Vitest regression tests (`worker/src/protocolAndHof.test.ts`).
