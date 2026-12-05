-- Al-Muhandis — set-based lexical RAG index
--
-- The Node indexer (`pnpm rag-index`) upserts one document at a time (≈7 round
-- trips per row). Over a remote database that is far too slow for ~36k hadiths
-- and 6k ayahs. This script builds the same lexical corpus entirely inside
-- Postgres in a handful of set-based statements.
--
-- It creates ONE child chunk per source row (which is exactly what the Node
-- chunker does for ayah / short hadith documents) and fills `search_text` with
-- the same normalisation the retrieval layer applies to queries.
--
-- Run:
--   psql "$DATABASE_URL" -f lib/db/sql/rag-bulk-index.sql
--
-- Embeddings are intentionally left NULL; add them later with
-- `pnpm --filter @workspace/scripts rag-index` once an embedding key exists.
-- Re-running replaces the chunks for these three source types.

BEGIN;

-- Normalise Arabic/English text for lexical matching without touching the
-- stored display text. Mirrors lib/rag/src/arabic.ts:normalizeSearchText():
--   strip diacritics + tatweel, fold alef/ya/ta/wa/hamza variants,
--   lowercase, replace punctuation with spaces, collapse whitespace.
CREATE OR REPLACE FUNCTION alm_normalize(t text) RETURNS text
LANGUAGE sql IMMUTABLE AS $$
  SELECT btrim(
    regexp_replace(
      regexp_replace(
        lower(
          translate(
            regexp_replace(
              coalesce(t, ''),
              '[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]',
              '',
              'g'
            ),
            'أإآٱىةؤئ',
            'اااايهوي'
          )
        ),
        '[^[:alnum:][:space:]]+',
        ' ',
        'g'
      ),
      '\s+',
      ' ',
      'g'
    )
  );
$$;

-- ── Quran ────────────────────────────────────────────────────────────────────
INSERT INTO rag_documents
  (source_type, source_id, title, language, content_hash, metadata, updated_at)
SELECT
  'quran',
  'quran:' || a.id,
  'Quran ' || s.number || ':' || a.ayah_number || ' — ' || s.name_transliterated,
  'en',
  md5(coalesce(a.arabic_text, '') || '|' || coalesce(a.translation, '')),
  jsonb_build_object(
    'ayahId', a.id,
    'surah', s.number,
    'ayah', a.ayah_number,
    'juz', a.juz_number,
    'surahName', s.name_transliterated,
    'surahNameEnglish', s.name_english,
    'ref', 'Quran ' || s.number || ':' || a.ayah_number,
    'sourceName', 'QuranEnc — English Translation (Noor International Center)',
    'sourceVersion', '1.1.2',
    'publisher', 'Noor International Center',
    'url', 'https://quranenc.com'
  ),
  now()
FROM ayahs a
JOIN surahs s ON s.id = a.surah_id
ON CONFLICT (source_type, source_id) DO UPDATE
  SET title = EXCLUDED.title,
      language = EXCLUDED.language,
      content_hash = EXCLUDED.content_hash,
      metadata = EXCLUDED.metadata,
      updated_at = now();

DELETE FROM rag_chunks
WHERE document_id IN (SELECT id FROM rag_documents WHERE source_type = 'quran');

INSERT INTO rag_chunks
  (document_id, role, chunk_index, content, content_arabic, search_text,
   token_count, metadata)
SELECT
  d.id,
  'child',
  0,
  coalesce(a.translation, ''),
  coalesce(a.arabic_text, ''),
  alm_normalize(d.title || ' ' || coalesce(a.translation, '') || ' ' || coalesce(a.arabic_text, '')),
  greatest(1, ceil(length(coalesce(a.translation, '') || ' ' || coalesce(a.arabic_text, '')) / 3.6)::int),
  jsonb_build_object(
    'localId', 0,
    'parentLocalId', NULL,
    'sourceType', 'quran',
    'sourceId', d.source_id,
    'ayahId', a.id,
    'surah', s.number,
    'ayah', a.ayah_number,
    'ref', 'Quran ' || s.number || ':' || a.ayah_number
  )
FROM rag_documents d
JOIN ayahs a ON d.source_id = 'quran:' || a.id
JOIN surahs s ON s.id = a.surah_id
WHERE d.source_type = 'quran';

-- ── Tafsir ───────────────────────────────────────────────────────────────────
INSERT INTO rag_documents
  (source_type, source_id, title, language, content_hash, metadata, updated_at)
SELECT
  'tafsir',
  'tafsir:' || t.id,
  'Tafsir As-Sa''di ' || s.number || ':' || a.ayah_number || ' — ' || s.name_transliterated,
  CASE WHEN btrim(coalesce(t.english_text, '')) <> '' THEN 'en' ELSE 'ar' END,
  md5(coalesce(t.arabic_text, '') || '|' || coalesce(t.english_text, '')),
  jsonb_build_object(
    'ayahId', t.ayah_id,
    'surah', s.number,
    'ayah', a.ayah_number,
    'scholar', t.scholar_name,
    'source', t.source,
    'ref', 'Tafsir As-Sa''di ' || s.number || ':' || a.ayah_number,
    'sourceName', 'QuranEnc — Arabic Tafsir As-Sa''di',
    'sourceVersion', '1.1.2',
    'publisher', 'QuranEnc',
    'note', CASE WHEN btrim(coalesce(t.english_text, '')) <> ''
                 THEN 'English rendering is AI-assisted; the Arabic is the official edition.'
                 ELSE 'Official Arabic edition.' END,
    'url', 'https://quranenc.com'
  ),
  now()
FROM tafseer t
JOIN ayahs a ON a.id = t.ayah_id
JOIN surahs s ON s.id = a.surah_id
ON CONFLICT (source_type, source_id) DO UPDATE
  SET title = EXCLUDED.title,
      language = EXCLUDED.language,
      content_hash = EXCLUDED.content_hash,
      metadata = EXCLUDED.metadata,
      updated_at = now();

DELETE FROM rag_chunks
WHERE document_id IN (SELECT id FROM rag_documents WHERE source_type = 'tafsir');

INSERT INTO rag_chunks
  (document_id, role, chunk_index, content, content_arabic, search_text,
   token_count, metadata)
SELECT
  d.id,
  'child',
  0,
  CASE WHEN btrim(coalesce(t.english_text, '')) <> ''
       THEN t.english_text ELSE t.arabic_text END,
  coalesce(t.arabic_text, ''),
  alm_normalize(d.title || ' ' || coalesce(t.english_text, '') || ' ' || coalesce(t.arabic_text, '')),
  greatest(1, ceil(length(coalesce(t.english_text, '') || ' ' || coalesce(t.arabic_text, '')) / 3.6)::int),
  jsonb_build_object(
    'localId', 0,
    'parentLocalId', NULL,
    'sourceType', 'tafsir',
    'sourceId', d.source_id,
    'ayahId', t.ayah_id,
    'surah', s.number,
    'ayah', a.ayah_number,
    'ref', 'Tafsir As-Sa''di ' || s.number || ':' || a.ayah_number
  )
FROM rag_documents d
JOIN tafseer t ON d.source_id = 'tafsir:' || t.id
JOIN ayahs a ON a.id = t.ayah_id
JOIN surahs s ON s.id = a.surah_id
WHERE d.source_type = 'tafsir';

-- ── Hadith ───────────────────────────────────────────────────────────────────
INSERT INTO rag_documents
  (source_type, source_id, title, language, content_hash, metadata, updated_at)
SELECT
  'hadith',
  'hadith:' || h.id,
  coalesce(c.name, h.collection_id) || ' #' || h.hadith_number,
  'en',
  md5(coalesce(h.arabic_text, '') || '|' || coalesce(h.translation, '')),
  jsonb_build_object(
    'collectionId', h.collection_id,
    'collectionName', coalesce(c.name, h.collection_id),
    'hadithNumber', h.hadith_number,
    'grade', h.grade,
    'gradeReason', h.grade_reason,
    'narrator', h.narrator,
    'topics', to_jsonb(h.topics),
    'ref', coalesce(c.name, h.collection_id) || ' #' || h.hadith_number,
    'sourceName', 'Fawaz Ahmed Hadith API (mirror of the classical collections)',
    'publisher', 'Fawaz Ahmed',
    'url', 'https://github.com/fawazahmed0/hadith-api'
  ),
  now()
FROM hadiths h
LEFT JOIN hadith_collections c ON c.id = h.collection_id
ON CONFLICT (source_type, source_id) DO UPDATE
  SET title = EXCLUDED.title,
      language = EXCLUDED.language,
      content_hash = EXCLUDED.content_hash,
      metadata = EXCLUDED.metadata,
      updated_at = now();

DELETE FROM rag_chunks
WHERE document_id IN (SELECT id FROM rag_documents WHERE source_type = 'hadith');

INSERT INTO rag_chunks
  (document_id, role, chunk_index, content, content_arabic, search_text,
   token_count, metadata)
SELECT
  d.id,
  'child',
  0,
  coalesce(h.translation, ''),
  coalesce(h.arabic_text, ''),
  alm_normalize(d.title || ' ' || coalesce(h.translation, '') || ' ' || coalesce(h.arabic_text, '') || ' ' || coalesce(h.narrator, '')),
  greatest(1, ceil(length(coalesce(h.translation, '') || ' ' || coalesce(h.arabic_text, '')) / 3.6)::int),
  jsonb_build_object(
    'localId', 0,
    'parentLocalId', NULL,
    'sourceType', 'hadith',
    'sourceId', d.source_id,
    'collectionId', h.collection_id,
    'collectionName', coalesce(c.name, h.collection_id),
    'hadithNumber', h.hadith_number,
    'grade', h.grade,
    'narrator', h.narrator,
    'ref', coalesce(c.name, h.collection_id) || ' #' || h.hadith_number
  )
FROM rag_documents d
JOIN hadiths h ON d.source_id = 'hadith:' || h.id
LEFT JOIN hadith_collections c ON c.id = h.collection_id
WHERE d.source_type = 'hadith';

-- ── Edges that can be built without per-document work ───────────────────────
-- Adjacent ayahs (same surah, next ayah).
INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
SELECT a.id, b.id, 'adjacent_ayah', 0.7
FROM rag_documents da
JOIN rag_chunks a ON a.document_id = da.id AND a.role = 'child'
JOIN rag_documents db
  ON db.source_type = 'quran'
 AND db.metadata->>'surah' = da.metadata->>'surah'
 AND (db.metadata->>'ayah')::int = (da.metadata->>'ayah')::int + 1
JOIN rag_chunks b ON b.document_id = db.id AND b.role = 'child'
WHERE da.source_type = 'quran'
ON CONFLICT DO NOTHING;

-- Tafsir → ayah.
INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
SELECT tc.id, qc.id, 'tafsir_of', 1
FROM rag_documents td
JOIN rag_chunks tc ON tc.document_id = td.id AND tc.role = 'child'
JOIN rag_documents qd
  ON qd.source_type = 'quran'
 AND qd.source_id = 'quran:' || (td.metadata->>'ayahId')
JOIN rag_chunks qc ON qc.document_id = qd.id AND qc.role = 'child'
WHERE td.source_type = 'tafsir'
ON CONFLICT DO NOTHING;

-- Curated ayah ↔ hadith links.
INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
SELECT qc.id, hc.id, 'ayah_hadith', 1
FROM ayah_hadith_links l
JOIN rag_documents qd
  ON qd.source_type = 'quran'
 AND qd.source_id = 'quran:' || l.ayah_id::text
JOIN rag_chunks qc ON qc.document_id = qd.id AND qc.role = 'child'
JOIN rag_documents hd
  ON hd.source_type = 'hadith'
 AND hd.source_id = 'hadith:' || l.hadith_id::text
JOIN rag_chunks hc ON hc.document_id = hd.id AND hc.role = 'child'
ON CONFLICT DO NOTHING;

COMMIT;

-- Report.
SELECT 'documents' AS metric, count(*)::text AS value FROM rag_documents
UNION ALL SELECT 'chunks', count(*)::text FROM rag_chunks
UNION ALL SELECT 'edges', count(*)::text FROM rag_edges
UNION ALL SELECT 'embedded_chunks', count(*)::text FROM rag_chunks WHERE embedding IS NOT NULL;
