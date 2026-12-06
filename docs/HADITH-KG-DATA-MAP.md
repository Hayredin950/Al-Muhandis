# hadith-kg data map

Source: `emadjumaah/hadith-kg` (CC-BY-4.0), a SQLite build of the 2017
`hadithdb` dump plus `rawa_cat.csv`. The file is **not** committed; the
importer reads it from `HADITH_KG_SQLITE` (default
`/tmp/opencode/hadith-kg.db`).

This page is the inventory required by Task J step 0. For every table it
records the columns, their meaning, where Al-Muhandis uses them, and what is
still backlog. If a column is not used, the reason is stated.

## Row counts at import

| Table | Rows |
| --- | ---: |
| `rawis` | 49,844 |
| `sanad_rawis` | 4,414,211 |
| `sanads` | 577,024 |
| `aqwal` | 127,863 |
| `alems` | 1,015 |
| `hadiths` | 715,790 |
| `books` | 425 |
| `hadith_rawis` | 3,339,040 |
| `hadith_ayas` | 117,194 |
| `meaning_groups` | 20,745 |
| `tarafs` | 20,745 |
| `topics` | 54,862 |
| `group_embedding` | 20,744 |
| `meta` | 40 |

## `rawis` — narrators

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Source narrator id. | Primary key of `narrators.id` (imported rows). |
| `name` | Full Arabic name. | `narrators.name`, `narrators.name_arabic`; alias. |
| `nickname` | Kunya or best-known short name. | `narrators.nickname`; alias (this is how `أبو هريرة` resolves). |
| `rank_no` | Ordinal of the reliability rank. | Backlog: ordering inside a rank filter. |
| `rank` | Reliability wording exactly as recorded (`ثقة`, `صدوق حسن الحديث`, `مجهول الحال`, …). | `narrators.rank`; shown as the corpus reliability, never turned into a new verdict. |
| `tabaka` | Generation layer (1 = Companion). | `narrators.tabaqa`; graph layering and generation filters. |
| `is_bukhari`, `is_muslim` | Whether the narrator appears in that collection. | Backlog: collection facets. |
| `has_ikhtilat`, `has_tadlis` | Mixed-up transmission / concealment flags. | Backlog: weakness flags; needs a sourced explanation before display. |
| `riwaya_qty` | Reported number of narrations. | Backlog: compare with our per-record counts; not displayed because the edition differs. |
| `birth_year`, `death_year` (+ `_raw`) | Dates, sometimes only a raw string. | `narrators.birth_year`, `death_year`. |
| `age_raw`, `profession`, `iqama`, `death_place` | Biographical fields. | `location` uses `iqama`/`death_place`; profession backlog. |
| `nasab` | Lineage string. | Alias index. |
| `is_stub` | Placeholder created from chain text when the source never described the narrator. | `narrators.is_stub`; profiles say “no biography yet”. |

## `alems` — critics (the scholars who graded narrators)

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Critic id. | Joined from `aqwal.alem_id`. |
| `name`, `nickname`, `shuhra`, `laqab` | Critic names. | `narrator_statements.critic` (display name). |
| `tabaka`, `death_year`, `rank` | Critic generation and rank. | Backlog: critic profile pages. |
| `aqwal_qty` | Number of statements. | Backlog: critic index ordering. |
| `notes` | Free note from the source (often “not counted among the jarh wa ta'dil scholars”). | Backlog: suppress non-critics when showing sourced verdicts. |

## `aqwal` — critic statements

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Row id. | Imported into `narrator_statements`. |
| `alem_id` | Critic. | Resolved to a critic name. |
| `rawi_id` | Narrator being judged. | `narrator_statements.narrator_id`. |
| `qawl` | The statement text. | `narrator_statements.quote`. |

**Important limitation.** The source records **no book, volume or page** for
these statements. Task I forbids unsourced verdicts, so the API counts them
but does not present them as sourced jarh wa ta'dil. `source_book` and
`source_page` are empty until a bibliographic source is added. The profile
shows the corpus `rank` with its dataset attribution and, for Companions, one
sourced note on the principle of their uprightness.

## `sanads` — one transmission route

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Route id. | `hadith_isnad.chain_id` and graph route ids. |
| `hadith_id` | `hadiths.id` this route belongs to. | Join to a mapped hadith/meaning group. |
| `matn_no` | Matn variant number. | Backlog: variant grouping. |
| `matn` | Grade/type string in practice (`صحيح`). | Backlog: compare with our grade. |
| `hukum` | The source's chain ruling text. | Shown as the source analysis when a mapped chain is opened. |
| `group_id` | Meaning group. | **Core**: all narrations of the same hadith. |
| `takhrij` | Source takhrij id. | Backlog: cross-reference. |
| `max_rank` | Highest rank number in the route. | Backlog: route sorting. |
| `length` | Distinct narrators in the route. | Backlog: route complexity. |

## `sanad_rawis` — ordered narrator positions in a route

| Column | Meaning | Use |
| --- | --- | --- |
| `sanad_id` | Route. | Graph route membership. |
| `pos` | `0` = compiler/author, ascending toward the Companion. | Edge direction: `pos+1` is the teacher of `pos`. |
| `rawi_id` | Narrator. | Node id after merge. |

The importer aggregates consecutive positions into `narrator_relations`
(`teacher_id = pos+1`, `student_id = pos`, `chain_count`). 298,700 distinct
pairs. The graph API derives the full paths from `sanad_rawis` directly; the
relation table powers narrator profiles.

## `hadiths` — the corpus records

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Source hadith id. | `hadith_kg_map.kg_hadith_id`. |
| `book_id` | `books.id`. | Collection mapping. |
| `no_inbook` | Number in that printed edition. | Number-first mapping candidate. |
| `page_no` | Page. | Backlog: citation page. |
| `type_no`, `type` | Marfu'/mawquf/etc. | Backlog: attribution filters. |
| `matn_no` | Variant number. | Backlog. |
| `matn` | Grade/type string in practice. | Backlog. |
| `group_id` | Meaning group. | **Core**: other routes and other books. |
| `takhrij` | Takhrij id. | Backlog. |
| `taraf_nass` | The matn without the isnad. | Matn-fallback mapping and “other routes”. |
| `nass` | Full text with isnad. | Mapping verification; isnad display. |
| `matn_start`, `matn_end` | Character offsets of the matn in `nass`. | Clickable isnad vs matn separation. |

## `books` — printed editions

| Column | Meaning | Use |
| --- | --- | --- |
| `id` | Book id. | Collection mapping. |
| `name` | Arabic title. | Source label. |
| `author_no`, `author_name`, `author_death_year` | Compiler. | Graph leaf label and tooltip. |
| `city`, `dar`, `tabaa` | Publication data. | Citation line. |
| `tasnif_no`, `tasnif` | Genre. | Backlog: filter to the six books. |
| `hadith_qty` | Declared count. | Backlog: coverage check. |

## `hadith_rawis` — narrator mentions with offsets

| Column | Meaning | Use |
| --- | --- | --- |
| `hadith_id` | Hadith. | Join from a mapped hadith. |
| `seq` | Mention order. | Ordering. |
| `rawi_id` | Narrator. | Clickable name. |
| `start`, `end` | `[start,end)` character offsets into `hadiths.nass`. | **Core**: make the Arabic isnad names clickable without re-parsing. |

## `hadith_ayas` — Quran quotes inside a hadith

| Column | Meaning | Use |
| --- | --- | --- |
| `hadith_id` | Hadith. | Join from a mapped hadith. |
| `seq` | Quote order. | Ordering. |
| `start`, `end` | Offsets into `hadiths.nass`. | Quran links from the hadith text. |

Backlog: resolve the offsets to ayah keys. The offsets give the span; the ayah
match needs a Quran text index, which is not built yet.

## `meaning_groups` and `tarafs` — the same hadith across books

| Column | Meaning | Use |
| --- | --- | --- |
| `meaning_groups.id` | Group id. | Graph key: one graph per group. |
| `taraf_id` | Representative matn. | Header text. |
| `nass` | Representative matn. | Header text. |
| `sahaba_qty` | Declared number of Companion roots. | **Verify live**: the source says the counts drifted; we compute live counts instead. |
| `repeat_qty` | Declared number of repeats. | Same. |
| `is_qudsi`, `matn_no` | Flags. | Badge. |
| `tarafs.id`, `nass`, `matn`, `group_id` | Representative text and group. | Header and “other routes”. |

## `topics` — topic tree

| Column | Meaning | Use |
| --- | --- | --- |
| `id`, `name`, `parent_id`, `level`, `lft`, `rgt`, `tree_id` | Nested-set topic tree. | Backlog: topic pages/filters. |
| `group_id` | Meaning group attached to the topic. | **Core for Task J**: topic → meaning group → routes. |

## `group_embedding` — vector per meaning group

| Column | Meaning | Use |
| --- | --- | --- |
| `group_id` | Meaning group. | Join. |
| `model`, `dim` | `gemini-embedding-001`, 768. | Backlog. |
| `vector` | BLOB of 768 floats. | **Blocked**: our `rag_chunks.embedding` is `vector(1536)`; a dimension change and index rebuild are required before semantic search can use it. |

## `meta` — provenance

| Key | Meaning | Use |
| --- | --- | --- |
| `source`, `built_by`, `cleaned_at` | Provenance. | `/sources` and the data-mode badge. |
| `report.*` | Build QC counts. | Backlog: import QC page. |
| `sanads.length`, `sanad_rawis.pos` | Semantics of those columns. | Documented above. |
| `meaning_groups.counts`, `rawis.is_stub` | Caveats. | Documented above. |

## What is used now, and what is backlog

**Used now:** `rawis`, `sanad_rawis`, `sanads`, `hadiths`, `books`, `aqwal`,
`alems`, `meaning_groups`, `tarafs`, `hadith_rawis` (offsets), `topics`
(group links), `meta` (provenance).

**Backlog with reasons:**

- `group_embedding` — dimension conflict (`768` vs `vector(1536)`); needs an
  index rebuild and an eval before semantic search.
- `hadith_ayas` — offsets are imported, but ayah resolution needs a Quran text
  index; until then the UI can only show “Quran quote at this span”.
- `is_bukhari` / `is_muslim` / `riwaya_qty` / `has_ikhtilat` / `has_tadlis` —
  useful facets, but they are source claims without a printed citation, so they
  stay out of user-facing verdicts until sourced.
- `profession`, `age_raw`, `birth_year_raw` — biographical colour; lower
  priority than the chain graph and profile correctness.
- `takhrij`, `matn_no`, `max_rank`, `length`, `page_no`, `tasnif` — citation and
  sorting metadata; imported for the graph but not yet surfaced.
- `alems.notes` — needed to separate actual critics from merely listed
  transmitters before any critic statement is shown as a verdict.
