---
name: emil-craft-ecdlp
description: Customized from emilkowalski/skills (emil-design-eng + animate + break-ui) for ecdlp.live. Governs motion physics, custom ease-out curves, perceived performance, tactile controls, and adversarial worst-case cryptographic UI testing (long hex keys, 96-byte BLS proofs, extreme handles, live ticking counters). Compatible with Claude Fable 5.x and Antigravity.
license: MIT
---

# Emil Craft & Break-UI — Customized for `ecdlp.live`

Synthesized from `emilkowalski/skills` (`emil-design-eng`, `animate`, `break-ui`) for the specific mechanical demands of **ecdlp.live**.

## Motion & Perceived Performance Rules

1. **Custom Easing Tokens (Never `ease-in`, Never `transition: all`):**
   ```css
   --ease-out: cubic-bezier(0.23, 1, 0.32, 1);
   --ease-in-out: cubic-bezier(0.77, 0, 0.175, 1);
   ```
   Specify exact properties (`transition: transform 150ms var(--ease-out), border-color 150ms ease, background-color 150ms ease`).
2. **Frequency-Based Animation Budget:**
   - **High-frequency actions** (selecting curves in the scoreboard, switching Daily vs. All-Time leaderboard tabs, typing handles/signatures): **0ms layout animation** — instant state updates so power users feel zero lag.
   - **Tactile press feedback** (buttons, copy triggers): `120–160ms var(--ease-out)` with `:active { transform: scale(0.97); }`.
   - **Reveal / celebration moments** (valid signature check confirmation, Pollard's rho collision found, First Blood banner): `180–260ms var(--ease-out)` starting from `scale(0.96); opacity: 0` (NEVER `scale(0)`).
   - **Respect `prefers-reduced-motion: reduce`** globally.

## Cryptographic Data & `break-ui` Hardening Catalog

Every component in `ecdlp.live` MUST survive worst-case cryptographic and user data without layout shift, clipping, or jitter:

| Data Surface | Worst-Case Input | Mandatory CSS / UI Behavior |
|---|---|---|
| Public keys (`P-384` uncompressed = 194 hex chars; compressed = 98 hex chars) | Full hex string on 390px viewport | Middle-truncate in compact views (`048f9a…c41e2b`) + full mono wrap (`overflow-wrap: anywhere; min-width: 0`) in inspector drawer + one-click Copy button (`flex-shrink: 0`) |
| Signatures (ECDSA DER / compact `r\|\|s`, Ed25519 128 hex chars) | 192+ hex char string pasted with whitespace/newlines | Trim & normalize whitespace cleanly; show exact byte length and parse diagnostics on Check |
| Competitor handle | Max-length 32-char handle (`aleksandra_wisniewska_kowalczyk9`) or 1-char handle (`x`) | Enforce `^[a-zA-Z0-9._-]{1,32}$` identically in HTML `maxLength`, frontend Zod/TS validator, and Worker API; `min-width: 0; truncate` in table cells with full `title` |
| Live timers, countdowns, Pollard's rho ops/sec | `00:00:00.004` → `142d 08h 19m 44s` and `18,492,104 ops` | Strict `font-variant-numeric: tabular-nums` and reserved column widths; NEVER truncate numbers or durations |
| Leaderboard counts | `0` solves (empty), `1` solve (singular), `100+` solves | Proper pluralization (`1 solve` vs `2 solves`), explicit dignified empty state ("Unbroken — claim First Blood"), clean bounded scroll container |
| Curve status badges | `INSTANT`, `UNBROKEN`, `BROKEN`, `FIRST BLOOD` | `white-space: nowrap; flex-shrink: 0`; never let a badge wrap to two lines or squish icons |
| `drand` fetch failure / offline mode | API timeout or invalid BLS signature | Never fail silently or show `NaN`; render explicit verification error state with retry trigger and manual round/beacon inspector |

## Review Table Requirement

When auditing any UI pass for `ecdlp.live`, document every adjustment in a concise `| Before | After | Why |` table targeting real rendered defects.
