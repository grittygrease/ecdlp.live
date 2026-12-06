# Design Invariants, Anti-Slop Bans & Verification Gate

Non-negotiable rules that preserve the visual restraint and engineering credibility of `ecdlp.live`.

## 1. Hard Anti-Slop Bans

- **No cyberpunk / hacker-terminal clichés:** Never use dark-mode neon green/yellow (`#B8FF00`), glowing neon borders, scanlines, or matrix grids.
- **No thick colored left-border accent stripes** on ladder rows or cards; use full-surface low-alpha mineral tints (`rowBg`) with crisp `1px` tinted hairlines (`rowBorder`) and `rounded-[3px]`.
- **No card-in-card nesting or boxy dashboard grids:** Rely on negative space, open paper, and gossamer `1px` horizontal rules (`rgba(27,20,20,0.12)`).
- **No pill/badge soup on the homepage:** Keep curve rows clean (`curveName` + `bandLabel` + `useCase` + log₂ meter + `All-time best`). Tuck cryptographic suite IDs, DSTs, and wire encodings behind `/curve/:id` and collapsed disclosures.
- **No decorative uppercase eyebrows, section numbers (`01 /`), glassmorphism, emoji UI icons, or `rounded-2xl` consumer bubbles.** Architectural radii stay `2px–4px` (`rounded-[2px]` / `rounded-[3px]`), except pill progress tracks (`rounded-full`).
- **No multi-column wrapping hacks for code or API specs:** Use full-width single-column blocks with `overflow-x-auto` and `whitespace-pre` / `whitespace-nowrap` so endpoints and formulas never break mid-token.
- **No `transition: all` or `ease-in`:** Always animate explicit properties using `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`. High-frequency tab/filter switches use `0ms` layout animation.

## 2. Worst-Case Cryptographic Data & Accessibility Hardening

| Surface | Requirement |
|---|---|
| Long hex keys / signatures (up to 194 hex chars) | `[overflow-wrap:anywhere] select-all` in full-detail views; `middleTruncate()` in compact tables; `shrink-0` on Copy buttons; `min-w-0` on flex/grid parents |
| Numeric readouts (timers, ops, dates, exponents) | Always `.tabular` (`font-variant-numeric: tabular-nums`) so ticking counters and aligned columns never jitter |
| Color contrast | Every foreground ink and mineral pigment accent meets WCAG AA (>= 4.5:1) against `#F4EFE6` / `#FAF7F1` and its tinted `rowBg` |
| Touch targets & focus | Minimum `36px` (`min-h-[36px]`) touch height on interactive mobile controls; `2px solid #6D2222` `:focus-visible` outline |
| Reduced motion | Global `@media (prefers-reduced-motion: reduce)` freezes tungsten flicker, canary breathing/head-tilt/tail-flick, and disables JS eye-tracking + blink timers |
| Tick isolation | Live 1 Hz countdown (`CountdownWhisper`) lives in a leaf component so ticks never re-render parent layouts |
| Chrome stability | `TelemetryHeader` and `Footer` remain pinned at `max-w-[920px]` across every route |

## 3. Browser Visual Verification Gate

Before shipping any design or layout change, verify the rendered pages in a real browser at both **desktop (`1440×900`)** and **mobile (`390×844`)**:

1. **Zero horizontal page overflow:** `document.documentElement.scrollWidth <= window.innerWidth` on every route (horizontal scrolling is permitted only inside deliberate `overflow-x-auto` tables and `<pre>` blocks).
2. **Header & edge alignment:** Wordmark, hero heading, column headers (`px-4`), ladder rows, and footer share exact left/right rail alignment on `920px`.
3. **Typography loaded:** Confirm `Plus Jakarta Sans` (600), `Archivo`, and `IBM Plex Mono` are loaded (`document.fonts`) with zero fallback flash.
4. **Signature visual integrity:**
   - All 36 tungsten bulbs inside `#171412` `LIVE` render crisply with no clipped glow or border artifact.
   - `WatchfulCanary` toes grip directly over the continuous dashed `Production use line` at `y = 46`, forked tail behind it, with clean clearance above `Ed25519 / X25519`.
5. **Runtime hygiene:** `0` console errors, `0` failed network/asset requests (including fresh navigation to lazy routes like `/algorithms` and `/how-it-works`).
6. **OG Preview check:** When `og-image.png` changes, inspect the exact `1200×630` rendered PNG visually and verify `og:image` / `twitter:image` URLs carry the updated `?v=N` cache-buster.
