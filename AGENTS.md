# `AGENTS.md`: `ecdlp.live` UI, Prose, Design & Release Standards

For academic papers, preprints, and field notes, load `~/.gemini/config/rules/editorial-paper-standards.md` and `~/.gemini/config/rules/scientific-pre-submission-gates.md`. Apply the project-specific standards below to all `ecdlp.live` UI copy, protocol specs, docs, `web/`, and `worker/` changes.

---

## 1. `ecdlp.live` Public Copy, Protocol Prose & Hygiene Invariants

- **Zero em-dashes** anywhere in `ecdlp.live` UI copy, protocol specs, docs, or release notes (use commas, colons, parentheses, or periods; en-dashes `–` are fine for numeric ranges).
- **Exact terminology:** write plain **`elliptic curve`** (never hyphenated `elliptic-curve`) and **`IRTF CFRG`** (never `IETF CFRG`).
- **Say-It-Once & Anti-AI-Tell bans:** no banned filler words (`delve`, `tapestry`, `paradigm`, `synergy`, `holistic`, `leverage` as verb, `landscape`, `robust`, `crucially`, `remarkably`, `interestingly`, `notably`, `importantly`, `dramatically`, `breakthrough`, `game-changing`, `groundbreaking`, `unprecedented`, `paves the way`, `opens the door`, `at the heart of`, `serves as`, `stands as`, `it is worth noting that`), no antithesis crutches (`"It is not X; it is Y."`), and no prose-table echoes. Run `antimirage audit-doc <file> --mode public --strict-taste` on edited docs/specs.
- **Public-site OpSec:** never publish upcoming blind conference targets, submission deadlines, unannounced sister sites, local filesystem paths, or private solver hostnames on `ecdlp.live` public pages or in this repository.
- **Mechanical protocol prose:** keep Clause 9 (Disclosure & Privacy Properties) strictly mechanical and neutral, describing protocol mechanics (method-free proofs, HTTP 202 quarantine, direct offline verification, optional `binding`) without recommending external institutions or reporting processes.

---

## 2. `ecdlp.live` Design, Timing & UI Invariants

Follow `.agents/skills/ecdlp-live-design/SKILL.md` whenever editing `web/` or `worker/` UI and docs:

- **Steady `920px` Spine:** `TelemetryHeader` and `Footer` stay locked to `max-w-[920px] px-5 sm:px-8` on every route. Only wide reference tables (`/algorithms` `1060px`) and scaling charts (`/history` `1280px`) break out symmetrically below `920px` editorial headers and controls. `/hall-of-fame` stays inside `920px` with uniform `w-[140px]` fixed columns.
- **Locked 6-Step Modular Type Scale:** use only `11px`, `12px` (`text-xs`), `14px` (`text-sm`), `16px` (`text-base`), `22px`, and `34px` (`28px` mobile H1). Ban off-scale or half-pixel sizes.
- **Hairlines & Surfaces:** use strictly 3 hairline opacities (`/12`, `/18`, `/24`, plus `hover:border-ink/35`) and booktabs (`border-t border-t-ink/24 border-b border-b-ink/12`). Use borderless `.ledger-specimen-row` mineral washes separated by `2px` rag-paper seams (`space-y-[2px]` / `border-t-[2px] border-paper`) rather than SaaS card boxes.
- **Wall-Clock Timing Display (`worker/src/durationFormat.ts`):** all public wall-clock `solveMs` readouts, tooltips, OG meta tags, Proof/Solver OG PNG cards, and notifications use `formatDurationMs` / `formatCompactDurationMs`, displaying `<1s` for all `ms < 1000` and `0.1s` tenths above 1 second while preserving exact `solveMs` in D1, API responses, tie-breaking, and offline audit bundles. Use `formatExactDurationMs` only for local non-network-jittered timings (self-reported `computeMs`, in-browser WASM timers, and private `/admin` audit views).
- **Native Math Glyphs:** render all superscripts and subscripts in JSX with `<Sup>`, `<Sub>`, `<Pow2>`, and `<FieldStar>` from `web/src/components/MathText.tsx`. Ban raw Unicode superscript/subscript digits (`¹²³⁰⁴⁵⁶⁷⁸⁹₁₂₀`) in component source so Archivo and IBM Plex Mono never hit mismatched system-font fallbacks.
- **Editorial Subtraction:** keep the homepage masthead calm with zero explanatory hero paragraphs and zero decorative SVGs behind H1s; keep `WatchfulCanary` strictly silent with zero hover/tap text; omit verification millisecond timings beside BLS/signature badges; omit `h-px w-12` chapter ornaments; never add theme-toggle chrome (Day/Night follows IP solar time with `?theme=day|night` QA override).
- **Mobile & Dual-Theme Proofreading:** every route must render with `0px` horizontal overflow at `390px` mobile and clean WCAG AA contrast in both `?theme=day` and `?theme=night`. Single-row underline tablists use `flex-nowrap overflow-x-auto`.

---

## 3. Git, Testing & Release Workflow

- **Branch & Deploy Flow:** iterate on `staging` and deploy to `staging.ecdlp.live` with `npm run deploy:staging` (uses content-addressed `build:web:fast` and spawns detached low-priority background verification via `scripts/test-cache.mjs`). Never deploy production (`main` / `ecdlp.live`) without explicit maintainer approval. When promoting to production, squash `staging` onto `main`, verify all 4 cached test tiers (`typecheck`, `fast`, `crypto-core`, `e2e-quarantine`; or use `npm run deploy:prod:rush` for urgent patches), ensure required Worker secrets (`TLOG_MLDSA_SEED_HEX`) are provisioned, regenerate OG previews if versions or ladders changed, and re-align `staging` onto `main`. Always follow `.agents/rules/database-preservation.md` on D1 updates/deploys.
- **Untracked & Secret Hygiene:** never commit `ops.bin`, `.backups/`, `.dev.vars*`, or `.agents/`.
- **Mandatory Pre-Completion Check:** grep edited files for banned vocabulary, em-dashes, `elliptic-curve`, `IETF CFRG`, `[PENDING]`, unannounced domains, blind conference names, and raw Unicode math digits; run `npm run typecheck` plus relevant Vitest tests (`worker/src/protocolAndHof.test.ts`).
