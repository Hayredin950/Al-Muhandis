-- Task L — lifespans, places and meeting evidence.
--
-- Apply with:
--   psql "$DATABASE_URL" -f lib/db/sql/people.sql
--
-- The API stays canonical for curated values (artifacts/api-server/src/data/people.ts);
-- these tables are the queryable projection used by the timeline, map and
-- meeting views. Every row keeps its source and confidence. No row is deleted.

create table if not exists person_dates (
  id serial primary key,
  person_key text not null,
  kind text not null check (kind in ('birth', 'death')),
  from_ah integer not null,
  to_ah integer not null,
  from_ce integer not null,
  to_ce integer not null,
  source text not null,
  confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
  unique (person_key, kind)
);

create table if not exists places (
  key text primary key,
  name text not null,
  lat double precision,
  lng double precision,
  aliases text[] not null default '{}'
);

create table if not exists person_places (
  id serial primary key,
  person_key text not null,
  place_key text not null references places (key) on delete cascade,
  role text not null,
  from_ah integer,
  to_ah integer,
  source text not null,
  unique (person_key, place_key, role, source)
);

-- Per-edge evidence tier for teacher-student relations.
alter table narrator_relations
  add column if not exists evidence_tier text;
alter table narrator_relations
  add column if not exists evidence_source text;
alter table narrator_relations
  add column if not exists evidence_confidence text;

-- Key-based edge evidence works even before the large graph is imported.
create table if not exists edge_evidence (
  student_key text not null,
  teacher_key text not null,
  tier text not null check (tier in ('attested', 'listed', 'likely', 'possible', 'impossible', 'disputed')),
  source text not null,
  confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
  primary key (student_key, teacher_key)
);

-- Gazetteer ────────────────────────────────────────────────────────────────
insert into places (key, name, lat, lng, aliases) values
  ('makkah',  'Makkah',  21.4225, 39.8262, array['Mecca', 'مكة']),
  ('madinah', 'Madinah', 24.4672, 39.6111, array['Medina', 'المدينة']),
  ('kufa',    'Kufa',    32.0333, 44.4000, array['الكوفة']),
  ('basra',   'Basra',   30.5085, 47.7804, array['البصرة']),
  ('damascus','Damascus',33.5138, 36.2765, array['Dimashq', 'دمشق']),
  ('fustat',  'Fustat',  30.0061, 31.2306, array['Cairo', 'الفسطاط']),
  ('yemen',   'Yemen',   15.5527, 48.5164, array['اليمن']),
  ('baghdad', 'Baghdad', 33.3152, 44.3661, array['بغداد']),
  ('nishapur','Nishapur',36.2133, 58.7958, array['Naysabur', 'نيسابور']),
  ('bukhara', 'Bukhara', 39.7747, 64.4286, array['بخارى'])
on conflict (key) do nothing;

-- Curated dates ────────────────────────────────────────────────────────────
insert into person_dates (person_key, kind, from_ah, to_ah, from_ce, to_ce, source, confidence) values
  ('abu-huraira', 'birth', -19, -19, 603, 603, 'al-Isaba; Siyar Aʿlam al-Nubala (19 years before Hijrah)', 'medium'),
  ('abu-huraira', 'death', 57, 59, 677, 679, 'al-Isaba; Siyar Aʿlam al-Nubala (reported 57–59 AH)', 'medium'),
  ('umar-ibn-khattab', 'birth', -40, -40, 583, 583, 'al-Isaba (about 40 years before Hijrah)', 'medium'),
  ('umar-ibn-khattab', 'death', 23, 23, 644, 644, 'al-Isaba; al-Tabari, Tarikh (23 AH)', 'high'),
  ('alqama-ibn-waqqas', 'birth', 1, 5, 622, 626, 'al-Isaba (estimated from tabaqa; medium confidence)', 'low'),
  ('alqama-ibn-waqqas', 'death', 60, 65, 680, 685, 'al-Isaba (reported death after 60 AH)', 'low'),
  ('hasan-basri', 'birth', 21, 21, 642, 642, 'Siyar Aʿlam al-Nubala (21 AH)', 'high'),
  ('hasan-basri', 'death', 110, 110, 728, 728, 'Siyar Aʿlam al-Nubala (110 AH)', 'high'),
  ('bukhari', 'birth', 194, 194, 810, 810, 'Siyar Aʿlam al-Nubala (194 AH)', 'high'),
  ('bukhari', 'death', 256, 256, 870, 870, 'Siyar Aʿlam al-Nubala (256 AH)', 'high'),
  ('abu-hanifa', 'birth', 80, 80, 699, 699, 'Siyar Aʿlam al-Nubala (80 AH)', 'medium'),
  ('abu-hanifa', 'death', 150, 150, 767, 767, 'Siyar Aʿlam al-Nubala (150 AH)', 'high'),
  ('malik-ibn-anas', 'birth', 93, 93, 712, 712, 'Siyar Aʿlam al-Nubala (93 AH)', 'high'),
  ('malik-ibn-anas', 'death', 179, 179, 795, 795, 'Siyar Aʿlam al-Nubala (179 AH)', 'high')
on conflict (person_key, kind) do update set
  from_ah = excluded.from_ah,
  to_ah = excluded.to_ah,
  from_ce = excluded.from_ce,
  to_ce = excluded.to_ce,
  source = excluded.source,
  confidence = excluded.confidence;

-- Person → place ────────────────────────────────────────────────────────────
insert into person_places (person_key, place_key, role, from_ah, to_ah, source) values
  ('abu-huraira', 'makkah', 'born', null, null, 'al-Isaba'),
  ('abu-huraira', 'madinah', 'lived', 7, 59, 'al-Isaba'),
  ('umar-ibn-khattab', 'makkah', 'born', null, null, 'al-Isaba'),
  ('umar-ibn-khattab', 'madinah', 'died', 1, 23, 'al-Isaba'),
  ('alqama-ibn-waqqas', 'madinah', 'lived', null, null, 'al-Isaba'),
  ('hasan-basri', 'madinah', 'born', null, null, 'Siyar Aʿlam al-Nubala'),
  ('hasan-basri', 'basra', 'lived', 30, 110, 'Siyar Aʿlam al-Nubala'),
  ('bukhari', 'bukhara', 'born', null, null, 'Siyar Aʿlam al-Nubala'),
  ('abu-hanifa', 'kufa', 'lived', null, null, 'Siyar Aʿlam al-Nubala'),
  ('malik-ibn-anas', 'madinah', 'lived', null, null, 'Siyar Aʿlam al-Nubala')
on conflict (person_key, place_key, role, source) do nothing;

-- Edge evidence (student > teacher) ───────────────────────────────────────
insert into edge_evidence (student_key, teacher_key, tier, source, confidence) values
  (
    'alqama-ibn-waqqas',
    'umar-ibn-khattab',
    'attested',
    'Sahih al-Bukhari 1: the chain uses the hearing wording (sami''tu) between alqama and Umar.',
    'high'
  ),
  (
    'hasan-basri',
    'abu-huraira',
    'disputed',
    'al-Dhahabi, Siyar Aʿlam al-Nubala; Ibn Hajar, Tahdhib al-Tahdhib (entry on al-Hasan al-Basri).',
    'medium'
  )
on conflict (student_key, teacher_key) do nothing;
