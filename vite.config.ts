import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

/** Records the exact git HEAD & cleanliness of the built dist/ bundle outside dist/ so deploy scripts can avoid redundant rebuilds. */
function writeWebBuildStamp(): Plugin {
  return {
    name: "ecdlp-web-build-stamp",
    apply: "build",
    closeBundle() {
      try {
        const gitHead = execFileSync("git", ["rev-parse", "HEAD"], {
          cwd: __dirname,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        const dirty = execFileSync("git", ["status", "--porcelain"], {
          cwd: __dirname,
          encoding: "utf8",
          stdio: ["ignore", "pipe", "ignore"],
        }).trim();
        const pkg = JSON.parse(
          fs.readFileSync(path.join(__dirname, "package.json"), "utf8")
        ) as { version: string };
        const stampDir = path.join(__dirname, ".wrangler");
        fs.mkdirSync(stampDir, { recursive: true });
        fs.writeFileSync(
          path.join(stampDir, "web-build-stamp.json"),
          JSON.stringify(
            {
              version: pkg.version,
              gitHead,
              clean: dirty.length === 0,
              builtAtUtc: new Date().toISOString(),
            },
            null,
            2
          ) + "\n"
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
