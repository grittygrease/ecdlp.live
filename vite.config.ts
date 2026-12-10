import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import path from "node:path";

/** Records the exact content-addressed webTreeHash & git HEAD of dist/ so deploy scripts avoid redundant rebuilds across commits/squashes. */
function writeWebBuildStamp(): Plugin {
  return {
    name: "ecdlp-web-build-stamp",
    apply: "build",
    closeBundle() {
      try {
        execFileSync(
          process.execPath,
          [path.join(__dirname, "scripts/tree-hash.mjs"), "--write-web-stamp"],
          { cwd: __dirname, stdio: "ignore" }
        );
      } catch {
        // Non-fatal: stamp is purely an optimization hint for safe-deploy.mjs
      }
    },
  };
}

export default defineConfig({
  root: path.resolve(__dirname, "web"),
  plugins: [react(), tailwindcss(), writeWebBuildStamp()],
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
