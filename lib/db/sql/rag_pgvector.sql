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
CREATE INDEX IF NOT EXISTS rag_chunks_embedding_hnsw
  ON rag_chunks
  USING hnsw (embedding vector_cosine_ops)
  WITH (m = 16, ef_construction = 64);

-- Lexical index for hybrid retrieval.
CREATE INDEX IF NOT EXISTS rag_chunks_search_tsv
  ON rag_chunks
  USING gin (to_tsvector('simple', search_text));

-- Trigram fallback for short or noisy queries.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
CREATE INDEX IF NOT EXISTS rag_chunks_search_trgm
  ON rag_chunks
  USING gin (search_text gin_trgm_ops);

-- Covering indexes for graph traversal.
CREATE INDEX IF NOT EXISTS rag_edges_from_relation
  ON rag_edges (from_chunk_id, relation);
CREATE INDEX IF NOT EXISTS rag_edges_to_relation
  ON rag_edges (to_chunk_id, relation);

-- ── Content search indexes ───────────────────────────────────────────────────
-- The reader/search API uses ILIKE '%term%', which needs trigram indexes on
-- the content tables to stay fast once the full corpus is imported.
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
