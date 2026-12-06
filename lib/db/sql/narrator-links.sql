-- Precomputed narrator -> hadith links and counts.
--
-- Building the four-signal union (narrator field, translation attribution,
-- normalised Arabic chain text, imported chain graph) for every curated
-- narrator on each request is too slow, and the profile header and hadith list
-- must always show the same number. The API fills these tables from
-- POST /api/narrators/refresh (guarded by NARRATOR_REFRESH_TOKEN) and every page
-- reads from here.
--
-- Run this file once on a fresh database before the refresh.

create table if not exists narrator_stats (
  narrator_key text primary key,
  total int not null default 0,
  field_count int not null default 0,
  translation_count int not null default 0,
  arabic_count int not null default 0,
  graph_count int not null default 0,
  updated_at timestamptz not null default now()
);

create table if not exists narrator_hadith_links (
  narrator_key text not null,
  hadith_id int not null references hadiths(id) on delete cascade,
  primary key (narrator_key, hadith_id)
);

create index if not exists narrator_hadith_links_key_idx
  on narrator_hadith_links (narrator_key);

-- Speeds up the normalised Arabic chain match used when a narrator has no
-- precomputed links (stubs and corpus-only rows). One GIN index on the phrase
-- tsquery is far faster than OR-ing several substring scans.
create index if not exists hadiths_arabic_fts
  on hadiths using gin (to_tsvector('simple', alm_normalize(arabic_text)));
