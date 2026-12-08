# Task ledger — Al-Muhandis

This file is the durable memory for the project. Every request gets a task.
Statuses: `Not started` · `In progress` · `Blocked` · `Done`.

Raw requests land in [`USER-ASKS.md`](./USER-ASKS.md) first; this ledger holds the
scoped, committed work. Before starting anything, check the open asks in
`USER-ASKS.md` — the newest request is rarely the only one still owed.

## Current focus

1. **T-025** UI and data-quality hardening — done and live-verified; the Clerk
   layout regression and sidebar accordion were fixed after the first pass, and
   only a visual browser pass remains.
2. **T-007** Full-stack deployment (Neon/schema/seed done; Clerk live check).
3. **T-003** Evidence-first study system (RAG modes, corpus, citations).
4. **T-004 / T-005 / T-006** Hadith-isnad, Quran-preservation, and fiqh layers.
5. **T-008** Performance and UX polish.
6. **T-021 live drill** when an AI key exists (code and mocked tests are done).

Recently closed: **T-022** (IslamHouse brief + reply), **T-023**
(Islamic-science research), **T-024** (deep source catalog), **T-021**
(provider registry).

Resume with `pnpm session:brief`, then read `SESSION.md`.

---

## Open tasks

### T-025 — UI and data-quality hardening

**Status:** Done (2026-12-05, commits `88a2c31`, `f016cfc`, `a1613fd`, `1b29a05`, plus the Clerk/sidebar regression fix)
**Touches:** `artifacts/al-muhandis/src`, `artifacts/api-server/src`,
`docs/STATUS.md`, `USER-ASKS.md`
**Done (working tree)**
- Sidebar: one scroll container with a single-open accordion (opening a group
  collapses the others); System is a normal collapsible group inside the same
  scroll region, so nothing is hidden under the fixed user row; navigating
  opens the group that owns the route; visible boundaries; Admin only when
  signed in, disabled notice otherwise.
- Admin privacy: `requireAdmin` guards the full collection list and every
  collection/item mutation; the SPA gate checks `/api/collections` before
  rendering the editor.
- Grade pages: `/api/hadith/summary` is DB-only; `Da'if Jiddan` and `Ḥasan
  Ṣaḥīḥ` are derived from `grade_reason`; `/api/hadith/by-grade/:grade` is
  DB-only and returns a real zero with an explanatory empty state.
- Flashcards: load a random real page from
  `/api/hadith/collections/:id/hadiths`, filter unreadable rows, show an error
  state.
- Isnad: rewritten parser includes every narrator and the Companion, appends
  the Prophet ﷺ as `role: "prophet"`; narrator DB, icons and legend distinguish
  Prophet from Companion.
- Mushaf: `/api/quran/pages/:page` (604 pages from Quran.com, local translation
  merge), Surah/Page toggle, jump-to-page, vertical word-by-word panel, and
  verse-level As-Sa'di tafsir.
- Clerk: colours/branding only — native card spacing/sizing restored, own
  logo, Account dialog themed via `userProfileProps`, provider footer/popover
  badge hidden, and the old dark `colorNeutral` override removed so popover
  actions stay readable; sign-in/sign-up titles localized.
**Remaining**
- Visual check of the signed-in Account dialog. Playwright/Chromium now
  verifies the sidebar accordion, the fixed user row, the mobile nav, and the
  sign-in card (logo, dark/light theme, no “Secured by Clerk”); automated
  sign-up is stopped by Clerk's Turnstile check, so the Account dialog itself
  still needs a manual signed-in view.
- Page-level verification of more isnad chains across collections.

---

### T-026 — Narrator web and profile pages (Master Plan Phase 1)

**Status:** In progress (code + typecheck/build done; live verification after deploy)
**Touches:** `artifacts/api-server/src/routes/narrators.ts`,
`artifacts/api-server/src/data/narrators.ts`,
`artifacts/al-muhandis/src/pages/narrators.tsx`,
`artifacts/al-muhandis/src/pages/narrator.tsx`,
`artifacts/al-muhandis/src/lib/narrators.ts`, `components/isnad-map.tsx`
**Done**
- `/api/narrators` lists the 100 curated entries with real corpus counts,
  generation/reliability filters and a source block.
- `/api/narrators/:id` returns biography, jarh wa ta'dil statements with the
  critic named, resolved teachers/students, and verified `hadith_isnad` links.
- `/api/narrators/:id/hadiths` labels whether a row matched the narrator field
  or only the chain text; `/network` returns a teacher/student graph.
- `/narrators` and `/narrators/:id` pages, sidebar entry, isnad-map deep links.
**Remaining**
- Live verification of the list, Abu Huraira profile, and Bukhari 1 links.
- The full 49,819-narrator hadith-kg graph is not imported; the page says so.

### T-027 — Classical tafsir tabs and related verses (Master Plan Phase 3)

**Status:** In progress (code + typecheck/build done; live verification after deploy)
**Touches:** `artifacts/api-server/src/routes/quran.ts`, `pages/surah.tsx`,
`lib/quran-study.ts`
**Done**
- `/api/quran/ayahs/:id/tafsirs` returns six published editions (Ibn Kathir,
  Ma'arif, Muyassar, Tabari, Qurtubi, Sa'di) from Quran.com API v4, with author,
  language, direction, source URL and a six-hour server cache.
- `/api/quran/ayahs/:id/related` ranks related ayat by transparent
  translation-token overlap and names the method.
- The reader shows classical tafsir tabs and a related-verses panel.
**Remaining**
- asbab al-nuzul ingestion and tafsir cross-reference/embedding signals.
- Live panel check against production.

### T-028 — Audio lock-screen controls, A-B loop, recitation check, PWA shell (Master Plan Phase 4/8)

**Status:** In progress (code + typecheck/build done; browser check after deploy)
**Touches:** `contexts/audio-player.tsx`, `components/audio-player.tsx`,
`components/recitation-recorder.tsx`, `lib/speech-recognition.ts`,
`public/sw.js`, `src/main.tsx`
**Done**
- Media Session metadata (surah, ayah, human reciter, own brand artwork) and
  play/pause/prev/next/seek handlers.
- A-B loop inside the current ayah with a visible 0:00–0:00 control.
- Recitation check via the browser Web Speech API: Arabic normalisation,
  look-ahead alignment with edit-distance tolerance, word coverage, missed and
  extra words, and an explicit “practice aid, not a tajweed ruling” label.
- PWA service worker: app-shell offline fallback, cache-first hashed assets,
  stale-while-revalidate for read-only Quran/hadith APIs; auth/admin and writes
  are never cached.
**Remaining**
- Word-level timings and forced alignment (Phase 4) are not implemented.
- Recitation check runs on the browser recogniser, not a Quran-tuned Whisper
  worker; accuracy targets await a labelled test set.

### T-029 — Retrieval evaluation and ranking fix (Master Plan Phase 5/8)

**Status:** In progress (dataset validated; baseline measured; new ranking needs a live run)
**Touches:** `scripts/eval/questions.json`, `scripts/eval-retrieval.mjs`,
`routes/search.ts`, `docs/EVAL.md`
**Done**
- 100-question Quran evaluation set with canonical expected references and an
  explicit “starter set — needs domain review” label.
- Runner measures recall@k, top-1 and MRR against the live search API and exits
  non-zero below the gate.
- Baseline on `3761340`: recall@10 28.0%, top-1 12.0%, MRR 0.182. Root cause
  found: the candidate query sliced the first 120 physical rows, so later
  surahs could never be returned.
- Fix: fetch every matching ayah and rank with IDF weights plus hit and length
  tie-breakers.
**Remaining**
- Run the eval after deploy and record the measured result.
- Hadith questions, reranker, embeddings, grouped answers and image search.

---

### T-030 — Unified search quality: relevance, grades, grouping, golden tests

**Status:** In progress
**Touches:** `artifacts/api-server/src/routes/search.ts`,
`artifacts/api-server/src/routes/hadith.ts`, seed/import scripts,
`artifacts/al-muhandis/src/pages/search.tsx`, `scripts/eval*`, `docs/STATUS.md`
**Acceptance criteria**
- Golden query “Seven people whome Allah put under his throne” returns Bukhari
  660 and Muslim 1031 in the top 3, with no irrelevant padding; numbering
  verified against the imported DB.
- Retrieval removes generic stop words, requires a minimum share of meaningful
  tokens, adds phrase/proximity scoring and a relevance floor, expands
  shade/throne and seven/sab'a, and collapses duplicate matn.
- Grades come from the source edition with the grader named; no grade is
  inferred from commentary. Re-check Tirmidhi #1775, #1776, #1751, #1755.
- Results UI: best-match card, grouped Quran/Hadith, highlighted matched
  snippet (not full commentary), honest empty state. AI summary only after
  retrieval, with numbered citations and the exact disclaimer.
- At least 20 golden queries (English and Arabic) are in the eval set; a live
  run is recorded in `docs/STATUS.md` before Done.
**Notes**
- Real embedding similarity is now unblocked: the column is `halfvec(768)` and
  the resumable backfill (`POST /api/rag/backfill` or `rag-embed`) fills it.
  Until the backfill finishes, the API labels the method it actually used
  rather than claiming semantic search.

---

### T-031 — hadith-kg narrator import and ID-resolved chains (Task A)

**Status:** In progress (spike first)
**Touches:** `scripts/src/*`, `lib/db/src/schema/*`,
`artifacts/api-server/src/routes/narrators.ts`,
`artifacts/api-server/src/utils/isnad-parser.ts`,
`artifacts/al-muhandis/src/pages/narrators.tsx`
**Acceptance criteria**
- hadith-kg size/licence spike recorded (CC-BY-4.0, author credited).
- Narrators imported (~49,819), plus `sanad_rawis` chain links, `aqwal`
  (critics) and `tabaqat`; counts come from the link table.
- Our hadiths map to hadith-kg by collection + number, then matn fallback;
  chains resolve by narrator ID, not the 100-row name table.
- Chain rendering has no duplicate Companion step and uses the real connector
  to the Prophet; the Prophet is never labelled a Companion.
- Tirmidhi 1834 renders all 7 narrators + the Prophet with no duplicates;
  Shu'ba, Aisha and Ali show non-zero records.
- Narrators page searches all narrators and paginates; the 100 curated bios
  remain the featured set.
- `docs/STATUS.md` row verified live.

### T-032 — Mushaf page correctness and book feel (Task B)

**Status:** Done (2026-12-07, commit `d96b742`; `tests/task-b.spec.ts` 9/9 live)
**Touches:** `artifacts/api-server/src/routes/quran.ts`,
`artifacts/al-muhandis/src/pages/*mushaf*`, `src/pages/surah.tsx`,
router, `public/`
**Acceptance criteria**
- Header (surah, juz, hizb, page) derives from the page's first verse key on
  every page change and always agrees with the page.
- Page lives in the URL (`/mushaf/page/N`); opening a surah in page mode jumps
  to its start page.
- Playwright checks: page 1 Al-Fatiha, page 2 Al-Baqarah, Al-A'raf starts on
  its verified Madani page, page 604 An-Nas.
- 15-line Madani layout only after QUL/Quran.com line-data + font licence is
  verified; otherwise the existing page mode is used and labelled.
- Frame/margins, surah banner, centred bismillah, header, footer page number,
  hizb markers, paper theme, RTL swipe/page-flip, two-page spread on wide
  screens, last-page memory.
- Translation and tajweed colours are toggles, off by default in page mode.

**Done**
- `artifacts/api-server/src/data/quran-pages.ts` holds the first page of all
  114 surahs, verified on 2026-12-07 against Quran.com v4
  `/verses/by_key/{surah}:1?fields=page_number`; `/api/quran/surahs` and
  `/api/quran/surahs/:id` return `startPage`, and the page-mode surah list
  jumps to it.
- `/api/quran/pages/:page` now returns `pageMeta` derived from the page's first
  verse: first/last verse key, surah (English + Arabic), juz, hizb,
  `startsSurah`, `endsSurah`. Verified: page 1 = 1:1 Al-Fatihah Juz 1; page 2 =
  2:1 Al-Baqarah; page 151 = 7:1 Al-A'raf Juz 8 / Hizb 16; page 604 =
  112:1–114:6 Juz 30.
- Reader: `/mushaf/page/N` is canonical and next/previous/jump update it; bare
  `/mushaf` resumes the last page only when the reader left in page mode; the
  header (surah, juz, hizb, page) uses `pageMeta`, not the last sidebar pick; the
  sheet renders a surah banner, centred bismillah, hizb markers, footer page
  number and paper theme; translation/tajweed are off by default; a ≥1280px
  screen opens a real two-page spread (facing page fetched); RTL swipe turns
  pages; last page/mode persist in `localStorage`.
- No 15-line Madani font is bundled. (Superseded by Task N: the default is now
  the KFGQPC printed-page artwork; this QUL line sheet remains the Text fallback.)
- Fixed a clamp bug where an absent URL page (`/mushaf`) became page 1 and
  overwrote the saved page, and a desktop backdrop that intercepted page
  controls; the index now offsets the reader on desktop instead of covering it.
- `tests/task-b.spec.ts` **9/9 live** at `d96b742`; screenshots
  `docs/screenshots/task-b/page-{1,604}-{390,1440}.png`.

### T-034 — AI safety and sharh rules (Audit Task D)

**Status:** Done (2026-12-07, commit `14ccda7`)
**Done**
- New pure guard `artifacts/api-server/src/lib/ai-safety.ts`: strips leaked
  persona/system-prompt blocks, removes raw LaTeX delimiters and commands, and
  removes verse- or hadith-length Arabic plus long quoted translations. Every
  generating route runs the guard before returning.
- Scripture is never model-typed: `/ai/tafseer`, `/ai/hadith-sharh` and the
  chat route return typed `quote` objects built from the database row; a
  tampered quote fails `verifyQuote` and the canonical text wins.
- `/api/ai/hadith-sharh/:id` returns a published `sharh` from the database
  before calling the model. `/api/ai/hadith-fiqh/:id` never generates: it
  reports `no-sourced-fiqh-text` for an authentic hadith and `weak-grade` (no
  ruling) for Da'if/Munkar/Mawdu'/Matruk.
- The hadith page loads AI only on request, renders Markdown (not preformatted
  text), shows the database quote with "Inserted from the database, not typed
  by the model", and shows one disclaimer bar. The old client-side AI fiqh
  extractor is gone, so the page never calls `/api/ai/chat` for fiqh.
- Ask Scholar now shows one disclaimer bar; the RAG prompt no longer appends a
  duplicate disclaimer and forbids LaTeX.
- `tests/task-d.spec.ts` **11/11 live** at `71a65b8` (pure filter, tampered
  quote, request-only loading, database quote, weak-grade caution, sourced-only
  fiqh, one disclaimer, backend contract).
- **Live check:** `/api/ai/hadith-sharh/56` (Tirmidhi #4, Da'if) generated via
  NVIDIA with `weakGrade: true`, quote `tirmidhi:4`, and no persona, LaTeX or
  verse-length Arabic. `/api/ai/hadith-fiqh/1` returned
  `no-sourced-fiqh-text`; `/api/ai/hadith-fiqh/56` returned `weak-grade`.
**Touches:** `artifacts/api-server/src/lib/ai-safety.ts`, `routes/ai.ts`,
`artifacts/al-muhandis/src/pages/hadith-detail.tsx`, `pages/ask-scholar.tsx`,
`components/markdown-renderer.tsx`, `lib/rag/src/answer.ts`, `docs/STATUS.md`
**Acceptance**
- No persona/prompt echo; markdown rendered; no raw LaTeX.
- Model never types Quran/hadith text: quotes are inserted from the DB by key/id
  and post-checked; a test fails when a quoted verse differs.
- AI sharh/fiqh load only on request, behind a labelled AI badge; published sharh first.
- Da'if/Munkar/Mawdu' ⇒ explanation and grading only, no rulings; fiqh panel only
  when a sourced fiqh text is retrieved.
- One disclaimer bar.

### T-035 — Narrator and hadith linkage (Audit Task E)

**Status:** Done (2026-12-07, commit `cc6b1ae`; `tests/task-e.spec.ts` 6/6 live at `0a46f8d`)
**Done**
- `GET /api/narrators/:id` returns `kunyaSharedWith` — every other curated
  narrator who uses the same kunya, with name, generation, death year and
  region. The explorer card marks the kunya "shared"; the profile shows a
  "Shared kunya — not an identifier" note naming the person and linking to the
  namesake.
- `verifiedChainLinks` now comes from the imported chain graph count
  (`hadithCountBreakdown.graph`), keyed by narrator ID. The old name-string
  join against the relational isnad table was removed, so a name can never be
  presented as a verified link. The profile labels the signal "Chain graph (ID)"
  and says the other three signals are attribution, not a verified edge.
- A transient corpus lookup failure no longer takes the curated profile down:
  the route serves the curated biography and the stored count.
- Acceptance data: Isa ibn Maymun (`isa-ibn-maymun`, kunya Abu Musa) = 32
  records; Abu Musa al-Ash'ari (`abu-musa-ashari`, same kunya) = 587 records;
  the two link sets have **0** overlapping hadith IDs.
- `tests/task-e.spec.ts` **6/6 live** at `0a46f8d`: disjoint lists, explorer/profile/list
  count parity, shared-kunya API disambiguation, both profiles render and link
  the note, header/list count parity in the UI, explorer "shared" badge and
  card count.
**Touches:** `routes/narrators.ts`, `pages/narrator.tsx`, `pages/narrators.tsx`,
`lib/narrators.ts`, `tests/task-e.spec.ts`, `docs/STATUS.md`

### T-036 — UI redesign (Audit Task F)

**Status:** Done and verified live at `d2fa1dd` (`tests/task-f.spec.ts` 11/11)
**Touches:** `artifacts/al-muhandis/src/components/*`, `pages/*`, `index.css`
**Acceptance**
- F1 tokens, type scale, contrast, shared grade/citation/source/AI components.
- F2 six-item rail, mobile bottom tabs, omnibar.
- F3 Quran three modes, docked study panel, sticky player.
- F4 hadith one-page sticky nav, grading table, source-first sharh.
- F5 narrator explorer/profile and chain inspector.
- F6 search/ask page; F7 home/settings.
- Screenshots at 390px, 820px and 1440px; Playwright checks; STATUS rows.
- **Done:** six-item desktop rail + mobile bottom tabs + one-tap search; shared
  `PageHeader` and token utilities on `/search`, `/settings`, `/narrators`;
  Quran Arabic/Translation/Study modes with a docked study panel and fixed
  player; hadith sticky tab nav, grading table (Scholar/Verdict/Source) and
  source-first note; narrator chain inspector. `tests/task-f.spec.ts` **11/11
  live** at `d2fa1dd`; Task B/C/E spot checks 29/29 live; screenshots
  `docs/screenshots/task-f/` at 390/820/1440.
**Touches:** `components/layout.tsx`, `components/page-header.tsx`,
`pages/surah.tsx`, `pages/hadith-detail.tsx`, `pages/narrator.tsx`,
`components/audio-player.tsx`, `index.css`, `tests/task-f.spec.ts`

### T-037 — Content audit (Audit Task G)

**Status:** Done and verified live at `b38885e` (`tests/task-g.spec.ts` 7/7)
**Touches:** `pages/weak-hadiths.tsx`, `pages/sources.tsx`, `pages/topics.tsx`,
`pages/settings.tsx`, `pages/home.tsx`, `hooks/use-settings.ts`,
`api-server/src/services/islamic-content.ts`, `tests/task-g.spec.ts`
**Acceptance**
- Weak Hadith Encyclopedia reviewed entry by entry; every named verdict with
  source reference; missing Weak count added.
- Sources/Credits list Quran.com, Fawaz mirror, QUL, Aladhan and tafsir editions.
- Estimated counts and "Most studied" removed.
- Calendar observances neutrally labelled or optional.
- Settings shows the real AI providers.
- **Done:** the stats row now shows **Total 97 · Fabricated 21 · Very Weak 22 ·
  Weak 45 · No Basis 9** (the missing Weak bucket added). Every entry renders a
  "Verdict & source" block; the 33 entries whose verdicts had no edition number
  gained a specific `source` citation drawn from their own explanation (e.g.
  al-Ḥākim's Mustadrak, Bukhari #159, Quran 97:4) instead of a vague "Scholars
  of hadith". Sources/Credits adds Quran.com, Fawaz Ahmed, QUL and Aladhan (the
  existing tafsir editions remain). Topics drops "Most Studied" and every
  `~N hadiths` estimate. Home's Islamic calendar is already neutral ("Calendar
  dates, not religious obligations") and now has a Settings opt-out
  (`showCalendar`). Settings reads `/api/status` and shows the real chat
  provider/model, embeddings and provider order — the hardcoded "GPT-5 Mini" is
  gone. `tests/task-g.spec.ts` **7/7 live** at `b38885e`; Task C/F spot checks
  23/23 live; screenshots `docs/screenshots/task-g/` at 390/1440.

### T-038 — Canonical routing, deep links and global search (Audit Task H)

**Status:** In progress
**Touches:** `artifacts/al-muhandis/src/App.tsx`,
`artifacts/al-muhandis/src/lib/refs.ts`,
`artifacts/al-muhandis/src/components/global-search.tsx`,
`artifacts/al-muhandis/src/components/layout.tsx`,
`artifacts/al-muhandis/src/pages/surah.tsx`,
`artifacts/al-muhandis/src/pages/mushaf.tsx`,
`artifacts/al-muhandis/src/pages/search.tsx`,
`artifacts/al-muhandis/src/pages/not-found.tsx`,
`artifacts/api-server/src/routes/search.ts`, `vercel.json`, `docs/STATUS.md`
**Acceptance**
- Canonical URLs: `/quran/:surah`, `/quran/:surah/:ayah`,
  `/quran/:surah/:from-:to`, `/quran/:surah/:ayah/tafsir/:source`,
  `/mushaf/page/:n`, `/hadith/:collection/:number`, `/narrators/:id`,
  `/search?q=&scope=`.
- Legacy `/surah/:n`, `/surah/:n/:a`, `/surah/:n:a` and `/quran/:n:a` redirect.
- `parseRef()` handles `Quran 2:255`, `2:255`, `2:255-257`, `Bukhari 1`,
  `bukhari:1`; one `refToUrl()` builds every reader link; a test rejects
  hand-built reader URLs.
- `/quran/2/255` scrolls to, highlights and opens the study panel for 255;
  a range highlights every ayah. Unknown/out-of-range references show a
  friendly page naming what was asked, the nearest valid reference and a
  search box.
- Global search on every page (desktop top bar, mobile full-screen), `/` and
  Ctrl/Cmd+K, page-aware scope chip, instant jump results (surah, `2:255`,
  `Bukhari 1`, narrator), grouped top matches, Enter → `/search?q=&scope=`,
  voice/image icons inside the input, Search removed from Discover.
- Playwright: `/surah/2` redirect, `/quran/2/255` highlight,
  `/quran/2/999` nearest-reference page, `/hadith/bukhari/1`, hard-refresh
  deep link, header scope on `/quran/2`, `/hadith/bukhari`, `/`, and every
  Ask Scholar citation chip resolves to 200.
- `vercel.json` catch-all keeps every non-`/api` path on the SPA.

### T-039 — Madhhab and comparative-fiqh module (plan + phased build)

**Status:** Pending (module and tasks added to `docs/MASTER-PLAN.md`)
**Touches:** `docs/MASTER-PLAN.md`, `docs/ISLAMIC-SCIENCE.md`, `SOURCES.md`,
`docs/STATUS.md`, `apps/api` fiqh routes, `artifacts/al-muhandis/src/pages/madhhab*`
**Acceptance**
- Module J in the Master Plan covers foundations, history, the four schools,
  fiqh tracks and masalah pages, with a source list marked “verify licence and
  edition”.
- Every ruling cites its school text (book, chapter, page), evidence (ayah,
  hadith with grade, Companion report, ijma', qiyas) and the reason for
  difference; the app never declares one view correct.
- “My madhhab” reorders without hiding; coverage is computed from reviewed
  rows (not estimates) and shown per track.
- A named qualified second reviewer and date are required before a masalah
  moves from Demo/Unreviewed to Verified.
- Hadith pages show “Used in these masail”; ayat al-ahkam link to their
  masail; chains, grades and narrators feed the evidence section.
- AI retrieves and summarises only sourced fiqh text with citations; when
  nothing matches it returns “No sourced answer; ask a scholar.”
- Zaydi, Ja'fari and Ibadi schools, if included, get their own sources and the
  same neutral layout in a later opt-in phase.

### T-041 — Full hadith-kg usage and branching chain graph (Task J)

**Status:** In progress (data inventory first)
**Touches:** `lib/db/sql/*`, `lib/db/src/schema/*`, `scripts/import-hadith-kg.py`,
`scripts/map-hadith-kg.py`, `artifacts/api-server/src/routes/hadith.ts`,
`artifacts/api-server/src/routes/chains.ts`,
`artifacts/al-muhandis/src/pages/hadith-chains.tsx`,
`artifacts/al-muhandis/src/components/chain-graph.tsx`,
`docs/HADITH-KG-DATA-MAP.md`, `docs/STATUS.md`
**Acceptance**
- `docs/HADITH-KG-DATA-MAP.md` inventories every hadith-kg table and column,
  says where the UI uses it, or lists it as backlog with a reason.
- `hadith_kg_map` stores our hadith → kg hadith with method and confidence;
  number-first, normalised Arabic matn fallback; the reader shows how a record
  was mapped and offers a wrong-mapping report.
- One directed graph per hadith/meaning group: narrators merged by ID, edges
  carry route counts and source chains, Prophet at the root, several Companion
  roots, compilers as leaves, unresolved names kept as nodes, early stops marked
  incomplete (mursal/mu'allaq only when the data says so).
- Facts computed from chains (per-generation counts, madar, corroborating
  routes) are labelled as computed; gharib/aziz/mashhur only where counts
  support them, with the counts shown.
- Layered top-down ELK layout cached per meaning group; inspector, path
  highlight, collapse/expand, book/grade filters, weakest link, in-graph
  narrator search, mini-map, zoom, SVG export; “n routes hidden by filter”
  never silently cuts; routes table agrees row for row.
- Graphs over ~300 nodes open a summary with progressive “show all”.
- Offsets make isnad names clickable; Quran offsets feed Quran links; meaning
  groups feed other routes and collapsed search results; topic tree and tabaqa
  feed pages/layering; critic statements feed narrator pages.
- `/hadith/:collection/:number/chains?focus=:narratorId` deep link.
- Tests: Bukhari 1 shows Umar, Alqama, Muhammad ibn Ibrahim al-Taymi and Yahya
  ibn Said al-Ansari then fans out; “whoever lies about me deliberately” shows
  many Companion roots; UI edge/chain counts equal database counts; truncated
  chain shows a marker; graph and routes table agree; Playwright at 390, 820
  and 1440px; `docs/STATUS.md` rows.

### T-043 — The Messenger ﷺ, the Companions and the scholarly tiers (Task K)

**Status:** Done — verified locally 2026-12-06; awaiting push/deploy recheck
**Verified by:** `tests/task-k.spec.ts` 9/9 (people hub, Prophet separate
entity, sourced Seerah with no portrait, Companion honorific/notes/no jarh chip,
filters exclude Prophet/Companion, every grade chip links to its grader,
Isra'iliyyat three categories, 390/1440 layout). API: `/api/people` 122 people
across 8 tiers, `/api/seerah` 15 sections, `/api/israiliyyat` 3 categories,
`/api/narrators/prophet` → 404 with `seerahUrl`.
**Touches:** `lib/db/src/schema/*`, `lib/db/sql/*`,
`artifacts/api-server/src/data/narrators.ts`,
`artifacts/api-server/src/data/people.ts` (new),
`artifacts/api-server/src/routes/narrators.ts`,
`artifacts/api-server/src/routes/chains.ts`,
`artifacts/api-server/src/routes/hadith.ts`,
`artifacts/al-muhandis/src/pages/*` (people hub, seerah, companion),
`artifacts/al-muhandis/src/components/*` (honorific, chain graph),
`tests/task-k.spec.ts`, `docs/STATUS.md`
**Acceptance**
- The Prophet ﷺ is not a row in the narrators table and never appears in the
  explorer, filters, counts, grade fields or "linked records"; he is a separate
  entity with no grade/teachers/students.
- One people model with multi-role tags and a primary tier: companion, tabii,
  tabi_tabiin, madhhab_imam, hadith_compiler, hadith_critic, grader, narrator
  (e.g. Ahmad ibn Hanbal = compiler + imam + critic).
- Companions never show a thiqa/saduq/da'if chip; they show "Companion" with a
  sourced note on the principle of their uprightness. No "Unidentified" on a
  Companion node. "Prophet" and "Companion" are removed from the grade filter.
- Sourced Seerah section: timeline (birth, revelation, Makkah, Ta'if, Isra' and
  Mi'raj, Hijrah, Madinah, key events, Farewell Hajj, death), modes of wahy,
  miracles, hardship, shama'il, virtues/titles, Sunnah linked to graded hadith,
  Quran verses about him, and the Companions around him. No free AI text.
- Every chain root is a "Messenger of Allah ﷺ" banner that reports how many
  Companions narrate from him in this graph, uses the connector actually in the
  isnad, and links to Seerah; no grade and no invented connector.
- Companion directory and profiles: honorific (radiyallahu 'anhu/'anha), kunya,
  tribe, conversion, Hijrah, battles, virtues with Quran/hadith references,
  narration count, death/burial, teachers/students; groups (Ten promised
  Paradise, Muhajirun, Ansar, Ahl Badr, Ahl al-Suffa, Mothers of the Believers,
  Ahl al-Bayt, younger Companions); "Companions and the Quran" tab.
- Directories/profiles for Successors (incl. the Seven Jurists of Madinah),
  Imams of the schools, Hadith imams/compilers, Critics and contemporary
  Graders (methodology, works); every grade chip links to its grader profile.
- People hub with tabs (Companions, Successors, Imams of the schools, Hadith
  imams, Critics, Graders, All narrators) plus a Seerah entry.
- Adab enforced in code: an honorific helper adds ﷺ after the Messenger's name
  everywhere, the correct honorific for Companions/scholars, never truncated;
  no images of the Prophet, Companions or angels; AI quotes cited text only.
- Tests: the Prophet is absent from narrator lists/counts; chains start with
  the banner; Companion nodes never show "Unidentified" or a thiqa chip; every
  grade links to a grader; Playwright at 390px and 1440px; `docs/STATUS.md` rows.

### T-042 — Split the hadith-kg graph into a second Postgres (storage)

**Status:** Done — the graph was imported into the main DB instead (now 843 MB after `VACUUM FULL`, index pruning and the embedding backfill, leaving ~181 MB under the 1 GB ceiling)
**Touches:** `lib/db/src/index.ts`, `artifacts/api-server/src/routes/chains.ts`,
`artifacts/api-server/src/routes/hadith.ts`,
`scripts/import-hadith-kg-graph.py`, `lib/db/sql/narrator-graph.sql`,
`docs/DATABASE-ARCHITECTURE.md`, `docs/STATUS.md`
**Acceptance**
- `GRAPH_DATABASE_URL` creates a second pool; when unset, `graphPool === pool`
  so single-database deployments keep working.
- Graph endpoints read `kg_*` from `graphPool`; the mapping stays in the main DB;
  no cross-database SQL join (fetched by `kg_group_id`, merged in code).
- Importer prefers `--graph`, `GRAPH_DATABASE_URL`, then the main DB; it copies
  `kg_books`, `kg_hadiths`, `kg_sanads` and `kg_route_paths` (no 4.4M-row table).
- Measured sizes and the vector plan recorded in `docs/DATABASE-ARCHITECTURE.md`.
- Done: the four `kg_` tables (`425 / 715,790 / 577,024 / 577,024`) and their
  indexes, including the GIN path index, now live in the main DB. Production
  `/api/hadith/bukhari/1/chains` resolves group 319 / 557 narrators / 356 routes
  with no `GRAPH_DATABASE_URL`. The second-pool code path remains for a future
  move if the 1 GB ceiling is reached.

### T-040 — Narrator completeness, chain resolution and mobile profile (Task I)

**Status:** In progress (logged)
**Touches:** `artifacts/api-server/src/routes/narrators.ts`,
`artifacts/api-server/src/routes/hadith.ts`, `lib/db/src/*`,
`scripts/import-hadith-kg*`, `artifacts/al-muhandis/src/pages/narrators.tsx`,
`artifacts/al-muhandis/src/pages/narrator.tsx`,
`artifacts/al-muhandis/src/components/isnad-map.tsx`, `docs/STATUS.md`
**Acceptance**
- hadith-kg narrators (~49,819), chain links, teachers/students and critic
  statements imported; coverage shown honestly as `narrators resolved in this
  chain: n of m`; unresolved names get a stub page from chain data labelled
  “no biography yet”, never a dead-end “not in database”.
- Per-narrator alias table (Arabic, transliteration variants, kunya, nasab,
  honorifics); Arabic normalisation strips honorifics, so `Abu Hurairah (ra)`,
  `Abu Huraira` and `أبو هريرة` resolve to one ID.
- Truncated chains (Nawawi 40, Qudsi) show “Companion only; no chain in this
  collection”, link to the same hadith's full chain in Bukhari/Muslim when
  mapped, and invent no connector. “Arabic isnad text” is renamed to its real
  content.
- One linked-record count query feeds list, header and hadith section; teacher/
  student lists come from chain links with counts and paging.
- Jarh wa ta'dil chips use real verdict terms only; each statement has critic,
  quote and book/volume/page; unsourced statements removed; Companions get one
  sourced note on the principle of their uprightness; disputed hearing flagged.
- Mobile profile is header + tabs (Biography, Jarh wa ta'dil, Network, Hadith)
  or collapsible sections; Arabic name right-aligned and sized; one grade chip;
  full search placeholder; no dead card space; scroll-to-top never covers text.
- Playwright: Nawawi 9 shows Abu Hurairah identified and links to his profile;
  header/hadith counts match; students list multiple entries with paging; the
  three spellings open the same profile; no teacher/student card is unlinked;
  390px layout checks; `docs/STATUS.md` rows.

### T-033 — Trust and polish pass (Task C)

**Status:** Done (2026-12-06, commit `22b7ab7`)
**Done**
- `ayahs.footnotes` added (SQL + Drizzle), `scripts/src/backfill-quran-footnotes.ts`
  stored **1,613 notes** from the same QuranEnc edition; the seeder now writes
  footnotes on future imports. The reader renders `[n]` as a numbered superscript
  that opens a note panel; mushaf, search, related verses, hadith-related ayahs
  and hifz strip the markers.
- Home and `/hadith` show the same `36,472` total from `/api/status` +
  `/api/hadith/summary`; Bukhari/Muslim are labelled "Collection-level:
  authentic by scholarly consensus" with no "Unknown" badge; Abu Dawud #10 and
  #19 render "Disputed" with Al-Albani, Abdul Hamid, al-Arnaut and Zubair Ali
  Zai named.
- Mushaf juz now comes from the page's first verse and matches the surah list
  (page 50 / Ali 'Imran = Juz 3; page 151 / Al-A'raf = Juz 8); the old
  `SURAHS_WITH_KNOWN_JUZ` map was off by one and is corrected.
- The reader has a translation edition selector (English Noor / Amharic
  Muhammad Sadiq) backed by `/api/quran/surahs/:id/translation`; Amharic is no
  longer a tafsir tab. Default Arabic is 30px, translation is higher contrast,
  and both sizes remain user-controlled.
- Related verses now come from tafsir cross-references + embedding similarity
  (`/api/quran/ayahs/:id/related`, cosine ≥ 0.50, lexical overlap only builds
  the candidate pool); the panel is hidden when nothing clears the threshold.
  The Sa'di (EN) failure state names the missing AI service and offers the
  Arabic edition. Classical tafsir renders without a nested scroll container.
- `scripts/src/audit-quran-words.ts` checks stored word glosses against
  Quran.com and proves the live fallback; 16 stored rows are orphaned from the
  old id scheme and never served, so the reader uses Quran.com directly.
- The isnad tab shows the chain text only (not the whole matn again) and the
  single "About Isnād Science" collapsible note.
- Home order is Continue Reading → Daily Ayah → Search; the practice teaser and
  quick-jump tiles that duplicated the sidebar are removed. `/quran/daily-ayah`
  now uses count + offset instead of loading all 6,236 rows.
- The reader's translation label follows the text actually shown: an Amharic
  request that fails falls back to English and is labelled English.
- `tests/task-c.spec.ts` **14/14 live** at `5019a5f`, including translation
  selector, Amharic fallback, tafsir scroll, Sa'di failure, related-signal
  fixtures, home order and the isnad note. Screenshots at 390/1440 were
  recaptured from the live site into `docs/screenshots/`.
- Live related-verse check: `/api/quran/ayahs/376/related` returns four tafsir
  cross-references, excludes the verse itself, and names the absent embedding
  key; production has no embedding key, so semantic matches are honestly
  reported as unavailable.
**Touches:** `artifacts/api-server/src/routes/*`, `artifacts/al-muhandis/src/pages/*`,
`artifacts/al-muhandis/src/components/*`, `scripts/eval/*`, `docs/STATUS.md`
**Acceptance criteria**
- Home stats, grade overview and collection counts all read
  `/api/hadith/summary` and `/api/status`; values use thousands separators;
  a test proves home totals equal the Hadith page totals.
- Every grade shows its grader (e.g. "Al-Albani: Daif"); the headline is never
  derived from commentary; disagreement renders "Disputed" with each verdict;
  Abu Dawud #10 (Munkar vs Daif) and #19 re-checked; Bukhari/Muslim shown as
  "Collection-level: authentic by scholarly consensus" and excluded from the
  Sahih count or footnoted; no "Unknown" badge on collection cards.
- Quran reader: QuranEnc footnotes render as superscripts with a
  popover/panel, no raw `[n]`; larger default Arabic, higher-contrast
  translation, font-size control; Amharic moved to the translation selector;
  Sa'di (EN) unavailable state fixed or hidden; related verses replaced by
  tafsir cross-references + embedding similarity and hidden when low; tafsir
  opens in a drawer/expanded panel with no nested scroll.
- Mushaf juz derives from page + verse and matches the surah list (Al-A'raf Juz
  8, Ali 'Imran Juz 3); word-by-word glosses checked against Quran.com.
- Hadith chain tab merges the two "About isnad" blocks into one collapsible
  note, shows the Arabic isnad once, and keeps the Task A chain tree.
- Home order: Continue reading → Daily ayah → Search; sidebar-duplicating
  tiles removed.
- Playwright: totals match across pages; no `/\[\d+\]/` on the Quran reader;
  grader names on every graded hadith. Screenshots + `docs/STATUS.md` rows.

### T-001 — Blank page on Vercel

**Status:** Done (2026-12-05, commits `acef05c` + `aa87ca2` + `2cc9217`)
**Reported:** 2026-12-05
**Acceptance criteria**
- `https://al-muhandis.vercel.app/` renders the app shell (not a white page).
- No uncaught page errors on `/`, `/quran`, `/hadith`, `/search`,
  `/ask-scholar`, `/sources`.
- When the API is absent, pages show an empty/error state instead of crashing.
- JS assets are served as `application/javascript`, not `text/html`.

**Work notes**
- Root cause 1: `manualChunks` split React internals and caused
  `Cannot set properties of undefined (setting 'Children')`. Removed the manual
  chunking; rely on Vite defaults + route-level `lazy()`.
- Root cause 2: static hosts rewrite `/api/*` to `index.html`; the generated
  client returned HTML as data, so `.filter`/`.map` crashed. `customFetch` now
  throws on HTML success bodies.
- Root cause 3: the real `ClerkProvider` with no key tried to load Clerk's CDN
  bundle and blocked rendering. `src/lib/auth.tsx` now uses Clerk only when a key
  exists and otherwise provides read-only stubs.
- Verified on the live deployment: `/`, `/quran`, `/hadith`, `/search`,
  `/ask-scholar`, `/sources`, `/sign-in` render with no page errors.

### T-003 — Evidence-first study system

**Status:** In progress (foundation shipped; content layer pending)
**Acceptance criteria**
- A user can ask a question and receive an answer whose claims link to the exact
  Quran verse, tafsir passage, hadith, or scholarly note.
- One question may combine evidence from Quran, tafsir, and multiple hadith.
- Citations are clickable and open the reader at the right place.
- If the user knows the concept but not the reference, semantic + lexical
  retrieval finds the evidence.
- Answers show source edition, grade, and the AI disclaimer.

**Done so far**
- `lib/rag` hybrid retrieval (light/long/graph), deterministic router, parent
  child chunks, Arabic normalisation, retrieval cache, citation payloads.
- Ask Scholar UI: mode chips, SSE meta/citations, clickable citation chips,
  feedback.
- Postgres schema + pgvector SQL migration.
- n8n ingest/ask/graph-refresh workflows and docs.

### T-004 — Hadith science knowledge layer

**Status:** Not started
**Touches:** lib/db, lib/rag, artifacts/api-server, artifacts/al-muhandis/src/pages
**Scope**
- Isnad (chain) model: hadith → narrator links with position, transmission
  wording (`haddathana`, `akhbarana`, `an`, …), and direction.
- Narrator biographies: name, kunya, birth/death, teachers, students, locations,
  reliability, jarh wa ta'dil statements, and source of each statement.
- Grading model: grade, grading scholar, reason, and the specific defect
  (`'illah`, `shudhudh`, `inqita'`, `tadlis`, `ikhtilat`, …).
- Concept articles: sahih, hasan, da'if, mawdu', munkar, shadhdh, mutawatir,
  ahad, musnad, mursal, munqati', mudallas, etc.
- Chain explorer UI: visual isnad tree with narrator cards and reliability.
- Cross-links: hadith ↔ narrator ↔ topic ↔ Quran verse.
- Data sources: existing `narrators`, `hadith_isnad` tables; HadeethEnc grades;
  Fawaz grade metadata; add scholarly references with attribution.

### T-005 — Quran preservation and revelation knowledge layer

**Status:** Not started
**Touches:** lib/db, lib/rag, artifacts/api-server, artifacts/al-muhandis/src/pages
**Scope**
- Per-surah and per-ayah knowledge: revelation place/time, order, occasion
  (`asbab al-nuzul`), who narrated the occasion, and source.
- Collection history: memorisation during the Prophet's life, writing,
  Abu Bakr's compilation, Uthman's standardisation, and the evidence cited.
- What the Prophet ﷺ said about the Quran; sayings/actions of the Companions,
  Tabi'in, and later scholars.
- Tafsir comparison: official Arabic As-Sa'di plus other editions where
  licensing permits; clearly label AI-assisted English.
- UI: "About this ayah" panel, revelation timeline, collection-history articles,
  and clickable references.

### T-006 — Fiqh and madhhab comparison layer

**Status:** Not started
**Scope**
- Four schools (Hanafi, Maliki, Shafi'i, Hanbali) plus note-worthy historical
  schools and where they differ.
- Topic pages: purification, prayer, zakat, fasting, Hajj, family, transactions,
  ethics.
- For each issue: evidence (Quran/hadith), school positions, reasoning, and
  disagreement etiquette. Never issue a personal fatwa.
- Cross-link to relevant ayat and hadith with grades.

### T-007 — Full-stack deployment

**Status:** In progress (database migrated and seeded; Clerk + RAG verification pending)
**Touches:** vercel.json, artifacts/api-server, lib/api-client-react, docs
**Done (2026-12-05)**
- Neon project `mute-wind-04620158` (branch `production`) migrated with Drizzle
  and `lib/db/sql/rag_pgvector.sql`.
- Full Quran imported: 6,236 ayahs / 114 surahs (QuranEnc `english_saheeh`
  v1.1.2).
- Full hadith mirror imported: 36,432 rows across 7 collections plus Nawawi 40.
- `/api/status` reports `mode: "database"`, `schemaReady: true`, and live
  content counts; `/api/quran/surahs/3/ayahs` and `/api/quran/surahs/18/ayahs`
  return 200.
**Remaining**
- Build the RAG vector index with an embedding key (`rag-index`).
- Verify the Clerk sign-in/sign-out flow live.
- Verify bookmarks/journal/admin against the live DB.
**Acceptance criteria**
- Postgres with pgvector, migrations applied, official content seeded, RAG index
  built.
- API deployed (Vercel serverless or Node host) with env vars.
- Frontend points at the API; `/api/rag/stats` reports a populated corpus.
- Smoke tests pass for `/`, `/quran`, `/hadith`, `/ask-scholar`.

### T-008 — Performance and UX polish

**Status:** In progress
**Done so far**
- Route-level lazy loading; removed the broken manualChunks.
- Retrieval and embedding caches; incremental indexing; bounded context.
**Next**
- Measure initial JS and LCP on the deployed site.
- Add empty-state components for API-unavailable pages.
- Add skeletons where queries fail, not just while loading.

### T-009 — Static fallback content for offline/demo mode

**Status:** Not started
**Scope**
- Decide whether to ship a small read-only Quran + curated HadeethEnc dataset
  for demo/offline reading when no API is configured.
- Keep it clearly labelled and generated from official sources with attribution.
- Respect size and licensing; prefer build-time generation over hand-copied text.

### T-017 — Brand assets and social preview

**Status:** Done (2026-12-05, commit `59dbc3d`)
**Touches:** artifacts/al-muhandis/public, artifacts/al-muhandis/index.html, docs/BRANDING.md
**Scope**
- Replace the placeholder favicon (a plain `#FF3C00` square) and the م-only logo
  with a real geometric mark.
- Replace the 1280×720 screenshot `opengraph.jpg` with a designed 1200×630 card.
- Keep the navy + amber palette already used by the UI.
- Do not let an image model draw Arabic; generate geometry and typeset language.

**Done so far**
- `docs/BRANDING.md` with copy-paste prompts and the export set.
- Open Graph and Twitter meta tags in `artifacts/al-muhandis/index.html`.
- Three maintainer-supplied brand images: a navy/gold arch banner, a meem-mihrab
  book icon, and a mihrab book emblem. Copied into `public/brand/` and wired
  into the favicon/app icons, sidebar mark, home hero, and OG card.

**Acceptance criteria**
- Icon set: 1024/512/192/32 PNG + ICO + maskable, readable at 16 px.
- Favicon, sidebar logo, and PWA icons all use the new mark.
- `opengraph.jpg` is 1200×630 and under 300 KB.
- `curl` shows the tags; a real crawler debugger renders the card.
- The social card contains no garbled Arabic or misspelled Latin text.

### T-018 — Demo data mode so the static site shows real content

**Status:** Done (2026-12-05, merged in `292c050`)
**Touches:** scripts, docs, artifacts/al-muhandis/src, lib/api-client-react
**Why:** The live deployment has no database or API, so `/quran`, `/hadith`,
`/mushaf`, and search render empty states. A small, attributed, build-time
snapshot lets the demo be honest and useful, and the real API can take over
later without a rewrite.

**Scope**
- **Research first:** confirm the QuranEnc and HadeethEnc terms permit bundling a
  subset; record the licence and attribution in `SOURCES.md`.
- Build-time fetch script with a bounded subset and a committed JSON snapshot
  carrying edition/version/source metadata.
- Frontend fallback chain: API → bundled snapshot → empty state. Never silently
  mix; show a “Demo subset · source · not the full corpus” banner.
- Keep Arabic text byte-for-byte from the source; no hand transcription.
- Tests: snapshot shape, ayah/hadith counts match the source, Playwright shows
  content on `/quran`, `/quran/2`, `/hadith`, `/mushaf`, `/search`, no page
  errors, and the AI disclaimer is present wherever AI text appears.
- Update `docs/STATUS.md` from Blocked to Demo with the evidence.

**Verified (live, `292c050`)**
- `scripts/src/build-demo-snapshot.ts` writes an attributed snapshot from
  QuranEnc `english_saheeh` (Noor International Center v1.1.2) and HadeethEnc.
- `/api/status` reports `mode: "demo"`, 114 surah metadata entries, 9 surahs with
  text, 178 ayahs, and 11 hadiths, plus both sources with edition/URL.
- `/api/quran/surahs` → 200 (114), `/api/quran/surahs/1/ayahs` → 200 (7),
  `/api/quran/surahs/3/ayahs` → 404 `demo_subset_limited` (honest limit, not a
  fake empty page), `/api/hadith/collections` and
  `/api/hadith/collections/hadeethenc/hadiths` → 200, `/api/search?q=mercy` → 200.
- The `DataModeBanner` labels the demo subset; source links are visible.

**Acceptance criteria**
- A visitor with no API sees real Quran text, translation, and graded hadith,
  clearly labelled as a subset with source links.
- When `DATABASE_URL`/API arrive, the same UI serves the full corpus with no code
  change on the reader path.
- No unlicensed text is committed; attribution is visible in the UI.

---

### T-020 — Deploy the Express API as Vercel functions

**Status:** Done (2026-12-05, merged in `292c050`)
**Touches:** api, vercel.json, artifacts/api-server, lib/db, lib/api-client-react, docs
**Why:** The static SPA used to rewrite `/api/*` to `index.html`. A Vercel
function now serves the real Express app, including demo mode when no database
is configured.

**Scope**
- Vercel Node handler that delegates to the Express app.
- `vercel.json` routes functions before the SPA fallback.
- Make `@workspace/db` import-safe without `DATABASE_URL`; return JSON errors for
  DB routes instead of crashing the cold start.
- `/api/status` (mode, database, commit) and `/api/healthz`.
- Verify on a real deployment: function responds, SPA still renders, a missing
  DB produces 503 or an explicit demo response (not an HTML shell).
- Document env vars and the API host decision.

**What shipped**
- `artifacts/api-server/src/vercel.ts` exports the Node handler; `build.mjs`
  esbuild-bundles it to `dist/vercel.mjs`.
- `api/index.mjs` is a thin plain-JS wrapper. `vercel.json` rewrites
  `/api/:path*` → `/api?path=:path*`; the wrapper restores `req.url`.
- This avoids two real Vercel/pnpm failures: `@vercel/node` type-checking pnpm's
  transitive types, and a catch-all `api/[...path].mjs` route compiling to only
  one path segment.

**Verified (live, `292c050`)**
- `/api/status` → 200 JSON (`mode: "demo"`, `runtime: "vercel"`,
  `environment: "production"`, `commit: "292c050"`).
- `/api/healthz`, `/api/quran/surahs`, `/api/quran/surahs/1/ayahs`,
  `/api/hadith/collections`, `/api/search?q=mercy` → 200 JSON.
- `/api/ai/chat` → 503 JSON `ai_unavailable`; `/api/does-not-exist` → 404 JSON.
- `/`, `/quran`, `/hadith`, `/sources` → 200 HTML.
- `pnpm run typecheck`, both builds, CI, and the Vercel preview pass.

**Acceptance criteria**
- `https://al-muhandis.vercel.app/api/status` returns JSON.
- `/api/quran/surahs` returns demo data or 503 JSON, never the SPA shell.
- Static routes `/`, `/quran`, `/hadith` still render.
- `pnpm run typecheck` and CI pass.

---

### T-021 — Multi-provider AI: NVIDIA NIM + Gemini with retries and fallback

**Status:** In progress — code + 8 mocked checks pass; live NVIDIA chat Verified, live Gemini fallback drill pending
**Touches:** lib/integrations-openai-ai-server, artifacts/api-server, lib/rag, docs/NVIDIA.md, docs/STATUS.md
**Why:** The user wants free NVIDIA NIM endpoints plus Gemini with multiple
keys, retries, and fallback across models/keys for RAG. A single hard-coded
`OPENAI_API_KEY` is brittle and cannot demonstrate resilience.

**Scope**
- Provider registry: ordered list of `{provider, baseUrl, model, keyEnv, kind}`.
- Server-side key pool per provider (`NVIDIA_API_KEY`, `NVIDIA_API_KEY_2`, …,
  `GEMINI_API_KEY`, `GEMINI_API_KEY_2`, …); never expose keys to the browser.
- Retry with exponential backoff + jitter on 429/5xx/timeouts; rotate keys
  before retrying the same model; then fall through to the next model/provider.
- Separate model roles: chat/reasoning, embedding, rerank, safety.
- `/api/status` reports which providers are configured and which model role is
  active, without printing key values.
- `/api/ai/chat` returns `503 ai_unavailable` when no provider is configured,
  and a labelled, cited answer when one is.
- Verify every claim with a live call when a key exists; otherwise record it as
  Blocked with the exact test command.

**Acceptance criteria**
- A request succeeds through the fallback chain when the first key/model fails
  in a simulated test.
- No key appears in client bundles, logs, or API responses.
- The AI disclaimer is present on every AI answer.
- `docs/NVIDIA.md` separates official-doc facts from unverified claims.

**What shipped**
- `lib/integrations-openai-ai-server/src/providers.ts`: ordered
  provider/model/key registry; key pools (`BASE`, `BASE_2…9`, `BASE_KEYS`);
  same-key retry with jittered backoff on 408/409/429/5xx/timeouts; immediate
  key rotation on 401/403; model then provider fallback; 5-failure/60 s circuit
  breaker; role separation (chat/embed/rerank/safety); NVIDIA rerank; embeddings
  with **no cross-model fallback**; non-secret `getAIStatus()`.
- `artifacts/api-server/src/routes/ai.ts` and `routes/health.ts` wired;
  `/api/status` now includes `aiProviders`, `/api/ai/chat` returns
  `503 ai_unavailable` when unconfigured.
- `lib/rag/src/answer.ts` and `lib/rag/src/embeddings.ts` use the registry.
- `scripts/src/test-provider-fallback.ts`: **8 checks pass**
  (`pnpm --filter @workspace/scripts test:providers`), covering key rotation,
  same-key retry, model fallback, NVIDIA→Gemini fallback, streaming fallback,
  circuit breaker, no-key error, and non-secret status.
- `docs/NVIDIA.md` §3.5 records what was implemented; §6 keeps the live-call
  rows Blocked with the exact commands.

**Remaining (Blocked, not a code gap):** run the live NVIDIA/Gemini drill once
`NVIDIA_API_KEY`/`GEMINI_API_KEY` exists in Vercel, then move the AI rows in
`docs/STATUS.md` to Verified.

---

### T-022 — IslamHouse invitation: verify, brief, and reply safely

**Status:** Done (2026-12-05) — research and reply draft in `docs/PARTNERSHIP.md`; the maintainer sends the email
**Reported:** 2026-12-05 (audit of `user-asks.txt`)
**Why:** Abdullah Radman of IslamHouse.com / QuranEnc.com / HadeethEnc.com
invited the project to become a partner. The user asked for deep research, a
brief, and a recommendation, and it was never recorded or delivered.
**Touches:** docs, README, SOURCES.md
**Scope**
- Verify the sender, organisation, and the claims in the email against official
  pages (`islamiccontent.org`, `dev.islamiccontent.org`,
  `github.com/IslamHouse-API`, QuranEnc/HadeethEnc terms).
- Write `docs/PARTNERSHIP.md`: who they are, what they offer, what “partner”
  likely means, what it does not mean, and the open questions to ask.
- Draft a reply the maintainer can send: confirm the project name, state what we
  need (API access, confirmation of attribution terms, written permission for
  app-store distribution), ask for written confirmation, and explicitly decline
  exclusivity, payment, or endorsement claims.
- Include the safety rules: no keys/tokens/OTPs, branding limited to source
  credit, no claim that they endorse the AI output.

**What shipped**
- `docs/PARTNERSHIP.md`: verified that the sender, the three sites, the free-use
  policy, the GitHub org, and the developer platform (APIs, MCP server, SDK) are
  real; separated likely meanings of “partner” from what it does not mean; and
  included a ready-to-send reply plus a decision checklist.
- The reply asks only for a definition, written confirmation, attribution
  wording, update notifications, MCP/SDK stability, and a corrections channel.
  It explicitly declines exclusivity, payment, and endorsement claims.

**Acceptance criteria**
- Every factual claim is linked to an official page.
- The reply never sends a secret and never agrees to exclusivity or payment.
- The user is told exactly what to send and what to decide; the agent does not
  email on the user's behalf.

### T-023 — Islamic-science research foundation

**Status:** Done (2026-12-05) — `docs/ISLAMIC-SCIENCE.md`
**Reported:** 2026-12-05 (audit of `user-asks.txt`)
**Why:** The user asked for deep research on hadith science, Quran preservation
and revelation, narrator criticism, scholars, madhhabs, and fiqh. T-004/T-005/
T-006 model the data and UI but no research document exists to ground them.
**Touches:** docs, lib/db, lib/rag
**Scope**
- `docs/ISLAMIC-SCIENCE.md`: hadith structure (isnad/matn), grading, `'ilal`,
  narrator criticism (`jarh wa ta'dil`), the major collections and their
  methodologies, and the history of hadith collection.
- Quran: revelation, memorisation and writing during the Prophet's life, Abu
  Bakr's compilation, Uthman's standardisation, and the cited evidence.
- The four madhhabs and where they differ, with fiqh examples that link back to
  Quran/hadith evidence.
- Separate established history, scholarly disagreement, and AI-assisted summary.
  Cite a source for every historical claim; never invent a chain or a grade.

**What shipped**
- `docs/ISLAMIC-SCIENCE.md`: a label discipline (`Established` / `Differed` /
  `Design` / `Verify`), Quran revelation and collection with Bukhari 4986/4987,
  hadith structure and grading, 'ilal and narrator criticism, the major
  collections, the history of collection, the four madhhabs with worked examples
  of ikhtilaf, a schema mapping for T-004/T-005/T-006, and a verification
  backlog.
- Hadith numbers Bukhari 660, 4986, 4987 and Muslim 1031a were checked on
  `sunnah.com` on 2026-12-05; other references are by work/chapter until a fixed
  edition is chosen.

**Acceptance criteria**
- The document is organised as a source map for T-004/T-005/T-006, not a fatwa.
- Each section lists the references and the tables/UI it feeds.
- Anything unverified is labelled or omitted.

---

## Done

- **T-024** Deep evaluation of every supplied resource.
  `docs/SOURCES-CATALOG.md` covers all 173 URLs from the maintainer's dump
  (160 unique after duplicates/malformed entries): verified facts, licence,
  usefulness, concrete integration path, and an Adopt/Adapter/Enrichment/
  Reference/Evaluate/Reject verdict. It names the primary chain (QuranEnc →
  HadeethEnc → Quran Foundation → AlQuran Cloud), the isnad enrichment path
  (emadjumaah + isnady + Sanadset), and the rejected sources with reasons.
- **T-020** Deploy the Express API as Vercel functions. `api/index.mjs` +
  `dist/vercel.mjs`, `/api/:path*` rewrite, `/api/status`, demo mode. Verified
  live on `292c050` (`mode: "demo"`, `runtime: "vercel"`, JSON on every route,
  SPA still renders).
- **T-018** Demo data mode. Attributed QuranEnc/HadeethEnc snapshot (114 surah
  metadata, 9 surahs with text, 178 ayahs, 11 hadiths), demo router, visible
  "Demo subset" banner, honest 404 for uncovered surahs. Verified live on
  `292c050`.
- **T-019** Parallel collaboration and task claims: `.agent/claims.json`,
  `pnpm task status|suggest|claim|release|who`, a claims section in
  `pnpm session:brief`, `CONTRIBUTING.md`, `docs/COLLABORATION.md`, a PR
  template, and GitHub Actions CI. Verified on `212524d`: CI run `47494456820`
  passed (typecheck + frontend build) and Vercel auto-deployed with
  `source=git`.
- **T-016** Session continuity and reliable GitHub → Vercel auto-deploy:
  `SESSION.md`, `.agent/state.json`, `docs/CONTINUITY.md`,
  `scripts/session-brief.mjs` + `pnpm session:brief`. Verified that push
  `2cc9217` produced a `source=git` Vercel deployment
  (`dpl_6BLeBhKDE9wAStdhihE4Nz9vqpyq`, READY) aliased to
  `al-muhandis.vercel.app`.
- **T-002** Durable agent instructions and task tracking: `AGENTS.md` requires
  `TASKS.md` for every request, the author identity for every commit/push, and
  reuse research before building.
- **T-001** Blank Vercel page fixed; static SPA renders with no API.
- **T-010** Clean git history (4 meaningful commits, author
  `Hayredin950 <hayredin.950@gmail.com>`), force-pushed `main`.
- **T-011** Migrate Quran/tafsir/hadith to official sources (QuranEnc,
  HadeethEnc, IslamHouse; Fawaz disclosed for full numbering).
- **T-012** Add Sources & Credits page, attribution metadata, AI disclaimer.
- **T-013** Deploy static SPA to Vercel (`al-muhandis.vercel.app`).
- **T-014** Research landscape and document gaps/decisions in
  `docs/RESEARCH.md`.
- **T-015** RAG architecture, schema, indexer, API, UI, n8n docs (see
  `docs/RAG.md`).

---

## Checkpoint

If a new session starts, run:

```bash
cd /tmp/opencode/Al-Muhandis
pnpm session:brief
```

Then read the newest entry in `SESSION.md` and continue its **Next step**. Verify
with `git log -3` and `git status`; trust git over any summary. Do not forget to
commit as **Hayredin950 <hayredin.950@gmail.com>**.

### T-045 — Lifespans, places and meeting analysis (Task L)

**Status:** Done — verified locally 2026-12-06; awaiting push/deploy recheck
**Verified by:** `tests/task-l.spec.ts` 11/11 (Abu Hurayra→Prophet ﷺ window
7–11 AH / 628–632 CE from his 7 AH conversion, Alqama→Umar attested,
Bukhari→Malik impossible, missing dates → insufficient/disputed, minAge
configurable and clamped, timeline overlap card, map gazetteer, per-edge
evidence + two lifespan bars, chain root banner). Tables applied:
`person_dates` 14, `places` 10, `person_places` 10, `edge_evidence` 2.
**Touches:** `lib/db/sql/*`, `artifacts/api-server/src/data/dates.ts` (new),
`artifacts/api-server/src/routes/people.ts` (new),
`artifacts/api-server/src/routes/chains.ts`,
`artifacts/al-muhandis/src/pages/timeline.tsx` (new),
`artifacts/al-muhandis/src/pages/map.tsx` (new),
`artifacts/al-muhandis/src/components/chain-graph.tsx`,
`tests/task-l.spec.ts`, `docs/STATUS.md`
**Acceptance**
- `person_dates` stores AH and CE birth/death with ranges, source and
  confidence; conflicts are stored side by side and rendered as a range.
- `places` gazetteer with aliases/coordinates; `person_places` with role,
  from/to years and source.
- Teacher-student edges carry an evidence tier: attested, listed, likely,
  possible, impossible, disputed.
- Meeting engine for any (student, teacher) pair: propagated lifespan overlap,
  configurable earliest-hearing age (default about five with a cited source),
  place overlap or recorded journey, reasons, sources and critic statements;
  "impossible" only with clearly non-overlapping sourced ranges; missing data is
  "insufficient data"; both the contemporaneity and proven-meeting positions are
  shown.
- Chains: two lifespan bars per link, status chip, expandable evidence panel,
  summary ("5 attested, 2 possible, 0 impossible"), mudallis flag on mu'an'an
  links, advisory only (never changes a grade).
- Timeline view with AH and CE axis, tier filter, event markers and a two-person
  overlap card; map view with time slider, city presence and a person's route.
- Companions: conversion year, years with the Prophet ﷺ, age at his death,
  Companion-to-Companion edges with evidence tier and a sourced mursal-sahabi
  note, young Companions marked.
- Tests: Abu Hurayra's window = conversion year to 11 AH; Alqama from Umar in
  Bukhari 1 = attested; a non-overlapping sourced pair = impossible with
  sources; a missing birth year = insufficient data; Hasan al-Basri from Abu
  Hurayra shows disagreement; every verdict lists sources; Playwright at 390
  and 1440px; `docs/STATUS.md` rows.

### T-046 — Navigation, search page, People and chain resolution (Task M)

**Status:** Done (verified locally, 15/15 Playwright at 390/1440px)
**Touches:** `components/layout.tsx`, `components/global-search.tsx`,
`pages/search.tsx`, `pages/people.tsx`, `pages/narrators.tsx`,
`pages/narrator.tsx`, `components/chain-graph.tsx`, `lib/narrators.ts`,
`api-server/src/routes/narrators.ts`, `api-server/src/routes/hadith.ts`,
`api-server/src/services/*`, `tests/task-m.spec.ts`
**Acceptance**
- One navigation system: one slim rail (Home, Quran, Hadith, People, Seerah,
  Library, Me) that expands on wide screens and shows labels on hover; logo and
  Home appear once; one active highlight; no second sidebar or accordion groups.
  Search only in the header. Settings, theme, Sources and Sign In under Me and
  the header. Contextual surah/juz/page and collection/chapter panels only on
  their pages. `/narrators` redirects to `/people/narrators`. Phones use bottom
  tabs (Quran, Hadith, People, Search, Me).
- Search page has no input of its own; the header shows the URL query and scope;
  the page renders a skeleton, results, or "No strong match" with suggestions.
  Golden test: "Seven whom Allah will shade in His shade" returns the Bukhari
  and Muslim hadith in the top 3 with verified numbering.
- People hub tab counts equal real totals; Narrators tab shows the full narrator
  count; "The Seven Jurists of Madinah" moves to Successors; one tier chip per
  card.
- Name resolution strips honorifics and normalises أبي/أبو/أبا, matches the alias
  table, prefers hadith-kg chain narrator IDs, disambiguates ambiguous names
  with teacher/student/lifespan/book context and a candidate picker, rejects
  impossible lifespans, renders the Messenger ﷺ as a root banner (no chip or
  invented connector), and shows a compact "chain data only" state instead of
  "Unknown".
- Record counts come from narrator ID only; the shared-kunya tag stays a hint;
  Abu Bakr al-Siddiq's count is not larger than the chains containing his ID.
- Duplicate Companion chip removed; header count equals list count.
- hadith-kg import completed so the People/Narrators pages stop showing 99.
- Playwright at 390 and 1440px; `docs/STATUS.md` rows.

### T-047 — Printed-mushaf rendering (Task N)

**Status:** Done (verified locally, 17/17 Playwright at 390/1440px)
**Touches:** `pages/mushaf.tsx`, `api-server/src/services/mushaf-artwork.ts`,
`api-server/src/routes/quran.ts`, `data/*`, `tests/task-n.spec.ts`
**Acceptance**
- Printed mode (default) renders the KFGQPC Madinah (Ḥafṣ, 1441 AH) vector page
  artwork from the pinned `quran-svg` release, proxied through our API; line
  breaks are the printed page's own, not a browser reflow.
- Pages 1–2 (the ornate opening spread, whose ink fills only ~20% of the declared
  box) are reframed to the measured ink and fitted without distortion.
- A transparent per-ayah hit layer sits on top and opens the docked Study panel;
  the artwork image is `pointer-events:none`; themes recolour the artwork.
- Text fallback keeps the QUL 15-line sheet: line count/order equals the page
  payload, a banner at each surah start, bismillah except Al-Fatihah/At-Tawbah,
  no orphaned line, 15-slot grid.
- One toolbar row with Printed/Text, themes, Tajweed, Spread and translation;
  attribution and the KFGQPC/quran-svg licence in the footer "i" popover; sticky
  header never covers controls; sidebar collapses in reading mode;
  translation/tafsir in the docked Study panel; RTL swipe; two-page spread on
  wide screens.
- Playwright for pages 1, 2, 106 and 604 at 390/1440px; screenshots kept as
  baselines.
