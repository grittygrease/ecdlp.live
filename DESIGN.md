# DESIGN.md — `ecdlp.live` Design System (`v2.0.0`)

**Visual World:** Minimalist Cryptographic Almanac & Doomsday Canary  
**Aesthetic Lineage:** [`cryptography.consulting`](https://cryptography.consulting) (deep oxblood `#6D2222`, warm archival cream `#F4EFE6`, `Oswald` + `Archivo` editorial restraint, zero boxiness) × [`encryptyourthoughts.com`](https://encryptyourthoughts.com) (gallery-wall negative space, deadpan quiet voice, subtle unsettling panopticon/canary whimsy).  
**Active Skill:** `impeccable-ecdlp` (derived from `pbakaus/impeccable`).

---

## 1. Color Tokens

| Token | Hex | Role & Contrast Contract |
|---|---|---|
| `--bg-paper` | `#F4EFE6` | Primary archival rag-paper canvas (warm cream derived from `cryptography.consulting`'s `#F2ECE1`) |
| `--bg-paper-lift` | `#FAF7F1` | Subtle central studio highlight & clean modal/canvas ground |
| `--bg-linen` | `#EBE3D5` | Quiet row hover wash & recessed well (never framed in thick borders) |
| `--ink-primary` | `#1B1414` | Dried-ink espresso primary text (`15.6:1` on paper) |
| `--ink-secondary` | `#5E504C` | Quiet warm umber secondary copy & labels (`6.8:1` on paper) |
| `--ink-muted` | `#84736D` | Tertiary metadata, timestamps, subtle whispers (`4.5:1` on paper) |
| `--rule-hairline` | `rgba(27, 20, 20, 0.12)` | Horizontal editorial rules separating rows — never boxed card grids |
| `--rule-strong` | `rgba(27, 20, 20, 0.28)` | Active underlines, input baselines, focused edges |
| `--accent-oxblood` | `#6D2222` | Signature verdict display, primary buttons, active curve trace (`#F4EFE6` ink on oxblood: `9.1:1`) |
| `--accent-oxblood-deep` | `#4F1818` | Button hover / deep emphasis & canary crisis ground |
| `--accent-moss` | `#27543E` | Quiet verified / solved archival green (`7.7:1` on paper — zero neon) |
| `--accent-ochre` | `#8A5A19` | Distinguished points / running compute warmth (`5.2:1` on paper) |
| `--accent-crimson` | `#A61C1C` | Cryptographic breach / invalid proof (`6.6:1` on paper) |

---

## 2. Typography

- **Display / Verdict / Wordmark:** `Oswald` (`500`, `600`), uppercase, crisp editorial authority (`-0.01em` to `0.04em` tracking depending on size), bridging `cryptography.consulting` and EYT's tall stacked wordmark.
- **UI & Editorial Prose:** `Archivo` (`400`, `500`, `600`), generous leading (`1.6–1.7`), sentence case everywhere (never shouty micro-caps spam).
- **Cryptographic Data & Timers:** `IBM Plex Mono` (`400`, `500`), strictly `font-variant-numeric: tabular-nums`, reserved for solve durations, countdowns, and expanded cryptographic proofs — never used as decorative hacker costume.

---

## 3. Structural & Craft Rules (`impeccable`)

1. **Zero card-itis:** Never wrap lists in rounded boxes or nest cards inside cards. Separate sections with generous negative space (`48px–80px`) and single horizontal `1px` hairlines (`--rule-hairline`).
2. **Ultra-minimal front door (`/`):** Center the homepage on an `840px` editorial rail:
   - Whisper-quiet 3-link header (`ECDLP.LIVE` left; `How it works`, `Protocol`, `Source` right).
   - Monumental **Watchful Canary** calligraphic SVG perched on an elliptic curve (subtle cursor-tracking blinking eye) + deadpan daily verdict (`YES. FOR NOW.`).
   - 9 clean single-line borderless lock rows translated for normal humans (*Bitcoin & Ethereum*, *Web & Banking (HTTPS)*, *Signal, SSH & Passkeys*, etc.), with the 1-click 36-bit browser cracker tucked cleanly into an expandable inline drawer.
3. **Progressive disclosure for cryptographers:** Every exact parameter, NUMS public key $Q$, Rust CLI command, Daily & All-Time ledger, SVG trend chart, manual raw/DER proof bench, and Offline Verification Bundle `.json` lives cleanly one click away on `/curve/:id` or inside quiet expandable drawers.
4. **Honest Canary Crisis State:** If any 256/384-bit internet lock breaks, the calm voice drops into stark deep-oxblood (`#4F1818`) crisis mode, the canary falls silent, and the downloadable Offline Verification Bundle is surfaced immediately.
