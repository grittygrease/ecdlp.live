# Versioning & Release Process

`ecdlp.live` uses **one unified Semantic Version (`MAJOR.MINOR.PATCH`)** across the web app, Cloudflare Worker (`/api/health`), and Rust workspace (`ecdlp-core`, `ecdlp-wasm`, `ecdlp-solver`), with `package.json` as the single source of truth.

## 1. Versioning Scheme (SemVer)

| Bump | Example | When to use | Automated side effects |
| --- | --- | --- | --- |
| **Major** | `5.0.0` | Breaking protocol/proof-bundle schema changes, major architecture/design milestones, or release-line resets | Updates `package.json`, `Cargo.toml`, `Cargo.lock`; regenerates `og-image.png` & `og-pairings.png` (`?v=X.0.0`); rotates dynamic proof/solver OG card cache keys; builds fresh `ecdlp-solver` GitHub Release on tag |
| **Minor** | `5.1.0` | New curves, new pages/API endpoints, noticeable UI updates, or additive D1 migrations | Updates `package.json`, `Cargo.toml`, `Cargo.lock`; regenerates `og-image.png` & `og-pairings.png` (`?v=X.Y.0`); rotates dynamic proof/solver OG card cache keys; builds `ecdlp-solver` Release on tag |
| **Patch** | `5.0.1` | Bug fixes, copy refinements, security hardening, cron/ops fixes | Updates `package.json`, `Cargo.toml`, `Cargo.lock`; regenerates `og-image.png` & `og-pairings.png` (`?v=X.Y.Z`); rotates dynamic proof/solver OG card cache keys; builds `ecdlp-solver` Release on tag |

### Enforced Invariants
- `worker/src/index.ts` reads `SERVICE_VERSION` directly from `package.json`, so it can never drift.
- Both `scripts/safe-deploy.mjs` and `worker/src/db.test.ts` fail if `package.json` and `Cargo.toml` `[workspace.package] version` ever disagree.
- `scripts/generate-og-previews.mjs --check` fails production deploys if `og-image.png`, `og-pairings.png`, `og-manifest.json`, or `?v=X.Y.Z` references lag behind `package.json` `version` (applies to every patch, minor, and major release).
- Dynamic `/api/proof/:id/og.png` and `/api/solver/:handle/og.png` URLs and ETags bind directly to `package.json` `version`, busting CDN and social unfurler caches automatically on every release.

---

## 2. Branch & Tag Discipline

- **`staging` (rolling integration branch):**
  - All day-to-day development lands here first and deploys to `https://staging.ecdlp.live` via `npm run deploy:staging`.
  - **Never create Git tags on `staging`.** Staging deploys freely without triggering CLI binary builds or GitHub Releases.
- **`main` (production release branch):**
  - Only updated by promoting verified work from `staging`.
  - Tagged **`vX.Y.Z`** strictly on `main` when shipping a production release.
  - Pushing a `vX.Y.Z` tag triggers `.github/workflows/release-cli.yml`, which compiles signed SLSA-attested `ecdlp-solver` binaries for macOS (`arm64`/`x64`), static Linux (`x64`/`arm64`), and Windows (`x64`) and publishes the GitHub Release.

---

## 3. Standard Release Flow (Staging → Production)

### Step 1: Develop & verify on `staging`
```bash
git checkout staging
# ... make changes, commit, push ...
git push origin staging
NODE_OPTIONS="--dns-result-order=ipv4first" npm run deploy:staging
```
`npm run deploy:staging` uses content-addressed `build:web:fast` (`vite build`) and spawns detached low-priority background verification across the 4 test tiers (`typecheck`, `fast`, `crypto-core`, `e2e-quarantine` via `scripts/test-cache.mjs`). Pushing `staging` also runs all 4 tiers in parallel in GitHub Actions (`.github/workflows/ci-staging.yml`), whose passing commit hashes hydrate the local test cache automatically (`npm run test:status`).
If the release includes a new D1 migration (such as `0030_add_transparency_log.sql`), rehearse it against a PII-stripped clone of production first (`npm run db:clone-prod-to-staging`, see [DATABASE_OPERATIONS.md](./DATABASE_OPERATIONS.md)).

### Step 2: Bump version cleanly (single command)
```bash
# Runs package.json + package-lock.json + Cargo.toml + Cargo.lock + OG preview regeneration (?v=X.Y.Z)
npm run release:bump -- minor   # or patch | major | X.Y.Z

# Verify all 4 cached tiers, full web build, and locked Rust build
npm run test:cache
npm run build:web
cargo test --locked
```
Commit the release bump commit on `staging` (`Release vX.Y.Z`) and do one final verification deploy to `staging` if desired.

### Step 3: Promote to `main` (squash merge) & verify production secrets
```bash
git checkout main
git merge --squash staging
git commit -m "Release vX.Y.Z"
git push origin main
```
If the release added any new required Cloudflare Worker secrets in `wrangler.jsonc` (`secrets.required`, e.g. `NOTIFY_EMAIL_TO` or `TLOG_MLDSA_SEED_HEX` for Clause 10 transparency log landmark signing), set them on the production Worker **before** deploying:
```bash
NODE_OPTIONS="--dns-result-order=ipv4first" npx wrangler secret put <SECRET_NAME>
```

### Step 4: Deploy production (`safe-deploy.mjs`)
```bash
NODE_OPTIONS="--dns-result-order=ipv4first" npm run deploy:prod:dry-run
NODE_OPTIONS="--dns-result-order=ipv4first" npm run deploy:prod
# For urgent production patches (runs typecheck + fast synchronously, defers crypto-core + e2e-quarantine):
# NODE_OPTIONS="--dns-result-order=ipv4first" npm run deploy:prod:rush
```
`safe-deploy.mjs` verifies all 4 cached test tiers (`typecheck`, `fast`, `crypto-core`, `e2e-quarantine`), checks `Cargo.toml`/`package.json`/OG freshness, records a D1 Time Travel bookmark and pre-migration SQL backup (in gitignored `.backups/`), builds with `build:web:fast` if changed, deploys the Worker, and verifies zero D1 row loss across all 7 `CORE_TABLES` + `/api/health`.

### Step 5: Tag the release on `main` and re-align `staging`
```bash
git tag -a vX.Y.Z -m "Release vX.Y.Z"
git push origin vX.Y.Z
git checkout staging
git merge --ff-only main   # or git reset --hard main && git push --force-with-lease origin staging
```
Tagging builds and publishes `ecdlp-solver vX.Y.Z` with SHA-256 checksums and GitHub SLSA build provenance.

---

## 4. Rollbacks
See [docs/DATABASE_OPERATIONS.md](./DATABASE_OPERATIONS.md#two-tier-rollback-procedures-scriptsrollbackmjs) for instant Tier 1 (Worker-only, ~15s, zero data loss) and Tier 2 (Worker + D1 Time Travel) rollbacks.
