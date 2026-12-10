# `AGENTS.md`: Editorial, Design, and Release Standards for `ecdlp.live`

Apply these rules whenever drafting, revising, or reviewing any paper, preprint, README, protocol specification, benchmark note, or public web copy in this repository. When editing existing text or components, clean up prose and layout drift rather than preserving legacy wording.

---

## 1. Title Architecture (Papers, Notes, and Reports)

A cryptography or systems title names the mechanism and the problem in **5–13 words** with quiet confidence. It is never a table of contents.

### Approved Structures (Pick One)
1. **Bare Task/Hardware Declarative** (5–9 words, no colon): best for implementation and record papers.
   - *Models:* `ECM on Graphics Cards`; `Cofactorization on Graphics Processing Units`; `Cache-Resident 4D Number Field Sieving on Apple Silicon`.
2. **Named-Method : Exact-Result** (9–13 words, one clean clause after the colon): best for a new algorithm or complexity bound.
   - *Models:* `Extended Tower Number Field Sieve: A New Complexity for the Medium Prime Case`; `Inert Index-NFS: A One-Sided Sieve for Discrete Logarithms in Even Extensions`.
3. **Phenomenon-in-Context** (7–12 words, no colon): best for structural analyses, barriers, or concrete security papers.
   - *Models:* `The Multiple Number Field Sieve for Medium and High Characteristic Finite Fields`; `Tricritical Phase Transitions and Peeling Mirages in Number Field Sieve Filtering`.
4. **Nameplate : Artifact** (6–10 words): best for deployed platforms, datasets, or protocols.
   - *Model:* `ecdlp.live: Daily Verifiable Elliptic Curve Discrete Logarithm Challenges`.

### Hard Bans on Titles
- **No `Main Phrase: A, B, and C` three-item subtitles.**
- **No antithesis or newsletter phrasing:** never use `"X, Not Y"`, `"X Is Enough"`, `"Beyond X"`, `"Rethinking X"`, `"Demystifying X"`, `"Unleashing X"`, or rhetorical questions (`"How Cheap Can...?"`, `"When X Breaks"`).
- **No stacked modifier chains** of 4+ adjectives/nouns before a head noun.
- **No formulas, experiment counts, or formal-proof lemma tallies** jammed into titles unless the constant itself is the sole identity of the paper.
- **Workshop before locking:** never freeze a manuscript title or abstract without explicit author review.

---

## 2. Abstract Structure

Keep abstracts to **140–210 words in 1–2 plain paragraphs**.
- **No bullet lists**, **no inline bolding**, **no footnotes**, **no benchmark changelogs** (pick the 2–3 headline numbers that carry the thesis), and **no formal-proof declaration tallies**.
- Follow a strict four-beat order:
  1. **State of the art and exact gap** (1–2 sentences, using standard field jargon).
  2. **New mechanism or architectural finding** (1–2 sentences, concrete and specific).
  3. **Headline result** (exact asymptotic constant or measured end-to-end number).
  4. **Verification scope and boundary** (1 matter-of-fact sentence stating what is verified and where the method stops).

---

## 3. Prose Craft & Anti-AI-Tell Rules

Write like a working cryptographer or systems engineer addressing peers: direct, dryly precise, technically dense where needed, and cleanly structured.

### Banned Vocabulary & Filler Transitions
Remove these words and phrases on sight unless used in their strict mathematical or statistical sense:
- `delve`, `tapestry`, `testament`, `paradigm`, `synergy`, `holistic`, `leverage` (verb), `landscape` (as filler), `robust` (outside statistics/protocols).
- `crucially`, `remarkably`, `interestingly`, `notably`, `importantly`, `dramatically`, `strikingly`, `profoundly`, `fundamentally`, `compellingly`.
- `breakthrough`, `game-changing`, `groundbreaking`, `unprecedented`, `airtight`, `unbeatable`, `slam-dunk`, `crown jewel`, `jaw-dropping`.
- `paves the way`, `opens the door`, `sheds light on`, `at the heart of`, `serves as`, `stands as`, `it is worth noting that`, `in recent years, X has witnessed...`.

### Banned Rhetorical Tics
- **Antithesis crutches:** ban `"Conventional wisdom holds X. We refute it."`, `"It is not X; it is Y."`, `"Not merely X, but also Y."` State what is true directly.
- **Em-dashes:** **zero** em-dashes anywhere in `ecdlp.live` UI copy, protocol specs, docs, or release notes (and at most one parenthetical dash per subsection in external papers). Use commas, parentheses, colons, or clean periods. En-dashes (`–`) are fine for numeric ranges.
- **Forced triads:** do not pad lists into three parallel adjectives or clauses when one or two are exact.
- **Throat-clearing openers:** start Sentence 1 of every section with the concrete mathematical object, system constraint, or claim.
- **Over-long sentences:** target mean sentence length `18–26` words. Split sentences above `40` words unless stating a formal theorem.
- **Terminology precision:** write plain **`elliptic curve`** (never hyphenated `elliptic-curve` in prose or titles) and **`IRTF CFRG`** (never `IETF CFRG`). Use exact domain terminology freely (`exTNFS`, `Schirokauer map`, `equation-order index`), define non-standard notation on first use, and keep modifier chains short.

---

## 4. Scientific Honesty & Double-Blind Hygiene

- **Claims match evidence:** tag modeled or projected numbers distinctly from measured end-to-end runs; report negative results and applicability limits plainly.
- **No proof-count inflation:** never cite counts of trivial `omega`/`decide` arithmetic checks as formal proof milestones. Mention formal verification only for non-trivial algebraic or combinatorial theorems.
- **Double-blind & public-site hygiene:** blind conference submissions must use the venue's official blind class and contain zero author names, handles, repo URLs, local paths, live receipt IDs, or internal working labels. Never publish upcoming blind conference targets, submission deadlines, unannounced sister sites, local filesystem paths, or private solver hostnames on `ecdlp.live` public pages or in this repository.
- **Mechanical protocol prose:** keep Clause 9 (Disclosure & Privacy Properties) strictly mechanical and neutral, describing protocol mechanics (method-free proofs, HTTP 202 quarantine, direct offline verification, optional `binding`) without recommending external institutions or reporting processes.

---

## 5. `ecdlp.live` Design & UI Invariants

Follow the full design playbook in `.agents/skills/ecdlp-live-design/SKILL.md` whenever editing `web/` or `worker/` UI and docs:

- **Steady `920px` Spine:** `TelemetryHeader` and `Footer` stay locked to `max-w-[920px] px-5 sm:px-8` on every route. Only wide reference tables (`/algorithms` `1060px`) and scaling charts (`/history` `1280px`) break out symmetrically below `920px` editorial headers and controls. `/hall-of-fame` stays inside `920px` with uniform `w-[140px]` fixed columns.
- **Locked 6-Step Modular Type Scale:** use only `11px`, `12px` (`text-xs`), `14px` (`text-sm`), `16px` (`text-base`), `22px`, and `34px` (`28px` mobile H1). Ban off-scale or half-pixel sizes.
- **Hairlines & Surfaces:** use strictly 3 hairline opacities (`/12`, `/18`, `/24`, plus `hover:border-ink/35`) and booktabs (`border-t border-t-ink/24 border-b border-b-ink/12`). Use borderless `.ledger-specimen-row` mineral washes separated by `2px` rag-paper seams (`space-y-[2px]` / `border-t-[2px] border-paper`) rather than SaaS card boxes.
- **Native Math Glyphs:** render all superscripts and subscripts in JSX with `<Sup>`, `<Sub>`, `<Pow2>`, and `<FieldStar>` from `web/src/components/MathText.tsx`. Ban raw Unicode superscript/subscript digits (`¹²³⁰⁴⁵⁶⁷⁸⁹₁₂₀`) in component source so Archivo and IBM Plex Mono never hit mismatched system-font fallbacks.
- **Editorial Subtraction:** keep the homepage masthead calm with zero explanatory hero paragraphs and zero decorative SVGs behind H1s; keep `WatchfulCanary` strictly silent with zero hover/tap text; omit verification millisecond timings beside BLS/signature badges; omit `h-px w-12` chapter ornaments; never add theme-toggle chrome (Day/Night follows IP solar time with `?theme=day|night` QA override).
- **Mobile & Dual-Theme Proofreading:** every route must render with `0px` horizontal overflow at `390px` mobile and clean WCAG AA contrast in both `?theme=day` and `?theme=night`. Single-row underline tablists use `flex-nowrap overflow-x-auto`.

---

## 6. Git, Testing & Release Workflow

- **Branch & Deploy Flow:** iterate on `staging` and deploy to `staging.ecdlp.live` with `npm run deploy:staging` (uses the content-addressed fast build path and spawns background verification via `scripts/test-cache.mjs`). Never deploy production (`main` / `ecdlp.live`) without explicit maintainer approval. When promoting to production, squash `staging` onto `main`, verify cached `typecheck + fast + crypto` tiers, regenerate OG previews if versions or ladders changed, and re-align `staging` onto `main`.
- **Untracked & Secret Hygiene:** never commit `ops.bin`, `.backups/`, `.dev.vars*`, or `.agents/`.
- **Mandatory Cleanup Pass:** before finishing any edit to prose, docs, specs, or components:
  1. Check paper/note titles (`<= 13` words, no `A, B, and C` subtitles, no antithesis phrasing) and abstracts (`<= 210` words, plain prose).
  2. Grep edited files for banned AI-tell vocabulary, em-dashes, `elliptic-curve`, `IETF CFRG`, unannounced domains, blind conference names, and raw Unicode math digits.
  3. Confirm every section opens with a direct claim or concrete object and run `npm run typecheck` plus relevant Vitest regression tests (`worker/src/protocolAndHof.test.ts`).
