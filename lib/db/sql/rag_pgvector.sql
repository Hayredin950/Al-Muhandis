-- Al-Muhandis RAG schema (pgvector)
--
-- Run once against the application database:
--   psql "$DATABASE_URL" -f lib/db/sql/rag_pgvector.sql
--
-- Drizzle Kit can create the tables, but it does not create the pgvector
-- extension nor the HNSW/GIN indexes below.

CREATE EXTENSION IF NOT EXISTS vector;

-- Tables are normally created by `pnpm --filter @workspace/db push`.
-- If you are provisioning manually, uncomment and run the DDL in
-- lib/db/src/schema/rag.ts via drizzle-kit first, then run the indexes below.

-- Vector index for child chunks (cosine distance).
--
-- Embeddings are stored as 768-d `halfvec` (Matryoshka truncation of the
-- provider vector, default `RAG_EMBEDDING_DIM=768`). Half precision halves the
-- storage and index size while keeping the same cosine ranking.
--
-- Migration from the original `vector(1536)` column is guarded: it only
-- rewrites the column when no embeddings have been stored yet. If vectors
-- already exist, migrate them explicitly instead of dropping data.
DO $$
DECLARE
  current_type text;
BEGIN
  SELECT format_type(a.atttypid, a.atttypmod)
    INTO current_type
    FROM pg_attribute a
    JOIN pg_class c ON c.oid = a.attrelid
   WHERE c.relname = 'rag_chunks'
     AND a.attname = 'embedding'
     AND NOT a.attisdropped;

  IF current_type IS NOT NULL AND current_type <> 'halfvec(768)' THEN
    IF EXISTS (SELECT 1 FROM rag_chunks WHERE embedding IS NOT NULL) THEN
      RAISE EXCEPTION
        'rag_chunks.embedding is %, but embeddings already exist; migrate them manually',
        current_type;
    END IF;
    DROP INDEX IF EXISTS rag_chunks_embedding_hnsw;
    ALTER TABLE rag_chunks
      ALTER COLUMN embedding TYPE halfvec(768) USING embedding::halfvec(768);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS rag_chunks_embedding_hnsw
  ON rag_chunks
  USING hnsw (embedding halfvec_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Lexical index for hybrid retrieval.
CREATE INDEX IF NOT EXISTS rag_chunks_search_tsv
  ON rag_chunks
  USING gin (to_tsvector('simple', search_text));

-- Trigram fallback intentionally omitted: hybrid retrieval uses the tsvector
-- index above and never issues a trigram query against rag_chunks. Keeping this
-- GIN index previously cost ~42 MB with zero scans.

-- Covering indexes for graph traversal.
CREATE INDEX IF NOT EXISTS rag_edges_from_relation
  ON rag_edges (from_chunk_id, relation);
CREATE INDEX IF NOT EXISTS rag_edges_to_relation
  ON rag_edges (to_chunk_id, relation);

-- ── Content search indexes ───────────────────────────────────────────────────
-- The reader/search API uses ILIKE '%term%', which needs trigram indexes on
-- the content tables to stay fast once the full corpus is imported.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS hadiths_collection_id_idx
  ON hadiths (collection_id);
CREATE INDEX IF NOT EXISTS hadiths_collection_number_idx
  ON hadiths (collection_id, hadith_number);
CREATE INDEX IF NOT EXISTS hadiths_grade_idx
  ON hadiths (grade);
CREATE INDEX IF NOT EXISTS hadiths_translation_trgm
  ON hadiths USING gin (translation gin_trgm_ops);
CREATE INDEX IF NOT EXISTS hadiths_arabic_trgm
  ON hadiths USING gin (arabic_text gin_trgm_ops);
CREATE INDEX IF NOT EXISTS hadiths_narrator_trgm
  ON hadiths USING gin (narrator gin_trgm_ops);

CREATE INDEX IF NOT EXISTS ayahs_surah_id_idx
  ON ayahs (surah_id);
CREATE INDEX IF NOT EXISTS ayahs_translation_trgm
  ON ayahs USING gin (translation gin_trgm_ops);
CREATE INDEX IF NOT EXISTS ayahs_arabic_trgm
  ON ayahs USING gin (arabic_text gin_trgm_ops);

-- Telemetry retention helper (optional, run periodically).
-- DELETE FROM rag_query_log WHERE created_at < now() - interval '90 days';

-- Backfill lease.
--
-- The embedding backfill runs from serverless functions, so it coordinates with
-- an expiring lease row rather than a session advisory lock (a frozen instance
-- can strand an advisory lock indefinitely). A worker only starts a batch when
-- `locked_until` has passed; a crashed worker is replaced after two minutes and
-- re-embedding a chunk is idempotent.
CREATE TABLE IF NOT EXISTS rag_backfill_lease (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  holder text,
  locked_until timestamptz NOT NULL DEFAULT '-infinity'
);
INSERT INTO rag_backfill_lease (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
