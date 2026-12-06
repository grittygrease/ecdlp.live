---
description: Enforces zero-data-loss Cloudflare D1 persistence whenever ecdlp.live is updated or deployed.
---

# Database Preservation Contract (`ecdlp-live-db`)

1. **Always deploy via `npm run deploy`** (`scripts/safe-deploy.mjs`) — never bypass the pre-deploy migration check, Time Travel bookmark capture, pre-migration backup, and post-deploy row-count preservation check.
2. **Never delete, truncate, or drop production D1 data** during site updates (`DELETE FROM`, `DROP TABLE`, `TRUNCATE` on `--remote` `ecdlp-live-db`) unless the user explicitly approves a destructive operation.
3. **Migrations in `migrations/` are strictly append-only and non-destructive:**
   - Never modify, rename, or remove an already-applied migration file (`0001`–`0006`+).
   - Never change `database_id` (`f32a310e-f86a-4b51-9e45-f9bb5e9d9a0d`) in `wrangler.jsonc`.
   - Use expand-and-contract additive migrations (`ALTER TABLE ... ADD COLUMN`, `CREATE TABLE IF NOT EXISTS`) so existing beacons, submissions, winners, curve records, solver stats, and canary breaches are preserved across every update.
4. **Never commit `.backups/` SQL dumps** (they contain `submission_forensics` IP metadata).
5. Run `npm run test:worker` and verify the database preservation tests in `worker/src/db.test.ts` pass before any deploy.
