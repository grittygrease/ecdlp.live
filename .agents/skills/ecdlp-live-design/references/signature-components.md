# Signature Components (Copy-Exact Blueprints)

Complete implementation specs for the distinctive components that define `ecdlp.live`.

---

## 1. `TelemetryHeader` — Sticky Chrome + 36-Bulb Incandescent `ECDLP LIVE` Wordmark

- **Container:** `sticky top-0 z-30 w-full bg-[#F4EFE6]/95 backdrop-blur-sm border-b border-[#1B1414]/12`
- **Inner rail (always pinned to `920px`):** `mx-auto max-w-[920px] flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2.5 sm:py-0 sm:h-15 px-5 sm:px-8`
- **Nav links (5 items):** `Leaderboard` (`/` — stays active on `/curve/*` and `/proof/*`), `How it works` (`/how-it-works`), `Algorithms` (`/algorithms`), `History` (`/history`), `Hall of Fame` (`/hall-of-fame`).
  - Active class: `text-[#1B1414] font-semibold underline underline-offset-[5px] decoration-[1.5px] decoration-[#6D2222]`
  - Inactive class: `text-[#524541] hover:text-[#1B1414]`
  - Text sizing: `text-[12px] sm:text-[13.5px]`, gap `gap-x-3 sm:gap-x-5`

### Wordmark SVG Spec
- `viewBox="0 16 1134 196"`, rendered at `h-[24px] sm:h-[27px] w-auto block`
- **Left word (`ECDLP`):** `Plus Jakarta Sans` weight `600`, `fontSize="184"`, `letterSpacing="2"`, `fill="#1B1414"`, `x="6" y="179"`, optical kerning `<tspan>`: `E<tspan dx="1">C</tspan><tspan dx="2">D</tspan><tspan dx="1">L</tspan><tspan dx="-3">P</tspan>` (no dot before `LIVE`).
- **Right sign housing:** Flat matte dark `<rect x="668" y="26" width="460" height="176" rx="4" fill="#171412" />` — zero frame, zero brass bezel, zero border.
- **36 incandescent glass bulbs:** `BULB_ORIGIN_X = 704` (`668 + 36`), `BULB_R = 11.3`.

```ts
const LIVE_BULBS = [
  // L (7 bulbs)
  { x: 0, y: 58, b: 0.99, w: 0 },
  { x: 0, y: 86, b: 0.91, w: 1, cls: "tungsten-breathe-2" },
  { x: 0, y: 114, b: 1.0, w: 0 },
  { x: 0, y: 142, b: 0.95, w: 0 },
  { x: 0, y: 170, b: 0.98, w: 0 },
  { x: 26, y: 170, b: 0.88, w: 1 },
  { x: 52, y: 170, b: 0.95, w: 0, cls: "tungsten-blink-c" },
  // I (9 bulbs, serifed 3-wide)
  { x: 104, y: 58, b: 0.93, w: 1 },
  { x: 130, y: 58, b: 1.0, w: 0, cls: "tungsten-breathe-1" },
  { x: 156, y: 58, b: 0.96, w: 0 },
  { x: 130, y: 86, b: 0.97, w: 0 },
  { x: 130, y: 114, b: 0.9, w: 1 },
  { x: 130, y: 142, b: 0.99, w: 0 },
  { x: 104, y: 170, b: 0.95, w: 0 },
  { x: 130, y: 170, b: 0.98, w: 0, cls: "tungsten-breathe-2" },
  { x: 156, y: 170, b: 0.89, w: 1 },
  // V (9 bulbs, symmetrical taper)
  { x: 208, y: 58, b: 0.97, w: 0 },
  { x: 208, y: 86, b: 0.92, w: 1 },
  { x: 221, y: 114, b: 0.99, w: 0, cls: "tungsten-breathe-1" },
  { x: 233, y: 142, b: 0.94, w: 0 },
  { x: 246, y: 170, b: 1.0, w: 0 },
  { x: 259, y: 142, b: 0.9, w: 1 },
  { x: 271, y: 114, b: 0.97, w: 0 },
  { x: 284, y: 86, b: 0.86, w: 1, cls: "tungsten-blink-a" },
  { x: 284, y: 58, b: 0.96, w: 0 },
  // E (11 bulbs)
  { x: 336, y: 58, b: 0.98, w: 0 },
  { x: 362, y: 58, b: 0.92, w: 1, cls: "tungsten-breathe-1" },
  { x: 388, y: 58, b: 0.99, w: 0, cls: "tungsten-blink-b" },
  { x: 336, y: 86, b: 0.95, w: 0 },
  { x: 336, y: 114, b: 1.0, w: 0 },
  { x: 362, y: 114, b: 0.94, w: 0 },
  { x: 384, y: 114, b: 0.88, w: 1 },
  { x: 336, y: 142, b: 0.96, w: 0 },
  { x: 336, y: 170, b: 0.99, w: 0, cls: "tungsten-breathe-2" },
  { x: 362, y: 170, b: 0.91, w: 1 },
  { x: 388, y: 170, b: 0.97, w: 0 },
];
```

Each bulb layers (bottom to top) using 4 radial gradients (`ecdlp-spill`, `ecdlp-glass`, `ecdlp-glass-warm`, `ecdlp-core`):
1. Unlit socket shadow (`cx, cy + 0.8`, `r + 0.85`, `#080605`, `opacity: 0.82`) + unlit amber glass base (`#451C06`) — keeps bulb grounded during subtle filament dips.
2. Animated `<g className={cn("marquee-bulb", bulb.cls)}>`:
   - Amber light spill halo (`r * 2.15`, `url(#ecdlp-spill)`, `opacity: 0.64 * b`)
   - Translucent glass envelope (`r`, `url(#ecdlp-glass)` or `url(#ecdlp-glass-warm)` when `w === 1`)
   - Filament support leads (`stroke="#722F0A"`, `strokeWidth="0.95"`, `strokeOpacity="0.52"`)
   - Hot tungsten core aura (`cy - r * 0.1`, `r * 0.68`, `url(#ecdlp-core)`)
   - Dual-stroke coiled filament arch (warm outer `#FFEBA8` `2.3px` + white-hot inner `#FFFFFF` `1.35px`)
   - Upper-left rotated specular reflection ellipse (`rx=r*0.25`, `ry=r*0.14`, `rotate(-34)`, `#FFFFFF`, `0.68`)
   - Lower-right internal glass wall rim bounce (`#FACA7A`, `0.95px`, `0.38`)

Exact radial gradient stops are also embedded verbatim in [og-preview.html](../resources/og-preview.html).

---

## 2. `WatchfulCanary` — 3-Layer Perched Songbird on Continuous Dashed Wire

The bird and the dashed `Production use line` share **one single outer `<svg width="100%" height="58" overflow="visible">`** so the wire (`y = 46`) and toes never drift apart at any viewport width:

1. **Layer 1 (behind wire):** Nested `<svg x="50%" y="0" width="120" height="58" viewBox="0 0 120 58" overflow="visible"><g transform="translate(-56, 0)">` containing:
   - `.canary-tail` forked tail (`M 38.5 36.2 L 13.8 54.8 L 18.2 55.2 L 22.8 52.4 L 20.8 55.8 L 24.6 55.0 L 45.8 41.0 Z`, gradient `#662020 -> #8D443B`) + highlight & shadow quill strokes.
   - Two rear hallux toes curling behind `y = 46`: `M 55.2 44.9 C 52.7 44.8, 50.8 45.8, 50.4 47.4` and `M 66.8 44.9 C 64.3 44.8, 62.4 45.8, 62.0 47.4` (`#221917`, `1.05px`).
2. **Layer 2 (continuous wire):** `<line x1="0" y1="46" x2="100%" y2="46" stroke={ruleStroke} strokeWidth="2" strokeDasharray="7 5.2" strokeLinecap="round" />` (`#7F1226` intact; `#A61C24` breached).
3. **Layer 3 (in front of wire):** Second nested `<svg x="50%" y="0" width="120" height="58" viewBox="0 0 120 58" overflow="visible"><g transform="translate(-56, 0)">`:
   - Anchored stationary legs + 3 curved gripping anterior toes per foot wrapping over `y = 46` (outside `.canary-torso` so toes never lift off the wire while breathing).
   - `.canary-torso`: plump oxblood-to-cream breast (`#762624 -> #8E3D37 -> #CCA08F -> #EFE6D8`), pale cream lower belly (`#F2E9DC`), feathered tibial cuffs, folded dark oxblood wing (`#782825 -> #4A1414`) with vintage cream wingbar (`#EFE6D8`) and feather quills.
   - `.canary-head`: crown gradient (`#8B3530 -> #6D2222 -> #4F1717`), conical dark songbird beak (`#4F423E -> #1B1414`), and natural eye (`cx="75.2" cy="14.9" r="1.95"`).
   - **Cursor-tracking eye (zero React re-renders):** `mousemove` listener throttled via `requestAnimationFrame` + cached `DOMRect` (invalidated on `scroll`/`resize`) shifts `pupilRef` (`±0.62px`) and `glintRef` (`±0.31px`) via direct `setAttribute`, disabled when `breached` or `prefers-reduced-motion: reduce`.
   - **Natural blink:** Random interval `4800 + Math.random() * 4600` ms swaps eye circle for closed curved lid `M 73.3 15.0 Q 75.2 15.9 77.1 15.0` for `135ms`.
   - **Breached state (`breached = true`):** Inverted crimson silhouette (`transform="translate(52, 62) rotate(172)"`, `#A61C24` fill, `X` eye in `#FAF7F1`).

All verbatim SVG paths and gradient stops are preserved in [og-preview.html](../resources/og-preview.html) and `web/src/components/WatchfulCanary.tsx`.

---

## 3. `CanaryMatrix` — 10-Row Vertical Ladder & Logarithmic Meters

- **Column headers (desktop `sm:`):** `grid-cols-[minmax(0,1fr)_168px_206px] gap-x-4 px-4 pb-1 text-xs font-medium text-[#574A45]` aligned flush with row `px-4` padding:
  - Col 1: `Curve`
  - Col 2: `<span className="metric-dotted">Expected ops</span>`
  - Col 3: `<span className="metric-dotted text-right justify-self-end pr-6">All-time best</span>`
- **Row link anatomy:**
  - `block sm:grid sm:grid-cols-[minmax(0,1fr)_168px_206px] sm:items-center gap-x-4 rounded-[3px] border py-3 px-4 transition-colors duration-150 hover:brightness-[0.97]`
  - Inline `style={{ backgroundColor: p.rowBg, borderColor: p.rowBorder }}`
  - Spacing between rows: `<ul className="space-y-1.5">`
  - Col 1: Mono `15px` semibold `curveName` + `11.5px` pigment `bandLabel` + optional `md:inline` muted `· specAlias` + `13px` `#4C3F3B` `useCase` (on mobile `< sm`, compact `p.rhoShort ops` aligns top-right of Col 1 and `mobileSummary` prevents mid-word wrapping).
  - Col 2 (desktop): `role="meter"` track `h-[6px] rounded-full bg-[#1B1414]/12` with pigment bar `width: ${logWidthPct}%` + `w-11 text-right font-mono text-xs font-semibold tabular` (`2¹⁸`..`2¹⁹²`).
  - Col 3: All-time best solve time (`font-mono text-[13.5px] font-semibold tabular`) + `handle · utcDate`, or `No verified solution` (`text-xs font-medium text-[#524541]`), followed by `ArrowRight` (`h-3.5 w-3.5 group-hover:translate-x-0.5`).
- **Production Use Line separator (between row 6 `P-192` and row 7 `Ed25519`):**
  - `flex items-end gap-3 pt-2 pb-1.5`
  - Left label: `text-xs font-semibold mb-[6px] shrink-0 leading-none` in `#7F1226` (`#A61C24` if breached): `Production use line` (sentence case).
  - Right/center: `<div className="flex-1 min-w-[116px]"><WatchfulCanary /></div>`.

---

## 4. Core UI Primitives

### `Button` (`web/src/components/ui/button.tsx`)
Base: `pressable inline-flex items-center justify-center gap-2 whitespace-nowrap font-medium rounded-[3px] text-sm cursor-pointer disabled:pointer-events-none disabled:opacity-40 select-none shrink-0`

| Variant | Classes |
|---|---|
| `primary` | `bg-[#6D2222] text-[#F4EFE6] hover:bg-[#561919] hover:-translate-y-[1px] hover:shadow-[0_8px_22px_rgba(79,24,24,0.18)] border border-[#6D2222]` |
| `secondary` | `bg-[#FAF7F1] text-[#1B1414] border border-[#1B1414]/20 hover:border-[#6D2222]/55 hover:text-[#6D2222]` |
| `outline` | `bg-transparent text-[#1B1414] border border-[#1B1414]/18 hover:bg-[#EBE3D5]/70 hover:border-[#1B1414]/35` |
| `ghost` | `bg-transparent text-[#5E504C] border border-transparent hover:bg-[#EBE3D5]/65 hover:text-[#1B1414]` |
| `danger` | `bg-[#A61C1C]/10 text-[#A61C1C] border border-[#A61C1C]/35 hover:bg-[#A61C1C]/18` |

Sizes: `sm` (`h-8 px-3 text-xs`), `md` (`h-9 px-4 text-sm`), `lg` (`h-11 px-5 text-sm`), `icon` (`h-8 w-8 p-0`).

### `CanaryBreachedBanner`
Full-bleed alert above `TelemetryHeader` when any curve below the Production Use Line has a verified signature: `bg-[#6B1018] text-[#F4EFE6] border-b-2 border-[#3E080D]`, inner `max-w-[1060px] px-5 py-3.5 sm:px-8`, with `Inspect proof` outline action and crisp `#FAF7F1` `Download verification bundle` button.

### `CountdownWhisper`
Isolated 1 Hz client timer component (`font-mono tabular`) so 1-second ticks never re-render parent page trees.

### `Footer`
`mt-20`, inner pinned `mx-auto max-w-[920px] border-t border-[#1B1414]/12 px-5 py-7 sm:px-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2 text-xs text-[#574A45]`: left `Built by cryptography.consulting` (`editorial-link text-[#6D2222] font-medium`), right `Protocol` + `GitHub`.
