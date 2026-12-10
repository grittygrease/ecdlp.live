-- Additive migration 0030: Ordered Transparency Log (Clause 10)
-- Specialized Bucketized SEAL Public Snapshots + MTL Mode Signed Ladders
-- (`ML-DSA-65-MTL-SHAKE-192`) + curve-bucket salted quarantine commitments +
-- RFC 10049 Roughtime anchors.
--
-- 100% additive: zero mutations on existing tables; Tier-1 Worker rollback safe.

CREATE TABLE IF NOT EXISTS tlog_leaves (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  bucket_key TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('curve', 'vault')),
  utc_date TEXT,
  target_id TEXT NOT NULL,
  round INTEGER,
  leaf_index INTEGER NOT NULL CHECK (leaf_index >= 0),
  leaf_type INTEGER NOT NULL CHECK (leaf_type IN (1, 2)),
  is_final INTEGER NOT NULL DEFAULT 0 CHECK (is_final IN (0, 1)),
  received_at_ms INTEGER NOT NULL CHECK (received_at_ms >= 0),
  solve_ms INTEGER NOT NULL DEFAULT 0 CHECK (solve_ms >= 0),
  content_hash_hex TEXT NOT NULL,
  binding_hash_hex TEXT NOT NULL,
  quarantine_origin_leaf_index INTEGER,
  quarantine_origin_commitment_hex TEXT,
  leaf_hex TEXT NOT NULL,
  submission_id INTEGER,
  special_submission_id INTEGER,
  pending_id INTEGER,
  sealed_landmark_index INTEGER,
  created_at_ms INTEGER NOT NULL CHECK (created_at_ms >= 0),
  UNIQUE (bucket_key, leaf_index)
);

CREATE INDEX IF NOT EXISTS idx_tlog_leaves_bucket_order
  ON tlog_leaves (bucket_key, leaf_index ASC);

CREATE INDEX IF NOT EXISTS idx_tlog_leaves_unsealed
  ON tlog_leaves (sealed_landmark_index, id ASC);

CREATE INDEX IF NOT EXISTS idx_tlog_leaves_scope_date
  ON tlog_leaves (scope, utc_date, target_id, leaf_index ASC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_tlog_leaves_submission_id
  ON tlog_leaves (submission_id)
  WHERE submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tlog_leaves_special_submission_id
  ON tlog_leaves (special_submission_id)
  WHERE special_submission_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_tlog_leaves_pending_id
  ON tlog_leaves (pending_id)
  WHERE pending_id IS NOT NULL;

-- Isolated server-side storage for 32-byte quarantine opening randomizers.
-- Never exposed by public /api/tlog/* routes; returned privately to the
-- submitter in HTTP 202 and authenticated GET /api/pending-status/:token.
CREATE TABLE IF NOT EXISTS tlog_quarantine_openings (
  pending_id INTEGER PRIMARY KEY,
  bucket_key TEXT NOT NULL,
  leaf_index INTEGER NOT NULL CHECK (leaf_index >= 0),
  commitment_hex TEXT NOT NULL,
  randomizer_hex TEXT NOT NULL,
  created_at_ms INTEGER NOT NULL CHECK (created_at_ms >= 0)
);

CREATE TABLE IF NOT EXISTS tlog_landmarks (
  landmark_index INTEGER PRIMARY KEY CHECK (landmark_index >= 0),
  slot_key TEXT NOT NULL,
  sealed_at_ms INTEGER NOT NULL CHECK (sealed_at_ms >= 0),
  drand_round INTEGER NOT NULL CHECK (drand_round >= 1),
  drand_randomness_hex TEXT NOT NULL,
  drand_signature_hex TEXT NOT NULL,
  pub_snapshot_hex TEXT NOT NULL,
  vault_head_hex TEXT NOT NULL,
  day_heads_json TEXT NOT NULL,
  total_leaf_count INTEGER NOT NULL CHECK (total_leaf_count >= 0),
  day_count INTEGER NOT NULL CHECK (day_count >= 0),
  prev_roughtime_srep_sha256_hex TEXT NOT NULL,
  landmark_message_hex TEXT NOT NULL,
  mtl_sid_hex TEXT NOT NULL,
  mtl_randomizer_hex TEXT NOT NULL,
  mtl_leaf_hash_hex TEXT NOT NULL,
  mtl_ladder_hex TEXT NOT NULL,
  mtl_signature_hex TEXT NOT NULL,
  mtl_signed_ladder_hex TEXT NOT NULL,
  mtl_public_key_hex TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tlog_landmarks_sealed_at
  ON tlog_landmarks (sealed_at_ms DESC);

CREATE TABLE IF NOT EXISTS tlog_mtl_nodes (
  left_index INTEGER NOT NULL CHECK (left_index >= 0),
  right_index INTEGER NOT NULL CHECK (right_index >= left_index),
  hash_hex TEXT NOT NULL,
  PRIMARY KEY (left_index, right_index)
);

CREATE TABLE IF NOT EXISTS tlog_roughtime_anchors (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  landmark_index INTEGER NOT NULL REFERENCES tlog_landmarks(landmark_index) ON DELETE CASCADE,
  server_name TEXT NOT NULL,
  server_public_key_hex TEXT NOT NULL,
  midpoint_sec INTEGER NOT NULL CHECK (midpoint_sec >= 0),
  radius_sec INTEGER NOT NULL CHECK (radius_sec > 0),
  srep_sha256_hex TEXT NOT NULL,
  request_packet_hex TEXT NOT NULL,
  response_packet_hex TEXT NOT NULL,
  anchored_at_ms INTEGER NOT NULL CHECK (anchored_at_ms >= 0),
  UNIQUE (landmark_index, server_public_key_hex)
);

CREATE INDEX IF NOT EXISTS idx_tlog_roughtime_landmark
  ON tlog_roughtime_anchors (landmark_index DESC, id DESC);
