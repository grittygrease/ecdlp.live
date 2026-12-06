---
name: ecdlp-live-design
description: >-
  Complete, reproducible design system and framework blueprint for ecdlp.live
  (archival oxblood-and-cream typography, React 19 + Vite 6 + Tailwind CSS v4 +
  React Router + Cloudflare Workers/Hono stack, Plus Jakarta Sans + 36-bulb
  incandescent LIVE wordmark, 10-band mineral-pigment vertical difficulty ladder
  with logarithmic meters, 3-layer WatchfulCanary songbird perched on the
  continuous dashed Production Use Line, all 7 page layouts, and 1200x630 OG
  preview rendering). Use when reproducing the ecdlp.live visual design,
  scaffolding a new site or page in this exact aesthetic and framework stack,
  implementing its signature components, or regenerating its OG preview card.
---

# ecdlp.live Design System & Reproducible Page Blueprint

Use this skill to reproduce the **ecdlp.live** page design — frameworks, CSS tokens, typography, signature SVG/animated components, responsive layout rails, all route architectures, and Open Graph preview image — with zero guesswork.

## Aesthetic Summary

- **Direction:** Archival editorial minimalism meets live cryptographic instrumentation. Warm rag-paper ground (`#F4EFE6`), espresso ink (`#1B1414`), deep oxblood accent (`#6D2222`), crisp `3px` architectural radii, `1px` hairlines (`rgba(27,20,20,0.12)`), and generous open space.
- **Two Signature Authored Details:**
  1. **Wordmark (`TelemetryHeader`):** `Plus Jakarta Sans` 600 `ECDLP` paired with a flat, frameless matte dark sign face (`#171412`) whose `LIVE` letters are built exclusively from **36 individual incandescent tungsten glass bulbs** with warm amber spill, coiled filament arches, specular glass reflections, and asynchronous subtle breathing/flicker.
  2. **Threshold Canary (`WatchfulCanary`):** A vintage ornithological oxblood songbird rendered across **3 SVG z-layers** sharing one coordinate system (`y = 46`) with the continuous dashed `Production use line` (`#7F1226`), so its forked tail and back hallux toes tuck behind the wire while its curved front toes grip over it (plus rAF cursor-tracking pupil, natural blink, and fallen crimson breach state).
- **Primary Visual Artifact (`CanaryMatrix`):** A full-width vertical 10-row difficulty ladder using WCAG AA mineral-pigment tinted bands (`teal -> forest -> olive -> ochre -> sienna -> terracotta -> crimson -> burgundy -> plum -> eggplant`), subtle `1px` tinted borders (no thick left accent stripes), and logarithmic `Expected ops` horizontal bar meters (`log2Work / 192`).

## Framework Stack

| Layer | Exact Package / Version | Role |
|---|---|---|
| UI | `react@^19.1.0`, `react-dom@^19.1.0` | Component tree, `StrictMode` root |
| Build | `vite@^6.2.0`, `@vitejs/plugin-react@^4.4.0`, `typescript@^5.8.0` | ES2022 bundler, Web Workers (`format: "es"`) |
| Styling | `tailwindcss@^4.1.0`, `@tailwindcss/vite@^4.1.0` | Tailwind CSS v4 `@import "tailwindcss"` + `@theme` |
| Routing | `react-router@^8.5.3` (`BrowserRouter`, `Routes`, `Route`) | Client-side SPA with `lazyWithRetry` code-splitting |
| Icons | `lucide-react@^0.511.0` | Crisp stroke icons (`h-3.5 w-3.5` / `h-4 w-4`) |
| Edge / API | `hono@^4.10.0`, `wrangler@^4.0.0`, Cloudflare Workers + Static Assets + D1 | Edge API, `not_found_handling: "none"`, `HTMLRewriter` OG meta injection |
| Fonts | Google Fonts: `Archivo` (400/500/600/700 + italic 600/700), `IBM Plex Mono` (400/500/600), `Plus Jakarta Sans` (600) | Editorial sans + tabular mono + wordmark grotesk |

## Reproduction Workflow

Follow these steps in order when reproducing this page or building a new page in this exact design system:

1. **Scaffold the stack, fonts, and SPA shell:**
   Read [stack-and-setup.md](./references/stack-and-setup.md) and configure `package.json`, `vite.config.ts`, `tsconfig.json`, `wrangler.jsonc`, `web/index.html` (Google Fonts + zero-JS archival fallback shell), `web/src/main.tsx`, `web/src/App.tsx`, `lazyWithRetry.ts`, and `RouteErrorBoundary.tsx`.
2. **Install the tokens, radial paper ground, mineral palette, and motion CSS:**
   Read [tokens-and-css.md](./references/tokens-and-css.md) and copy the verbatim Tailwind v4 `@theme` block, `:root` variables, radial paper `html, body` ground, utility classes (`.tabular`, `.pressable`, `.editorial-link`, `.metric-dotted`, `.animate-reveal`), tungsten + canary keyframes, `prefers-reduced-motion` overrides, and the 10-band `CURVE_PRESENTATION` pigment table.
3. **Build the signature components:**
   Read [signature-components.md](./references/signature-components.md) to implement `TelemetryHeader` (36-bulb SVG + pinned `920px` rail), `WatchfulCanary` (3-layer perched SVG + rAF eye tracking + breached variant), `CanaryMatrix` (vertical tinted ladder + log₂ meters + mobile 390px collapse), `Button` (5 variants × 4 sizes), `Footer`, `CanaryBreachedBanner`, `CountdownWhisper`, and `ProofLedgerTable`.
4. **Compose the target page layout(s):**
   Read [page-architectures.md](./references/page-architectures.md) for the exact layout rails (`920px` default, `1060px` wide, `1280px` xl) and section rhythm of `/`, `/curve/:id`, `/proof/:id`, `/how-it-works`, `/algorithms`, `/history`, and `/hall-of-fame`.
5. **Render or update the `1200×630` OG preview image (when needed):**
   Edit [og-preview.html](./resources/og-preview.html) and render with headless Chrome at exact `1200×630`:
   ```bash
   "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
     --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
     --window-size=1200,630 --virtual-time-budget=6000 \
     --screenshot="web/public/og-image.png" \
     "file://$(pwd)/.agents/skills/ecdlp-live-design/resources/og-preview.html"
   ```
   Verify dimensions with `sips -g pixelWidth -g pixelHeight web/public/og-image.png` (`1200 × 630`) and visually inspect the PNG.
6. **Verify against design invariants & real browser viewports:**
   Read [design-invariants.md](./references/design-invariants.md) and run the verification gate across `1440×900` (desktop) and `390×844` (mobile): zero horizontal overflow, exact edge alignment on the `920px` rail, zero console errors, crisp Google Fonts loaded, and `prefers-reduced-motion` honored.

## Reference Directory

- [references/stack-and-setup.md](./references/stack-and-setup.md) — Frameworks, dependencies, Vite/TS/Wrangler configs, Google Fonts, `index.html`, routing, and post-deploy chunk recovery.
- [references/tokens-and-css.md](./references/tokens-and-css.md) — Exact colors, typography, 10-band mineral-pigment ladder values, motion curves, and complete `index.css`.
- [references/signature-components.md](./references/signature-components.md) — Copy-exact SVG specs and TSX patterns for `TelemetryHeader`, `WatchfulCanary`, `CanaryMatrix`, `Button`, `Footer`, and supporting components.
- [references/page-architectures.md](./references/page-architectures.md) — Section-by-section blueprints for all 7 pages, interactive canvases, and share card / OG image specs.
- [references/design-invariants.md](./references/design-invariants.md) — Editorial rules, anti-slop bans, accessibility & worst-case hex/crypto hardening, and browser verification checklist.
- [resources/og-preview.html](./resources/og-preview.html) — Ready-to-render `1200×630` Open Graph preview template matching the live page design.
