-- Short-lived maintenance tokens for the embedding backfill.
--
-- Apply with:
--   psql "$DATABASE_URL" -f lib/db/sql/rag_maintenance.sql
--
-- A token is generated on the operator's machine, only its SHA-256 hash is
-- inserted here, and the plaintext is sent in the `x-rag-admin-token` header.
-- Revoke it as soon as the backfill finishes:
--   UPDATE rag_maintenance_tokens SET revoked_at = now() WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS rag_maintenance_tokens (
  token_hash text PRIMARY KEY,
  label text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz,
  revoked_at timestamptz
);

-- Prune expired or revoked rows opportunistically.
DELETE FROM rag_maintenance_tokens
 WHERE (expires_at IS NOT NULL AND expires_at < now())
    OR revoked_at IS NOT NULL;
