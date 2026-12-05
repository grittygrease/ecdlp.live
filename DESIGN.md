# DESIGN.md — `ecdlp.live` Design System

**Visual World:** Cyber-Noir Cryptographic Observatory & Speedrun Telemetry Bench  
**Aesthetic Lineage:** `encryptyourthoughts` (obsidian stealth surfaces, tactical dark olive-slate undertones, high-vis safety-lime terminal signal) × high-precision aerospace/cryptanalysis instrumentation.  
**Active Skills:** `impeccable-ecdlp`, `emil-craft-ecdlp`, `taste-skill-ecdlp`.

## 1. Color Tokens

| Token | Hex | Role & Contrast Contract |
|---|---|---|
| `--bg-obsidian` | `#070809` | Primary page canvas (true deep obsidian) |
| `--bg-surface` | `#0D100F` | Primary panel surface (subtle dark tactical slate-olive tint) |
| `--bg-elevated` | `#141917` | Active rows, code wells, interactive bench cards |
| `--bg-hover` | `#1B221F` | Hover state for table rows and subtle controls |
| `--border-hairline` | `#232B27` | Primary 1px structural borders |
| `--border-strong` | `#36423C` | Active/focused borders and dividers |
| `--ink-primary` | `#EEF2ED` | Primary text (15.8:1 on obsidian) |
| `--ink-secondary` | `#9CA9A0` | Secondary labels & metadata (7.5:1 on obsidian) |
| `--ink-muted` | `#69776E` | Tertiary hints & timestamps (4.5:1 on obsidian) |
| `--signal-lime` | `#B8FF00` | Primary high-vis safety-lime CTA, verified beacon, valid proof (`#070809` ink on lime: 16.4:1) |
| `--signal-lime-dim` | `rgba(184, 255, 0, 0.12)` | Subtle verified surface wash |
| `--signal-amber` | `#F5A623` | Active computation, warning advisories, GPU/CPU difficulty tier indicator |
| `--signal-crimson` | `#FF3B3B` | Canary breached / invalid signature / verification error |
| `--signal-cyan` | `#38BDF8` | Historical round / WebCrypto native verification tag |

## 2. Typography

- **Display / UI:** `Space Grotesk` (weights 500, 600, 700), tight display tracking (`-0.025em` to `-0.03em`), never tighter than `-0.04em`.
- **Technical / Data:** `JetBrains Mono` (weights 400, 500, 600), strictly `font-variant-numeric: tabular-nums` on every numeric column, round index, countdown, and op-rate counter.
- **Scale:**
  - Page title / wordmark: `1.25rem`–`1.5rem` tight monospace/grotesk lockup in top telemetry bar; Hero telemetry headline `clamp(1.75rem, 3vw, 2.5rem)`.
  - Section headers: `1.0rem`–`1.125rem` medium-semibold (`Space Grotesk`), no kickers/eyebrows.
  - Table cells & cryptographic keys: `0.8125rem` (`13px`)–`0.875rem` (`14px`) with generous row padding (`12px–16px` vertical) so dense data breathes.

## 3. Layout & Geometry

- **Single unified rail:** `max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8`.
- **Sharp industrial radii:** `rounded-[2px]` for badges/inputs/code blocks, `rounded-[4px]` for primary panels and buttons.
- **Elevation declared once:** 1px hairline borders + discrete surface luminance steps — no mushy drop shadows over borders.
- **Above-the-fold information architecture:**
  1. **Top Telemetry Bar:** `ecdlp.live` wordmark, live `drand quicknet` daily anchor badge (round #, UTC date, live BLS12-381 browser verification status), countdown to next `00:00 UTC` drop, and protocol spec button.
  2. **Canary Status Strip & Split Arena:**
     - **Left / Main (8 cols on xl):** The 8-Curve ECDLP Canary & Speedrun Matrix (grouped cleanly into *Daily Playable Ladder* and *Production Canary Curves*), showing Curve, Field/Bits, Expected Rho Work, Today's Status / Fastest Time, All-Time Record, and direct action (`Solve in browser` for 36-bit, `Inspect & Submit` for all).
     - **Right / Active Bench (4 cols on xl):** Selected Curve Deep-Dive — derived NUMS public key $Q$ (with one-click copy & transparent derivation inspector), canonical message preview (`ecdlp.live|v1|<curve>|<round>|<handle>`), **In-Browser 36-bit Pollard's Rho Interactive Canvas + Button** (when 36-bit is active, or quick-jump button), and the two-step **Check → Submit** proof form.
  3. **Leaderboard & Verified Proof Ledger:** Tabbed Daily (for selected curve or all curves) + All-Time Curve Records + Live Audit Log where anyone can click `Re-verify` on any submitted proof right in their browser!
  4. **Footer:** Cryptographic transparency notes, Rust solver CLI instructions, GitHub link (`grittygrease/ecdlp.live`), and backlink to [cryptography.consulting](https://cryptography.consulting).

## 4. Motion System

- `--ease-out: cubic-bezier(0.23, 1, 0.32, 1)`
- Pressable controls: `transition: transform 150ms var(--ease-out), background-color 150ms ease, border-color 150ms ease;` + `active:scale-[0.97]`.
- Zero layout transition delay when switching curves or tabs.
- Live 60fps HTML5 `<canvas>` rendering real Pollard's rho random walk coordinates / distinguished-point collisions emitted by the Rust WASM worker.
