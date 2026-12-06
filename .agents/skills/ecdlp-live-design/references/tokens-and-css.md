# Design Tokens, Mineral Palette, Typography & Motion CSS

Copy-exact Tailwind CSS v4 stylesheet and color system powering `ecdlp.live`.

## 1. Core Archival Palette

| Token | Hex / Value | Usage |
|---|---|---|
| Paper ground | `#F4EFE6` | Base warm rag-paper canvas |
| Paper lift | `#FAF7F1` | Elevated panels, inputs, code blocks, cards |
| Linen | `#EBE3D5` | Subtle hover washes, skeleton pulses, recessed code |
| Paper edge | `#ECE4D7` | Outer stop of the subtle fixed radial vignette |
| Primary ink | `#1B1414` | Headings, active nav, curve names, primary values |
| Secondary ink | `#524541` / `#4C3F3B` | Body prose, nav links, descriptions |
| Muted ink | `#574A45` / `#6D5D57` | Timestamps, column headers, hints (still >= 4.5:1 AA on `#F4EFE6`) |
| Hairline rule | `rgba(27, 20, 20, 0.12)` | Header/footer rules, panel borders, dividers |
| Strong rule | `rgba(27, 20, 20, 0.28)` | Editorial link underlines, input outlines |
| Signature accent (Oxblood) | `#6D2222` | Italic *you* hero emphasis, active nav underline, primary buttons, links, selection |
| Oxblood hover / deep | `#561919` / `#4F1818` | Primary button hover & shadow |
| Archival moss | `#27543E` | Verified states, `GET` method badges, positive proofs |
| Warm ochre | `#8A5A19` | Active computation, distinguished-point landmarks |
| Arterial crimson | `#A61C24` / `#7F1226` | Production Use Line (`#7F1226`), breached canary & error states (`#A61C24`, `#6B1018` banner) |
| Sign face matte black | `#171412` | Flat frameless `LIVE` incandescent bulb housing |

## 2. Typography Scale

- **Wordmark only:** `"Plus Jakarta Sans"`, weight `600` (`ECDLP` inside the header SVG).
- **Display & UI sans:** `"Archivo", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif`
  - Homepage H1: `text-[clamp(1.65rem,3.3vw,2.3rem)] font-semibold tracking-[-0.025em] leading-[1.12] text-[#1B1414]` with `<em className="italic font-bold text-[#6D2222] pr-0.5">you</em>`
  - Subpage H1: `text-2xl sm:text-[32px] font-semibold tracking-[-0.025em] text-[#1B1414] leading-[1.15]`
  - Section H2: `text-xl font-semibold tracking-[-0.02em] text-[#1B1414]`
  - Prose body: `text-[14.5px] leading-[1.7] text-[#4C3F3B] max-w-[66ch]`
- **Technical mono:** `"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace`
  - Always pair numeric values, timers, and exponents with `.tabular` (`font-variant-numeric: tabular-nums`).

## 3. Ten-Band Mineral-Pigment Difficulty Ladder (`CURVE_PRESENTATION`)

Every accent meets WCAG AA (>= 4.5:1) against its tinted paper surface. Rows use **full-surface tint + `1px` tinted hairline border + `rounded-[3px]`** (never thick colored left bars).

| ID | Label | Band | `accent` | `rowBg` | `rowBorder` | `log2Work` | Meter width |
|---|---|---|---|---|---|---:|---:|
| `ecdlp-36` | `ECDLP-36` | Warm-up | `#0C635C` | `rgba(12, 99, 92, 0.08)` | `rgba(12, 99, 92, 0.28)` | `18` | `9%` |
| `ecdlp-52` | `ECDLP-52` | Sprint | `#166B3A` | `rgba(22, 107, 58, 0.09)` | `rgba(22, 107, 58, 0.30)` | `26` | `14%` |
| `ecdlp-64` | `ECDLP-64` | Sprint | `#3F6914` | `rgba(63, 105, 20, 0.095)` | `rgba(63, 105, 20, 0.32)` | `32` | `17%` |
| `secp112r1` | `secp112r1` | Legacy | `#8A5B00` | `rgba(138, 91, 0, 0.105)` | `rgba(138, 91, 0, 0.34)` | `56` | `29%` |
| `p160` | `P-160` | Legacy | `#9E4008` | `rgba(158, 64, 8, 0.115)` | `rgba(158, 64, 8, 0.36)` | `80` | `42%` |
| `p192` | `P-192` | Legacy | `#9E2A14` | `rgba(158, 42, 20, 0.125)` | `rgba(158, 42, 20, 0.38)` | `96` | `50%` |
| `ed25519` | `Ed25519 / X25519` | Production | `#9E1622` | `rgba(158, 22, 34, 0.13)` | `rgba(158, 22, 34, 0.38)` | `126` | `66%` |
| `secp256k1` | `secp256k1` | Production | `#7F1226` | `rgba(127, 18, 38, 0.14)` | `rgba(127, 18, 38, 0.40)` | `128` | `67%` |
| `p256` | `P-256` | Production | `#64123C` | `rgba(100, 18, 60, 0.145)` | `rgba(100, 18, 60, 0.40)` | `128` | `67%` |
| `p384` | `P-384` | Production | `#441452` | `rgba(68, 20, 82, 0.155)` | `rgba(68, 20, 82, 0.42)` | `192` | `100%` |

Meter width formula: `Math.max(9, Math.round((log2Work / 192) * 100))`.

## 4. Complete Stylesheet (`web/src/index.css`)

```css
@import "tailwindcss";

@theme {
  --font-display: "Archivo", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif;
  --font-sans: "Archivo", "Helvetica Neue", ui-sans-serif, system-ui, sans-serif;
  --font-mono: "IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, monospace;

  --color-paper: #f4efe6;
  --color-paper-lift: #faf7f1;
  --color-linen: #ebe3d5;
  --color-ink: #1b1414;
  --color-ink-secondary: #524541;
  --color-ink-muted: #574a45;
  --color-oxblood: #6d2222;
  --color-oxblood-deep: #4f1818;
  --color-oxblood-lift: #7f2929;
  --color-moss: #27543e;
  --color-ochre: #8a5a19;
  --color-crimson: #a61c24;
}

:root {
  --bg-paper: #f4efe6;
  --bg-paper-lift: #faf7f1;
  --bg-linen: #ebe3d5;
  --ink-primary: #1b1414;
  --ink-secondary: #524541;
  --ink-muted: #574a45;
  --rule-hairline: rgba(27, 20, 20, 0.12);
  --rule-strong: rgba(27, 20, 20, 0.28);
  --accent-oxblood: #6d2222;
  --accent-oxblood-deep: #4f1818;
  --accent-moss: #27543e;
  --accent-ochre: #8a5a19;
  --accent-crimson: #a61c24;
  --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
  color-scheme: light;
}

html,
body {
  background-color: var(--bg-paper);
  background-image: radial-gradient(
    110% 75% at 50% 18%,
    #faf7f1 0%,
    #f4efe6 55%,
    #ece4d7 100%
  );
  background-attachment: fixed;
  color: var(--ink-primary);
  font-family: var(--font-sans);
  overflow-x: clip;
  min-height: 100%;
}

::selection {
  background-color: var(--accent-oxblood);
  color: var(--bg-paper);
}

input,
textarea {
  caret-color: var(--accent-oxblood);
}

:focus-visible {
  outline: 2px solid var(--accent-oxblood);
  outline-offset: 2px;
}

.tabular {
  font-variant-numeric: tabular-nums;
}

.pressable {
  transition:
    transform 160ms var(--ease-out),
    background-color 160ms ease,
    border-color 160ms ease,
    color 160ms ease,
    box-shadow 180ms ease;
}

.pressable:active:not(:disabled) {
  transform: scale(0.985);
}

.editorial-link {
  text-decoration: underline;
  text-decoration-color: rgba(27, 20, 20, 0.28);
  text-underline-offset: 0.28em;
  text-decoration-thickness: 1px;
  transition: color 150ms ease, text-decoration-color 150ms ease;
}

.editorial-link:hover {
  color: var(--accent-oxblood);
  text-decoration-color: var(--accent-oxblood);
}

.metric-dotted {
  text-decoration: underline;
  text-decoration-style: dotted;
  text-decoration-color: rgba(27, 20, 20, 0.36);
  text-underline-offset: 0.28em;
  cursor: help;
}

@keyframes subtle-enter {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}

.animate-reveal {
  animation: subtle-enter 280ms var(--ease-out) both;
}

/* Incandescent LIVE tungsten lamps — prime-number periods prevent mechanical sync */
@keyframes tungsten-blink-a {
  0%, 70%, 76%, 100% { opacity: 1; }
  71.5% { opacity: 0.62; }
  73% { opacity: 0.92; }
  74.5% { opacity: 0.56; }
}
@keyframes tungsten-blink-b {
  0%, 36%, 42%, 100% { opacity: 1; }
  37.8% { opacity: 0.64; }
  39.2% { opacity: 0.94; }
  40.5% { opacity: 0.72; }
}
@keyframes tungsten-blink-c {
  0%, 54%, 59%, 84%, 88%, 100% { opacity: 1; }
  56% { opacity: 0.68; }
  85.5% { opacity: 0.54; }
  86.8% { opacity: 0.88; }
}
@keyframes tungsten-breathe {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.9; }
}

.tungsten-blink-a { animation: tungsten-blink-a 9.7s cubic-bezier(0.37, 0, 0.63, 1) infinite; }
.tungsten-blink-b { animation: tungsten-blink-b 13.1s cubic-bezier(0.37, 0, 0.63, 1) infinite 2.3s; }
.tungsten-blink-c { animation: tungsten-blink-c 17.3s cubic-bezier(0.37, 0, 0.63, 1) infinite 4.1s; }
.tungsten-breathe-1 { animation: tungsten-breathe 5.3s ease-in-out infinite; }
.tungsten-breathe-2 { animation: tungsten-breathe 7.1s ease-in-out infinite 2.4s; }

/* Watchful canary — toes stay anchored at y=46; torso, head, and tail move gently */
@keyframes canary-breathe {
  0%, 100% { transform: translateY(0) scaleY(1); }
  50% { transform: translateY(-0.28px) scaleY(1.016); }
}
@keyframes canary-head-tilt {
  0%, 68%, 100% { transform: rotate(0deg); }
  74%, 81% { transform: rotate(-3.1deg); }
  86%, 90% { transform: rotate(1.6deg); }
}
@keyframes canary-tail-flick {
  0%, 78%, 100% { transform: rotate(0deg); }
  82% { transform: rotate(-2.5deg); }
  87% { transform: rotate(0.6deg); }
}

.canary-torso {
  transform-box: view-box;
  transform-origin: 58px 40.5px;
  animation: canary-breathe 4.2s ease-in-out infinite;
}
.canary-head {
  transform-box: view-box;
  transform-origin: 65px 21px;
  animation: canary-head-tilt 11.4s cubic-bezier(0.23, 1, 0.32, 1) infinite;
}
.canary-tail {
  transform-box: view-box;
  transform-origin: 41px 38px;
  animation: canary-tail-flick 8.7s cubic-bezier(0.23, 1, 0.32, 1) infinite;
}

* {
  scrollbar-width: thin;
  scrollbar-color: rgba(27, 20, 20, 0.2) transparent;
}
*::-webkit-scrollbar { width: 7px; height: 7px; }
*::-webkit-scrollbar-track { background: transparent; }
*::-webkit-scrollbar-thumb { background: rgba(27, 20, 20, 0.2); border-radius: 999px; }
*::-webkit-scrollbar-thumb:hover { background: rgba(109, 34, 34, 0.45); }

@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
  }
  .marquee-bulb { animation: none !important; opacity: 1 !important; }
  .canary-torso, .canary-head, .canary-tail { animation: none !important; transform: none !important; }
}
```
