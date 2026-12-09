-- Migration 0029: Add BLS12-184 (mini-BLS12 k=12, u=0x73310b6c, 184b p, 124b r, ~2^61 G1 GLV-rho)
-- and SS-512 (auxiliary supersingular k=2, SHA-512 NUMS ctr=35404, 512b p, 510b n, 1,024b GF(p^2), ~2^70 NFS),
-- expanding the challenge registry to 40 total curves (34 main + 6 auxiliary).
-- Pure in-place trigger swap on `submissions` (zero table rebuild, zero data loss, all FKs preserved).

DROP TRIGGER IF EXISTS trg_submissions_validate_insert;
DROP TRIGGER IF EXISTS trg_submissions_validate_update;

CREATE TRIGGER trg_submissions_validate_insert
BEFORE INSERT ON submissions
BEGIN
  SELECT CASE
    WHEN NEW.curve_id NOT IN (
      'ecdlp-36','ecdlp-52','ecdlp-64','ecdlp-80','ecdlp-96','eccp-109',
      'secp112r1','curve125','eccp-131','secp144k1','p160','p192',
      'fourq','ed25519','secp256k1','p256','brainpoolp256r1','p384','ed448','p521',
      'ss-36','ss-52','ss-128','ss-192','bn-96','ss-256','mnt4-126','mnt6-124','ss-320',
      'cp3-240','mnt6-159','ss-384','bls12-184','bn-128','ss-512','mnt4-298','bls12-256','bn254','bls12-381','bls24-509'
    )
      THEN RAISE(ABORT, 'Invalid curve_id')
    WHEN NEW.round < 1 THEN RAISE(ABORT, 'Invalid round')
    WHEN NEW.solve_ms < 0 THEN RAISE(ABORT, 'Invalid solve_ms')
    WHEN NEW.compute_ms IS NOT NULL AND NEW.compute_ms < 0 THEN RAISE(ABORT, 'Invalid compute_ms')
    WHEN length(NEW.utc_date) != 10 THEN RAISE(ABORT, 'Invalid utc_date')
    WHEN length(NEW.handle) < 1 OR length(NEW.handle) > 15 THEN RAISE(ABORT, 'Invalid handle')
  END;
END;

CREATE TRIGGER trg_submissions_validate_update
BEFORE UPDATE ON submissions
BEGIN
  SELECT CASE
    WHEN NEW.curve_id NOT IN (
      'ecdlp-36','ecdlp-52','ecdlp-64','ecdlp-80','ecdlp-96','eccp-109',
      'secp112r1','curve125','eccp-131','secp144k1','p160','p192',
      'fourq','ed25519','secp256k1','p256','brainpoolp256r1','p384','ed448','p521',
      'ss-36','ss-52','ss-128','ss-192','bn-96','ss-256','mnt4-126','mnt6-124','ss-320',
      'cp3-240','mnt6-159','ss-384','bls12-184','bn-128','ss-512','mnt4-298','bls12-256','bn254','bls12-381','bls24-509'
    )
      THEN RAISE(ABORT, 'Invalid curve_id')
    WHEN NEW.round < 1 THEN RAISE(ABORT, 'Invalid round')
    WHEN NEW.solve_ms < 0 THEN RAISE(ABORT, 'Invalid solve_ms')
    WHEN NEW.compute_ms IS NOT NULL AND NEW.compute_ms < 0 THEN RAISE(ABORT, 'Invalid compute_ms')
    WHEN length(NEW.utc_date) != 10 THEN RAISE(ABORT, 'Invalid utc_date')
    WHEN length(NEW.handle) < 1 OR length(NEW.handle) > 15 THEN RAISE(ABORT, 'Invalid handle')
  END;
END;
