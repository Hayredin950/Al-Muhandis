-- Task I: hadith-kg narrative graph.
-- Adds the imported rijāl corpus (narrators, aliases, teacher/student
-- relations, critic statements) alongside the curated study entries.
-- Safe to re-run.

ALTER TABLE narrators
  ADD COLUMN IF NOT EXISTS external_id integer,
  ADD COLUMN IF NOT EXISTS nickname text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS laqab text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS rank text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS tabaqa integer,
  ADD COLUMN IF NOT EXISTS is_companion boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS is_stub boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS chain_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS statement_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS source_id text NOT NULL DEFAULT 'hadith-kg',
  ADD COLUMN IF NOT EXISTS curated_id text;

CREATE UNIQUE INDEX IF NOT EXISTS narrators_external_id_key ON narrators (external_id);
CREATE INDEX IF NOT EXISTS narrators_curated_id_idx ON narrators (curated_id);
CREATE INDEX IF NOT EXISTS narrators_name_arabic_idx ON narrators (name_arabic);
CREATE INDEX IF NOT EXISTS narrators_rank_idx ON narrators (rank);

CREATE TABLE IF NOT EXISTS narrator_aliases (
  id serial PRIMARY KEY,
  narrator_id integer NOT NULL REFERENCES narrators(id) ON DELETE CASCADE,
  alias text NOT NULL,
  normalized text NOT NULL,
  kind text NOT NULL DEFAULT 'name'
);
CREATE INDEX IF NOT EXISTS narrator_aliases_normalized_idx ON narrator_aliases (normalized);
CREATE INDEX IF NOT EXISTS narrator_aliases_narrator_idx ON narrator_aliases (narrator_id);

CREATE TABLE IF NOT EXISTS narrator_relations (
  id serial PRIMARY KEY,
  teacher_id integer NOT NULL REFERENCES narrators(id) ON DELETE CASCADE,
  student_id integer NOT NULL REFERENCES narrators(id) ON DELETE CASCADE,
  chain_count integer NOT NULL DEFAULT 0,
  source_id text NOT NULL DEFAULT 'hadith-kg'
);
CREATE INDEX IF NOT EXISTS narrator_relations_teacher_idx ON narrator_relations (teacher_id, chain_count DESC);
CREATE INDEX IF NOT EXISTS narrator_relations_student_idx ON narrator_relations (student_id, chain_count DESC);
CREATE UNIQUE INDEX IF NOT EXISTS narrator_relations_pair_key ON narrator_relations (teacher_id, student_id);

CREATE TABLE IF NOT EXISTS narrator_statements (
  id serial PRIMARY KEY,
  narrator_id integer NOT NULL REFERENCES narrators(id) ON DELETE CASCADE,
  critic text NOT NULL,
  quote text NOT NULL,
  verdict text NOT NULL DEFAULT '',
  source_book text NOT NULL DEFAULT '',
  source_page text NOT NULL DEFAULT '',
  source_id text NOT NULL DEFAULT 'hadith-kg'
);
CREATE INDEX IF NOT EXISTS narrator_statements_narrator_idx ON narrator_statements (narrator_id);

ALTER TABLE hadith_isnad
  ADD COLUMN IF NOT EXISTS source_id text NOT NULL DEFAULT 'parser',
  ADD COLUMN IF NOT EXISTS chain_id integer;

-- Task J: our hadith -> hadith-kg record and meaning group.
CREATE TABLE IF NOT EXISTS hadith_kg_map (
  our_hadith_id integer PRIMARY KEY REFERENCES hadiths(id) ON DELETE CASCADE,
  kg_hadith_id integer NOT NULL,
  kg_group_id integer NOT NULL,
  method text NOT NULL,
  confidence real NOT NULL,
  verified boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS hadith_kg_map_group_idx ON hadith_kg_map (kg_group_id);
CREATE INDEX IF NOT EXISTS hadith_kg_map_kg_idx ON hadith_kg_map (kg_hadith_id);

-- User reports of a wrong mapping. Reviewed manually before the map changes.
CREATE TABLE IF NOT EXISTS hadith_kg_map_reports (
  id serial PRIMARY KEY,
  our_hadith_id integer NOT NULL,
  kg_hadith_id integer,
  reason text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);

-- ── Optional: hadith-kg route graph ─────────────────────────────────────────
-- These tables hold the large read-only corpus graph and can live in a second
-- Postgres addressed by GRAPH_DATABASE_URL. `scripts/import-hadith-kg-graph.py`
-- creates them on whichever database it targets. They are listed here so a
-- single-database deployment can be provisioned from SQL alone.
--
-- kg_sanad_rawis (one row per narrator position) is intentionally NOT part of
-- the default schema: it needs ~1.2 GB and does not fit a 1 GB Neon project.
-- Routes are stored compactly as one comma-separated path per sanad instead.
CREATE TABLE IF NOT EXISTS kg_books (
  id integer PRIMARY KEY,
  name text NOT NULL,
  author_name text NOT NULL DEFAULT '',
  author_death_year integer,
  city text NOT NULL DEFAULT '',
  dar text NOT NULL DEFAULT '',
  tabaa text NOT NULL DEFAULT '',
  tasnif text NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS kg_hadiths (
  id integer PRIMARY KEY,
  book_id integer NOT NULL,
  number text NOT NULL,
  group_id integer NOT NULL,
  type text NOT NULL DEFAULT ''
);
CREATE INDEX IF NOT EXISTS kg_hadiths_group_idx ON kg_hadiths (group_id);
CREATE INDEX IF NOT EXISTS kg_hadiths_book_idx ON kg_hadiths (book_id);

CREATE TABLE IF NOT EXISTS kg_sanads (
  id integer PRIMARY KEY,
  hadith_id integer NOT NULL,
  group_id integer NOT NULL,
  hukum text NOT NULL DEFAULT '',
  length integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS kg_sanads_group_idx ON kg_sanads (group_id);
CREATE INDEX IF NOT EXISTS kg_sanads_hadith_idx ON kg_sanads (hadith_id);

-- path = rawi ids from compiler (pos 0) toward the Companion, comma-separated.
CREATE TABLE IF NOT EXISTS kg_route_paths (
  sanad_id integer PRIMARY KEY,
  path text NOT NULL
);
