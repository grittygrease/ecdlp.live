-- Additive migration 0028: Optional cryptographic identity binding column (>512-bit entropy commit-and-reveal).
-- 100% additive, zero table rebuilds, zero row mutations, and Tier-1 Worker rollback safe.
-- Canonical message remains unchanged when binding IS NULL:
--   Daily: ecdlp.live|v1|<curve_id>|<round>|<handle>[|<binding>]
--   Vault: ecdlp.live|v1|special|<slug>|<handle>[|<binding>]

ALTER TABLE submissions ADD COLUMN binding TEXT;
ALTER TABLE special_submissions ADD COLUMN binding TEXT;
ALTER TABLE pending_validations ADD COLUMN binding TEXT;
