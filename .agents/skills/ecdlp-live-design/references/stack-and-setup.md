# Stack, Build Tooling & Application Shell

Exact framework versions, build config, Cloudflare Workers asset handling, font loading, and SPA routing required to reproduce `ecdlp.live`.

## 1. Dependencies (`package.json`)

```json
{
  "type": "module",
  "scripts": {
    "dev:web": "vite",
    "build:web": "tsc --noEmit && vite build",
    "dev:worker": "wrangler dev --port 8787",
    "test:worker": "vitest run"
  },
  "dependencies": {
    "hono": "^4.10.0",
    "lucide-react": "^0.511.0",
    "react": "^19.1.0",
    "react-dom": "^19.1.0",
    "react-router": "^8.5.3"
  },
  "devDependencies": {
    "@cloudflare/workers-types": "^5.20261201.1",
    "@tailwindcss/vite": "^4.1.0",
    "@types/react": "^19.1.0",
    "@types/react-dom": "^19.1.0",
    "@vitejs/plugin-react": "^4.4.0",
    "tailwindcss": "^4.1.0",
    "typescript": "^5.8.0",
    "vite": "^6.2.0",
    "vitest": "^3.1.0",
    "wrangler": "^4.0.0"
  }
}
```

## 2. Vite Configuration (`vite.config.ts`)

Tailwind CSS v4 runs via the native `@tailwindcss/vite` plugin (zero `tailwind.config.js` or PostCSS config needed).

```ts
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "node:path";

export default defineConfig({
  root: path.resolve(__dirname, "web"),
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "web/src"),
      "@worker": path.resolve(__dirname, "worker/src"),
    },
  },
  worker: {
    format: "es",
  },
  build: {
    outDir: path.resolve(__dirname, "dist"),
    emptyOutDir: true,
    target: "es2022",
  },
  server: {
    port: 5173,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: true,
      },
    },
  },
});
```

## 3. TypeScript Configuration (`tsconfig.json`)

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "lib": ["ES2022", "DOM", "DOM.Iterable", "WebWorker"],
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "jsx": "react-jsx",
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true,
    "isolatedModules": true,
    "resolveJsonModule": true,
    "types": ["@cloudflare/workers-types", "vite/client"],
    "baseUrl": ".",
    "paths": {
      "@/*": ["web/src/*"],
      "@worker/*": ["worker/src/*"]
    }
  },
  "include": ["web/src", "worker/src", "vite.config.ts"]
}
```

## 4. Cloudflare Workers + Static Assets (`wrangler.jsonc`)

Critical SPA deployment pattern: set `"not_found_handling": "none"` so the Worker explicitly returns `404` + `Cache-Control: no-store` on missing hashed `/assets/*` chunks (never serving `index.html` with MIME `text/html` to a JS dynamic import), while rewriting SPA HTML routes via `HTMLRewriter` for route-specific `<title>`, `<meta>`, and Open Graph tags.

```jsonc
{
  "name": "ecdlp-live",
  "main": "worker/src/index.ts",
  "compatibility_date": "2026-12-05",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "./dist",
    "binding": "ASSETS",
    "not_found_handling": "none",
    "run_worker_first": ["/api/*"]
  }
}
```

## 5. HTML Document & Google Fonts (`web/index.html`)

Load the exact three font families from Google Fonts and include `<meta name="theme-color" content="#F4EFE6" />`:

```html
<meta name="theme-color" content="#F4EFE6" />
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link
  href="https://fonts.googleapis.com/css2?family=Archivo:ital,wght@0,400;0,500;0,600;0,700;1,600;1,700&family=IBM+Plex+Mono:wght@400;500;600&family=Plus+Jakarta+Sans:wght@600&display=swap"
  rel="stylesheet"
/>
```

Include a lightweight zero-JS archival fallback inside `<div id="root">` styled with `#F4EFE6` background, `#1B1414` ink, `max-width: 920px`, and `data-seo-heading` / `data-seo-summary` attributes so crawlers and unfurlers see clean semantic HTML before React hydrates.

## 6. Entrypoint, Routing & Stale-Chunk Recovery

### `web/src/main.tsx`
```tsx
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router";
import "./index.css";
import { App } from "./App";
import { installVitePreloadRecovery } from "./lib/lazyWithRetry";

installVitePreloadRecovery();

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </StrictMode>
);
```

### Page-Width Rails & Shell (`web/src/App.tsx`)
- Root wrapper: `<div className="min-h-screen flex flex-col text-[#1B1414]">`
- Order inside root: `<CanaryBreachedBanner />` → `<TelemetryHeader />` → `<RouteErrorBoundary>` → `<Suspense fallback={<RouteLoadingFallback />}>` → `<Routes>` → `<Footer />`
- **Pinned Chrome Rail:** Both `TelemetryHeader` and `Footer` always stay pinned to `max-w-[920px] px-5 sm:px-8` regardless of route so the top navigation never jumps horizontally when moving between routes.
- **Content Width Tiers:**
  - `default` (`max-w-[920px]`): `/`, `/curve/:curveId`, `/proof/:proofId`, `/how-it-works`, `/history`
  - `wide` (`max-w-[1060px]`): `/algorithms`, `/admin`
  - `xl` (`max-w-[1280px]`): `/hall-of-fame` (10-column matrix)
- **Chunk Recovery (`lazyWithRetry.ts`):** Wrap every non-home route in `lazyWithRetry()` + listen to `vite:preloadError` + guard with a 15s `sessionStorage` cooldown (`ecdlp_chunk_reload_at`) so long-lived tabs reload cleanly once when a new deploy rotates Vite chunk hashes.
- **Error Boundary (`RouteErrorBoundary.tsx`):** Archival panel (`border-y border-[#1B1414]/15 bg-[#FAF7F1] px-5 py-6`) inside `max-w-[920px]` with a primary `Reload page` button and `editorial-link` back to `/`.
