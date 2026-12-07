# Session log — Al-Muhandis

This is the durable, append-only working memory of the project. It survives
context compaction, a closed session, and a different machine, because it lives
in git with the code.

**Newest checkpoint first.** Never rewrite or delete an old checkpoint; add a new
one above it. Each checkpoint says what changed, what was verified, and the exact
next step.

## Resume in one command

```bash
git clone https://github.com/Hayredin950/Al-Muhandis.git
cd Al-Muhandis
pnpm install
pnpm session:brief
```

Already cloned? Just:

```bash
git pull --ff-only && pnpm session:brief
```

`pnpm session:brief` prints the live git state, the current focus, the newest
checkpoint, open blockers, and which environment variables are present — in one
screen. Read that before touching code.

---

## 2026-12-07 — Task G: weak-hadith sources, credits, estimates, calendar opt-out

**Status:** complete and verified live at `b38885e` (`tests/task-g.spec.ts`
7/7; Task C/F spot checks 23/23).

**Changed**
- `pages/weak-hadiths.tsx`: the stats row now has five buckets and includes the
  previously missing **Weak** count (Total 97 · Fabricated 21 · Very Weak 22 ·
  Weak 45 · No Basis 9). Each expanded entry shows "Verdict & source"; the 33
  entries whose verdicts only said "Scholars of hadith" gained a concrete
  `source` citation drawn from their own explanation (al-Ḥākim's Mustadrak,
  Bukhari #159, Quran 97:4, etc.).
- `api-server/src/services/islamic-content.ts` + `pages/sources.tsx`: Sources &
  Credits now lists Quran.com, the Fawaz Ahmed hadith dataset, QUL and Aladhan
  next to QuranEnc/HadeethEnc/IslamHouse; tafsir editions remain.
- `pages/topics.tsx` + `pages/topic-detail.tsx`: removed the "Most Studied" rail
  and every `~N hadiths` estimate; `TopicDef.count` is gone.
- `pages/home.tsx` + `hooks/use-settings.ts`: the Islamic calendar keeps its
  neutral label and is now optional (`showCalendar`, default on).
- `pages/settings.tsx`: the About card reads `/api/status` and shows the real
  chat provider/model, embeddings and provider order; the hardcoded "GPT-5
  Mini" is gone.

**Verified locally**
- `tests/task-g.spec.ts` 7/7.
- Regression: task-c + task-f + task-k 38 passed (3 flaky, passed on retry);
  task-e + task-l 16 passed (1 flaky). No Task G regression.
- Screenshots at 390/1440 in `docs/screenshots/task-g/`.

**Live**
- Vercel deployed `b38885e`; `tests/task-g.spec.ts` 7/7 live; task-c + task-f
  23/23 live.

**Next step**
- The remaining audit gap is the live graph/meeting evidence, which needs
  `GRAPH_DATABASE_URL` in the Vercel project. Everything else in Tasks A–G is
  done.

## 2026-12-07 — Task F: UI redesign shell, Quran modes, hadith grading table

**Status:** complete and verified live at `d2fa1dd` (`tests/task-f.spec.ts`
11/11; Task B/C/E spot checks 29/29).

**Changed**
- `components/layout.tsx`: six-item desktop icon rail (`Primary`: Home, Quran,
  Hadith, Narrators, Search, Settings) plus the grouped sidebar; mobile bottom
  tabs (`Primary mobile`: Home, Quran, Hadith, Narrators, More) and a one-tap
  search button. Main content offsets for the rail on desktop and tabs on mobile.
- `components/page-header.tsx`: one shared masthead used by `/search`,
  `/settings`, `/narrators`. `index.css` adds the design tokens (`.text-eyebrow`,
  `.surface-card`, `.focus-ring`, `.text-title`, `.text-body-muted`).
- `pages/surah.tsx`: three reading modes (Arabic / Translation / Study). Study
  docks a sourced tafsir + related-verses panel at xl and a bottom sheet below;
  the selected verse is highlighted in the text.
- `pages/hadith-detail.tsx`: sticky tab nav (`hadith-tab-nav`), a grading table
  (`grading-table`) with Scholar / Verdict / Source and grader profile links, and
  the published commentary shown before any AI text.
- `pages/narrator.tsx`: chain inspector (`chain-inspector-select` /
  `chain-inspector-detail`) for one recorded edge with direction, reliability,
  dates and a stub warning.
- `components/audio-player.tsx`: `data-testid="audio-player"` for the sticky
  player check.

**Verified locally**
- `tests/task-f.spec.ts` 11/11 (rail, mobile tabs, omnibar, shared header,
  Quran modes, docked panel, sticky player, hadith nav + table, source-first
  note, chain inspector, no horizontal overflow at 390px).
- Task K/L regression after the hadith grading table: 20/20 (`tests/task-k` +
  `tests/task-l`), after scoping the duplicate Al-Albani link to `.first()`.
- Screenshots at 390/820/1440 in `docs/screenshots/task-f/`.

**Live**
- Vercel deployed `d2fa1dd`; `tests/task-f.spec.ts` 11/11 live; `tests/task-b`,
  `tests/task-c`, `tests/task-e` 29/29 live.

**Next step**
- Start Task G (T-037).

## 2026-12-07 — Task B: page-derived mushaf header, URL page state, book feel

**Status:** complete and verified live at `d96b742` (`tests/task-b.spec.ts` 9/9).

**Changed**
- `artifacts/api-server/src/data/quran-pages.ts`: first page of all 114 surahs,
  verified against Quran.com v4 `/verses/by_key/{surah}:1?fields=page_number`.
  `/api/quran/surahs` and `/surahs/:id` now return `startPage`.
- `/api/quran/pages/:page` returns `pageMeta` from the page's first verse
  (first/last key, surah, juz, hizb, starts/ends surah).
- `pages/mushaf.tsx`: `/mushaf/page/N` is canonical; bare `/mushaf` resumes the
  last page only when the reader left in page mode; header uses `pageMeta`;
  surah clicks jump to `startPage`; surah banner, bismillah, hizb markers,
  footer page number, paper theme; translation/tajweed off by default; real
  two-page spread ≥1280px; RTL swipe; last page/mode in `localStorage`.
- Fixed a clamp bug that turned an absent URL page into page 1 and overwrote the
  saved page, plus a desktop backdrop intercepting page controls.
- No 15-line Madani font is bundled; the sheet is labelled "Quran.com page
  layout · Page N".

**Verified**
- page 1 = 1:1 Al-Fatihah Juz 1; page 2 = 2:1 Al-Baqarah; page 151 = 7:1
  Al-A'raf Juz 8 / Hizb 16; page 604 = 112:1–114:6 Juz 30.
- `tests/task-b.spec.ts` 9/9 live; screenshots
  `docs/screenshots/task-b/page-{1,604}-{390,1440}.png`.

**Next step**
- Start Task F (T-036).

---

## 2026-12-07 — Task E: narrator linkage, shared kunyas, one count

**Status:** Task E is complete and verified live at `0a46f8d` (CI green).

**Changed**
- `GET /api/narrators/:id` returns `kunyaSharedWith`, listing every other
  curated narrator with the same kunya. The profile shows a "Shared kunya — not
  an identifier" note naming the person and linking to the namesake; explorer
  cards mark the kunya "shared".
- `verifiedChainLinks` is now the imported chain-graph count keyed by narrator
  ID (`hadithCountBreakdown.graph`). The old name-string join against the
  relational isnad table was removed. The profile labels the signal
  "Chain graph (ID)" and states that the other signals are attribution.
- A transient corpus lookup failure falls back to the curated biography and the
  stored count instead of returning 500.
- Acceptance data: Isa ibn Maymun = 32 records, Abu Musa al-Ash'ari = 587;
  both share the kunya Abu Musa; their hadith ID sets overlap by 0.
- `tests/task-e.spec.ts` **6/6 live** at `0a46f8d`: disjoint lists,
  explorer/profile/list count parity, shared-kunya API, both profiles render
  and link the note, header/list parity, explorer badge and card count.

**Next step**
- Start Task B (T-032, mushaf page correctness) and then Task F (T-036).

---

## 2026-12-07 — Task D: AI safety, database quotes, sourced-only fiqh

**Status:** Task D is complete and verified live at `71a65b8` (CI green).

**Changed**
- New pure guard `artifacts/api-server/src/lib/ai-safety.ts` removes leaked
  persona/system-prompt blocks, raw LaTeX and verse-length Arabic, and strips
  long quoted translations. Every generating route runs it before returning.
- Scripture is inserted from the database, never typed by the model:
  `/ai/tafseer`, `/ai/hadith-sharh` and the chat route return typed `quote`
  objects; `verifyQuote` rejects a tampered verse and keeps the canonical row.
- `/api/ai/hadith-sharh/:id` returns a published sharh before calling a model.
  `/api/ai/hadith-fiqh/:id` never generates: authentic → `no-sourced-fiqh-text`,
  weak/rejected/fabricated → `weak-grade` with no ruling. The client-side AI
  fiqh extractor was removed.
- The hadith page loads AI only on request, renders Markdown, shows the
  database quote and one disclaimer bar. Ask Scholar shows one bar; the RAG
  prompt no longer appends a duplicate disclaimer and forbids LaTeX.
- `tests/task-d.spec.ts` **11/11 live** at `71a65b8` (filter, tampered quote,
  request-only loading, database quote, weak-grade caution, sourced-only fiqh,
  one disclaimer, backend contract).
- **Live check:** `/api/ai/hadith-sharh/56` (Tirmidhi #4, Da'if) generated via
  NVIDIA with `weakGrade: true`, quote `tirmidhi:4`, and no persona, LaTeX or
  verse-length Arabic. `/api/ai/hadith-fiqh/1` returned
  `no-sourced-fiqh-text`; `/api/ai/hadith-fiqh/56` returned `weak-grade`.

**Next step**
- Start Task A/E (T-035).

---

## 2026-12-06 (evening) — Task C complete: reader polish, sourced related verses

**Status:** Task C is complete and verified live at `5019a5f` (CI green).

**Changed**
- **Translation editions:** the Quran reader has an edition selector
  (English Noor / Amharic Muhammad Sadiq) backed by
  `/api/quran/surahs/:id/translation`; Amharic is no longer a tafsir tab. The
  label follows the text actually shown, so an Amharic failure falls back to
  English and is labelled English. Default Arabic is 30px and the translation
  is 15px at `text-foreground/85`, both user-adjustable.
- **Related verses:** `/api/quran/ayahs/:id/related` now returns tafsir
  cross-references plus embedding matches (cosine ≥ 0.50); lexical overlap only
  builds the candidate pool. Each row names its signal, the panel hides when
  nothing clears the threshold, and the response reports `embeddingModel` /
  `similarityThreshold`.
- **Tafsir:** the classical panel no longer has a nested scroll container;
  Sa'di (EN) failure names the missing AI service and offers the Arabic Sa'di
  edition.
- **Isnad:** the tab shows `isnadText` (chain portion only) instead of repeating
  the matn, and one "About Isnād Science" collapsible note.
- **Home:** order is Continue Reading → Daily Ayah → Search; the practice
  teaser and quick-jump tiles that duplicated the sidebar are gone.
  `/quran/daily-ayah` uses count + OFFSET instead of loading all 6,236 rows.
- **Word glosses:** `scripts/src/audit-quran-words.ts` checks stored
  `ayah_words` against Quran.com and proves the fallback; the 16 stored rows
  are orphaned from the old id scheme and never served.
- `tests/task-c.spec.ts` has **14** checks and passed **14/14 against the live
  site**. Locally two DB-bound cases flaked on Neon connection resets and passed
  when re-run alone; no product assertion was skipped. Screenshots at 390/1440
  were recaptured from the live site into `docs/screenshots/`.
- **Live check:** `/api/quran/ayahs/376/related` returns four tafsir
  cross-references (3:1, 20:111, 30:25, 19:93), excludes the verse itself, and
  states that embedding similarity is unavailable because production has no
  embedding key. The `signals`/`score`/`threshold` fields are present.

**Next step**
- Task D (T-034). If an embedding key is added to Vercel later, re-check the
  related-verses panel for semantic matches.

---

## 2026-12-06 (later) — Task C start: QuranEnc footnotes, CI lockfile, live deploy

**Status:** Tasks K/L deployed as `54134bf`; CI green; Task C footnote slice
built and tested locally.

**Changed**
- **CI:** the first push failed on a stale `pnpm-lock.yaml` (`elkjs` missing)
  and then on a `.ts` import extension in `scripts`; fixed both (`c040999`,
  `54134bf`). CI now passes install + typecheck + frontend build.
- **Deploy:** live `/api/status` reports `54134bf`. Live Task K pages/APIs are
  green (`/people` 122, `/api/seerah` 15, `/api/israiliyyat`, Prophet 404,
  meeting engine).
- **Task C (footnotes, totals, juz):** added `ayahs.footnotes`
  (`lib/db/sql/quran-footnotes.sql` + Drizzle), a backfill script, and
  `TranslationWithFootnotes`; backfilled **1,613 notes**. Home and `/hadith`
  show the same total; Bukhari/Muslim consensus labels and Abu Dawud #10/#19
  disputed verdicts are tested; the mushaf juz map was off by one and now
  derives from the page's first verse (Ali 'Imran 3, Al-A'raf 8).
  `tests/task-c.spec.ts` 6/6.

**Blocked (needs the Vercel dashboard)**
- Live chain evidence still returns `503 graph-not-imported`: the production
  project has no `GRAPH_DATABASE_URL` (the ~228 MB kg tables are intentionally
  not in the 1 GB main DB). The stored Vercel token belongs to a different
  account/team than `prj_EGCqNx7L1UNVnldOmnoQSGTKzwdX`, so the agent cannot add
  the env var. **Action:** add `GRAPH_DATABASE_URL` (and optionally
  `NARRATOR_REFRESH_TOKEN`) to the Vercel project, then redeploy.

**Next step**
- Fix or confirm the Vercel project access, add `GRAPH_DATABASE_URL`, redeploy,
  and re-run the chain-evidence Playwright checks live.
- Continue Task C: home/Hadith totals test, Abu Dawud #10/#19, tafsir drawer,
  Sa'di state, About-isnad merge, home order.

---

## 2026-12-06 — Tasks K and L: people model, Seerah, lifespans, meeting engine

**Status:** Built locally; both typechecks and both production builds pass.
`tests/task-k.spec.ts` 9/9 and `tests/task-l.spec.ts` 11/11 pass against the
local API + SPA proxy. Uncommitted; deployed commit is still `493f855`.

**Changed**
- **People model (Task K).** The Prophet ﷺ is a separate `PROPHET` entity in
  `data/narrators.ts`, indexed for chain parsing but not in `NARRATOR_DB`; the
  stale `prophet` row was removed from `narrator_stats` (99 rows). New
  `data/people.ts` holds `PEOPLE_META`, `EXTRA_PEOPLE` (incl. the Seven Jurists
  of Madinah), groups, dates, disputes, 15 sourced Seerah sections and the
  three-category Isra'iliyyat article. New `routes/people.ts` serves `/api/people`,
  `/api/seerah`, `/api/israiliyyat`, `/api/people/meeting` and
  `/api/people/:key`. `/api/narrators/prophet` returns 404 `code:"prophet"` with
  `seerahUrl:"/seerah"`. Companion pages show an honorific + sourced ʿadāla note
  and no thiqa/saduq/da'if chip; every grade chip links to its grader.
- **Client pages.** `/people`, `/people/:key`, `/seerah`, `/israiliyyat`,
  `/timeline`, `/map`; nav links; chain root banner "Messenger of Allah ﷺ" with
  Companion count + Seerah link; isnad-map Prophet/Companion handling.
- **Task L.** `lib/db/sql/people.sql` + Drizzle schema add `person_dates` (14),
  `places` (10), `person_places` (10), `edge_evidence` (2). The chains API adds
  per-edge evidence, two lifespans and the Prophet banner; the meeting engine
  returns a sourced window, configurable earliest-hearing age (default 5,
  clamped) and both contemporaneity and proven-meeting positions. Verified:
  Abu Hurayra→Prophet ﷺ possible 7–11 AH / 628–632 CE; Alqama→Umar attested;
  Bukhari→Malik impossible; missing dates → insufficient.

**Verified**
- `pnpm --filter @workspace/api-server run typecheck` and
  `pnpm --filter @workspace/al-muhandis run typecheck` — pass.
- Both production builds — pass.
- API: `/api/people` total 122 (8 tiers), `/api/seerah` 15 sections,
  `/api/israiliyyat` 3 categories.
- Playwright: Task K 9/9, Task L 11/11 at 390/1440px; Task H Ctrl/Cmd+K and
  redirect checks green after a hydration wait; Task I 8/8.
- DB: `narrator_stats` 99 rows, `narrator_hadith_links` 92,169; Task L tables
  applied with the counts above.

**Next step**
- Secret-scan the tree, commit as `Hayredin950 <hayredin.950@gmail.com>`, push
  `main`, wait for `/api/status` to report the new commit.
- Add `GRAPH_DATABASE_URL` and `NARRATOR_REFRESH_TOKEN` in Vercel.
- Live-check `/people`, `/people/bukhari`, `/seerah`, `/israiliyyat`, `/timeline`,
  `/map`, `/narrators/umar-ibn-khattab`, `/narrators/prophet` and
  `/hadith/bukhari/1/chains`, then run Playwright against the live URL.
- Continue Task C, then D, A/E, B/F, G.

---

## 2026-12-05 — Master Plan batch: narrator web, tafsir tabs, audio, PWA, eval

**Status:** Built locally (both typechecks + both production builds pass);
awaiting push and live verification. Deployed commit is still `3761340`.

**Changed**
- **Narrator web (Phase 1):** `routes/narrators.ts` (list, profile, hadith,
  network) on top of the 100-entry curated `NARRATOR_DB` plus live corpus
  counts; `pages/narrators.tsx`, `pages/narrator.tsx`, `lib/narrators.ts`,
  `/narrators` routes, sidebar entry, and isnad-node deep links. The page states
  that the full 49,819-narrator graph is not imported.
- **Classical tafsir + related ayat (Phase 3):**
  `/api/quran/ayahs/:id/tafsirs` (Ibn Kathir, Ma'arif, Muyassar, Tabari,
  Qurtubi, Sa'di from Quran.com v4) and `/api/quran/ayahs/:id/related`
  (transparent token overlap). The surah reader now renders tafsir tabs and a
  related-verses panel.
- **Audio (Phase 4):** Media Session metadata/handlers and an A-B loop inside
  the current ayah.
- **Recitation check:** browser Web Speech API with Arabic normalisation and
  edit-distance alignment; labelled a practice aid, not a tajweed ruling.
- **PWA (Phase 8):** `public/sw.js` app-shell offline fallback, cache-first
  assets, stale-while-revalidate read-only Quran/hadith APIs; auth/admin and
  writes excluded; production-only registration.
- **Retrieval eval (Phase 5/8):** 100-question set + runner + `docs/EVAL.md`.
  Baseline on `3761340` was recall@10 28.0%. Root cause: the candidate query
  sliced the first 120 physical rows, excluding later surahs. Search now pulls
  every matching ayah and ranks with IDF weights.
- **Clerk:** Account-dialog footer (`footer`, `footerPages`,
  `footerPagesLink`, `devModeBadge`) hidden with `!hidden` plus an `index.css`
  fallback; card sizing untouched.

**Verified**
- `pnpm --filter @workspace/api-server run typecheck` — pass.
- `pnpm --filter @workspace/al-muhandis run typecheck` — pass.
- Both production builds — pass (narrator and surah chunks emitted).
- Dataset dry run — 100 unique questions.

**Next step**
- Push, wait for Vercel to report the new commit, then:
  - run `pnpm eval:retrieval` and record the measured score;
  - verify `/narrators`, `/narrators/abu-huraira`, Bukhari 1 chain links;
  - verify tafsir tabs and related verses on a live ayah;
  - verify the Account-dialog footer is hidden;
  - verify the service worker registers and an offline reload shows the shell.

---

## 2026-12-05 — Clerk layout regression + sidebar accordion fixed

**Status:** Code/typecheck/build done; awaiting push and a visual browser pass.

**Changed**
- Clerk appearance moved to `src/lib/clerk-appearance.ts` and reduced to
  colours/branding. Removed the `cardBox` fixed width, `main` padding, and
  card/footer structural classes that had squeezed the Account dialog. The
  dark `colorNeutral` override was removed (it made the user popover actions
  dark-on-dark), and the Core-2 `userButtonPopoverActionButton` is coloured
  explicitly.
- `UserButton` now receives `userProfileProps.appearance`, so the Account dialog
  uses the same theme; its footer is hidden (it contains only Clerk's provider
  badge, not sign-out). The sign-in/sign-up footer hides only the "Secured by
  Clerk" mark, keeping the footer action.
- Sidebar rewritten as a single-open accordion. Read/Study/Hadith/Discover/
  Personal/System share the same scroll container; System is collapsible and
  scrollable, and the fixed user row no longer hides nav items. Navigating opens
  the group that owns the route; the open group is persisted. The `rootBox:
  "w-full"` override was removed, fixing the truncated "Acc…" label.

**Next step**
- Push as `Hayredin950`, let Vercel deploy, confirm `/api/status` reports the new
  commit, then do the visual pass (or record it as still blocked).

**Result**
- Deployed `2643597`. Live `/api/status` reports the new commit, mode database,
  114 surahs / 6,236 ayahs / 36,472 hadiths / 9 collections.
- Playwright/Chromium checks on production:
  - `/sign-in`: real Clerk card renders with the Al-Muhandis logo, dark theme,
    gold primary, and the sign-up action; `body` contains **no “Secured by”**;
    only “Development mode” remains (development Clerk instance).
  - `/settings`: System is inside the nav; the “Sign In” row is fixed at the
    bottom and fully inside the viewport; initial System=open/Read=closed;
    clicking Read closes System (Sources disappears); clicking System closes
    Read again. Light mode body background is `rgb(249, 248, 246)`.
  - Mobile 390×844: the open nav shows System, Sources & Credits, and Sign In.
- Account dialog (`UserProfile`) still needs a manual signed-in view: automated
  sign-up reaches Clerk's Turnstile “Verifying your request” gate. The code
  passes `userProfileProps.appearance` with its footer hidden.

---

## 2026-12-05 — Full corpus in production; live NVIDIA chat Verified

**Status:** Neon migrated and seeded; API verified locally against the real DB;
production still on `4ab8491` until this batch is pushed.

**Verified**
- Neon project `mute-wind-04620158`, branch `production`, migrated with
  `drizzle-kit push` + `lib/db/sql/rag_pgvector.sql`.
- **6,236 ayahs / 114 surahs** (QuranEnc `english_saheeh` v1.1.2).
- **36,432 hadiths**: bukhari 7,589 · muslim 7,563 · nasai 5,765 ·
  abu-dawud 5,274 · ibn-majah 4,343 · tirmidhi 3,998 · malik 1,858 ·
  nawawi-40 42. Collections with no source grading (Bukhari, Muslim) are set
  to the consensus grade **Sahih** with an explicit reason.
- Local API against Neon: `/api/status` → `mode: database`, `schemaReady: true`,
  `content: {surahs:114, ayahs:6236, hadiths:36432, hadithCollections:8}`.
- `/api/hadith/collections` returns real row totals; Bukhari page 1 returns
  `1,2,3,4` with grade Sahih; `/api/hadith/bukhari:1` returns the record plus
  parsed isnad.
- Live production NVIDIA chat (`4ab8491`): `POST /api/ai/chat` →
  `{"content":"ready"}`, provider `nvidia`, model
  `nvidia/nemotron-3.5-lightning-30b-a3b`, disclaimer, **3.275 s**.

**Changed**
- `scripts/src/seed-hadiths-cdn.ts`: added Bukhari/Muslim, per-collection
  replace (idempotent re-runs), optional CLI collection filter
  (`… seed-hadiths-cdn bukhari muslim`), and consensus-grade defaults.
- `artifacts/api-server/src/routes/hadith.ts`: DB-first Bukhari/Muslim (CDN only
  as fallback), real collection totals, DB-first by-grade and grade-stats,
  SQL pagination with numeric-aware ordering (`402.2` is a valid number), no
  double-counting in `/hadith/summary`.
- `artifacts/api-server/src/routes/search.ts`: Arabic + English search; folds
  harakat/Quranic marks and alef variants so `الرحمة` matches
  `ٱلرَّحۡمَة`; sparse-result insight now uses the NVIDIA → Gemini → OpenAI
  registry instead of a hard-coded OpenAI model.
- `artifacts/api-server/src/routes/health.ts`: `/api/status` includes a live
  `content` block (surahs, ayahs, hadiths, imported collections, narrators).
- `lib/db/src/index.ts`: `DB_CONNECT_TIMEOUT_MS`, `DB_QUERY_TIMEOUT_MS`,
  `DB_POOL_MAX`.
- `lib/db/sql/rag_pgvector.sql`: trigram + collection/grade indexes for the
  content search tables.

**Still open**
- RAG index: `rag-index --no-embeddings` is building the lexical corpus; the
  vector pass needs an embedding key.
- Gemini fallback drill has not run; only NVIDIA is proven live.
- Clerk sign-in/sign-out has not been exercised.
- Rotate the keys/token pasted in chat.

---

## 2026-12-05 — Production was 500ing; demo fallback restored

**Commit:** `27d2cdd` (deployed) plus the Clerk-alias fix.

**What happened**
- The maintainer added `DATABASE_URL` (and Clerk keys) in Vercel. The next
  deployment reported `mode: "database"` but every content route returned
  `500`, because the database was reachable and **unmigrated**
  (`42P01 undefined_table`). A configured database must never break reading.

**Fixed**
- `artifacts/api-server/src/lib/database-health.ts`: cached probe
  (`configured`, `reachable`, `schemaReady`, `errorCode`) with a 30 s TTL.
- `routes/index.ts`: serve the attributed demo snapshot unless the DB is
  reachable **and** its core tables exist; fall through to live proxies.
- `/api/status` and `/api/healthz` now report `mode`, `database`,
  `databaseConfigured`, and `databaseHealth` honestly.
- `app.ts`: maps `42P01`, `42703`, `3F000`, `42501`, `28000` to a `503` with a
  migration hint; `lib/db` bounds the pool (5 s connect/query, max 3).
- `DataModeBanner`: shows “Content database not initialized.” when that is the
  reason, instead of implying the demo is the intended mode.

**Live evidence (`27d2cdd`)**
- `/api/status`: `mode: "demo"`, `databaseConfigured: true`,
  `databaseHealth: { reachable: true, schemaReady: false }`,
  `aiProviders.providers.nvidia.keys: 0`, `gemini.keys: 0`.
- `/api/quran/surahs` 200, `/api/quran/surahs/1/ayahs` 200,
  `/api/quran/surahs/3/ayahs` 404 `demo_subset_limited`,
  `/api/hadith/collections` 200, `/api/search?q=mercy` 200 (4 results), all with
  `x-al-muhandis-data-mode: demo`.

**Keys — security note**
- The NVIDIA and Gemini keys were pasted in chat. They were **not** written to
  the repo, a file, or a command. They should be treated as exposed and rotated.
- `/api/status` shows **0** NVIDIA and **0** Gemini keys, so the deployment does
  not see them under `NVIDIA_API_KEY` / `GEMINI_API_KEY`. They must be added in
  Vercel → Settings → Environment Variables (Production) and the project
  redeployed. Do not paste them into chat again.

**Clerk naming**
- Vercel has `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`; this Vite app reads
  `VITE_CLERK_PUBLISHABLE_KEY`. The client now accepts both names
  (`envPrefix: ["VITE_", "NEXT_PUBLIC_"]`) and the API accepts both
  `CLERK_PUBLISHABLE_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`.

**Next step**
1. Add `NVIDIA_API_KEY` (and optional `_2`) and `GEMINI_API_KEY` in Vercel
   Production, redeploy, confirm the counts in `/api/status`.
2. Migrate + seed the database (`pnpm --filter @workspace/db push`, then the
   seed script) so `schemaReady` flips true and `mode` becomes `database`.
3. Rotate the exposed keys.

---

## 2026-12-05 — Provider registry + every-source catalog

**Commit:** the T-021/T-024 commit on `main` (after `7bb4303`).

**Why this entry exists**
- The maintainer asked for two things that were still open: (1) NVIDIA NIM +
  Gemini with multiple keys, retries, and fallback, and (2) a deep evaluation of
  **every** supplied link, not a surface list.

**Done — T-021 (provider registry)**
- `lib/integrations-openai-ai-server/src/providers.ts`: ordered
  provider/model/key registry; key pools `BASE`, `BASE_2…9`, `BASE_KEYS`;
  same-key retry with jittered backoff on 408/409/429/5xx/timeouts; immediate
  key rotation on 401/403; model then provider fallback; 5-failure/60 s circuit
  breaker; chat/embed/rerank/safety roles; NVIDIA rerank; embeddings with **no
  cross-model fallback**; `getAIStatus()` returns counts, never values.
- Wired `artifacts/api-server/src/routes/ai.ts`, `routes/health.ts`,
  `lib/rag/src/answer.ts`, and `lib/rag/src/embeddings.ts`.
- Added `scripts/src/test-provider-fallback.ts`:
  **8 checks pass** via `pnpm --filter @workspace/scripts test:providers`.
- `docs/NVIDIA.md` §3.5 records the implementation; §6 keeps live calls
  **Blocked** with the exact commands. `/api/status` shows `aiProviders`;
  `/api/ai/chat` returns `503 ai_unavailable` with zero keys.

**Done — T-024 (source catalog)**
- `docs/SOURCES-CATALOG.md` evaluates all **173 URLs** from the maintainer's
  dump (160 unique after duplicates/malformed entries). Each entry has verified
  facts, licence, verdict, and an integration path; the appendix maps every URL.
- Primary chain: QuranEnc/HadeethEnc (official) → Quran Foundation (tafsir,
  OAuth) → AlQuran Cloud (fallback) → UmmahAPI (prayer/duas).
- Isnad enrichment: emadjumaah `hadith-kg` + isnady + Sanadset.
- Rejected with reasons: no-TLS `api.quran-tafseer.com`, anonymous
  `api.quran.gading.dev`, archived Quran.com frontend, Coqui XTTS/MMS-NC
  licences, `plyr`/`vidstack`, stale or unlicensed repos.

**Verified**
- `pnpm run typecheck`, `pnpm --filter @workspace/api-server build`, and the
  8-check provider test pass locally.
- Live production still serves `/api/status` with `aiProviders` key counts (0)
  and `503 ai_unavailable` for `/api/ai/chat`.

**Next step**
1. Push and confirm the Vercel production commit.
2. When `DATABASE_URL` exists: seed the full corpus (T-007 → T-003/T-004).
3. When an AI key exists: run the live drill in `docs/NVIDIA.md` §4 and move the
   AI rows in `docs/STATUS.md` from Blocked to Verified.

---

## 2026-12-05 — Ask ledger added; two dropped asks recovered

**Commit:** `59dbc3d` (brand wiring, deployed) plus this checkpoint.

**Why this entry exists**
- The maintainer flagged that when several requests arrive mid-task, an earlier
  one can be silently dropped. A record of all asks was added at
  `USER-ASKS.md` and the agent contract now gates on it.

**Done**
- Audited `/home/hayredin/Music/user-asks.txt` against `TASKS.md`, `docs/`,
  `SESSION.md`, and git. Most asks were Done or correctly Blocked.
- Found **two real gaps that were never tracked**:
  - the IslamHouse.com / QuranEnc / HadeethEnc partnership invitation (research
    + brief + safe reply) — now **T-022**;
  - the deep Islamic-science research (hadith science, narrator criticism,
    Quran preservation, madhhabs/fiqh) — now **T-023**.
- Added `USER-ASKS.md` with 36 deduplicated rows and an honest status each.
- Made the ask inbox a hard rule in `AGENTS.md` §0.2.1: append immediately,
  read open rows before working, and **never end a turn with a silently
  unanswered ask**.
- `pnpm session:brief` now prints `USER ASKS` (open count + rows) before claims.
- `docs/CONTINUITY.md` checkpoint ritual now reconciles `USER-ASKS.md` too.
- Marked T-017 Done; the brand artwork is live in `59dbc3d`.
- Verified `59dbc3d` is the production commit; typecheck and both builds pass.
- Closed the invitation gap in **T-022**: `docs/PARTNERSHIP.md` verifies the
  sender, organisation, free-use policy, GitHub org, and developer platform
  (APIs, MCP server, SDK), and includes a ready-to-send reply. The maintainer
  still sends the email.
- Closed the Islamic-science gap in **T-023**: `docs/ISLAMIC-SCIENCE.md` covers
  Quran revelation/preservation, hadith structure and grading, 'ilal, narrator
  criticism, the collections, the history of collection, the four madhhabs,
  worked ikhtilaf examples, the schema mapping, and a verification backlog.
  Hadith numbers Bukhari 660/4986/4987 and Muslim 1031a were checked on
  `sunnah.com`.

**Verified**
- `pnpm session:brief` prints the open-ask section without error.
- `git log -1` = `59dbc3d`, author `Hayredin950 <hayredin.950@gmail.com>`.
- `python3 -c json.load(.agent/state.json)` passes.
- Official pages confirm the invitation: `islamiccontent.org`,
  `dev.islamiccontent.org`, the `IslamHouse-API` repo, and the QuranEnc/HadeethEnc
  homepages.
- `sunnah.com/bukhari:660`, `:4986`, `:4987`, and `muslim:1031a` match the
  references used in the research doc.

**Next step**
- Work **T-021** (NVIDIA/Gemini provider registry, key pools, retries, fallback),
  then **T-007** when a database/key is available.

**Open questions**
- Which answer does the maintainer want to send IslamHouse: a short acceptance,
  or the full list of questions in `T-022`?

---

## 2026-12-05 — Live API on Vercel, demo corpus verified

**Commit:** `292c050` (merge of PR #1) and the docs/brand commits after it.

**Done**
- Root-caused the Vercel failure: `@vercel/node` type-checks TypeScript
  entrypoints with a language service that does not resolve pnpm's symlinked
  transitive `@types`, so it failed on Express, pino-http, and duplicate
  drizzle-orm declarations.
- Fixed the deployment architecture instead of fighting the typechecker:
  - `artifacts/api-server/src/vercel.ts` exports the Node handler.
  - `artifacts/api-server/build.mjs` esbuild-bundles `index.ts` and `vercel.ts`
    to `dist/index.mjs` and `dist/vercel.mjs`.
  - `api/index.mjs` is a plain-JS wrapper that imports `dist/vercel.mjs`,
    restores the original `/api/...` URL from the `path` query parameter, and
    calls Express.
  - `vercel.json` builds both the frontend and the API, declares
    `api/**/*.mjs` as the function, rewrites `/api/:path*` → `/api`, and keeps
    the SPA rewrite for non-API routes.
  - A catch-all `api/[...path].mjs` was tried first and rejected: Vercel's local
    output config emitted a route that only matched one path segment.
- `app.ts` annotates `clerkMiddleware((req: Request) => …)` so the API build
  stays type-safe.
- PR #1 merged to `main` as `292c050`; the feature branch was deleted.
- GitHub → Vercel auto-deploy is confirmed: the production deployment reports
  `commit: "292c050"`, `runtime: "vercel"`, `environment: "production"`.
- T-018 and T-020 claims released; the board is empty.

**Verified live (production, `https://al-muhandis.vercel.app`)**
- `/api/status` → 200 JSON, `mode: "demo"`, `database: false`, `ai: false`;
  coverage 114 surahs, 9 with text, 178 ayahs, 11 hadiths; sources QuranEnc
  `english_saheeh` (Noor International Center v1.1.2) and HadeethEnc.
- `/api/healthz` → 200.
- `/api/quran/surahs` → 200 (114).
- `/api/quran/surahs/1/ayahs` → 200 (7).
- `/api/quran/surahs/3/ayahs` → 404 `demo_subset_limited` (honest, labelled).
- `/api/hadith/collections` and
  `/api/hadith/collections/hadeethenc/hadiths` → 200.
- `/api/search?q=mercy` → 200.
- `/api/ai/chat` → 503 JSON `ai_unavailable` (no key).
- `/api/does-not-exist` → 404 JSON.
- `/`, `/quran`, `/hadith`, `/sources` → 200 HTML.
- `pnpm run typecheck`, frontend build, API build, `pnpm --filter
  @workspace/scripts run smoke-api`, CI, and the Vercel preview all pass.

**Added**
- `docs/NVIDIA.md`: verified NVIDIA NIM model IDs, endpoints, licences, and a
  proposed multi-provider fallback design. Live NVIDIA calls are still blocked
  on a missing `NVIDIA_API_KEY`.
- Brand artwork from the maintainer wired into the app (arch banner hero,
  meem/mihrab book icon as favicon/app icon, mihrab book emblem in the sidebar)
  plus a composed 1200×630 OG card.
- `docs/STATUS.md`, `SOURCES.md`, `.agent/state.json`, `TASKS.md` updated to the
  live evidence; new T-021 for NVIDIA + Gemini key pools and fallback.

**Next step**
- Add `DATABASE_URL` (Neon or Supabase) and provider keys as Vercel environment
  variables, then flip the STATUS rows from Demo/Blocked to Verified with a real
  live check after each key is added.

**Open questions**
- Neon vs Supabase: use Neon for Postgres + pgvector and keep auth in Clerk
  unless the user wants Supabase Auth/Storage too.
- Which NVIDIA/Gemini model order should the fallback chain prefer?

---

## 2026-12-05 — Parallel collaboration, task claims, CI

**Commit:** this commit (collaboration system).

**Done**
- `.agent/claims.json` + `scripts/task.mjs`: `pnpm task status|suggest|claim|
  release|who`. Claims carry owner, branch, expiry, base commit, touched paths;
  active claims block a second owner; path overlap requires `--force`; stale
  leases are visible.
- `pnpm session:brief` now prints active/stale claims, claims on Done tasks, and
  in-progress tasks without a claim.
- `CONTRIBUTING.md`: clone → install → brief → claim → branch → checkpoint → PR
  → merge → release, including the fork-only flow.
- `docs/COLLABORATION.md`: sources of truth, work distribution, concurrency
  rules, handoff scenarios, definition of done, scaling, anti-patterns.
- `.github/pull_request_template.md` and `.github/workflows/ci.yml` (typecheck +
  frontend build on push/PR).
- Pinned toolchain: `.nvmrc`, `packageManager`, `engines`.
- README now documents push-to-deploy instead of `vercel --prod`.

**Verified**
- `pnpm task status/suggest/claim/release` exercised, including:
  - a second owner cannot claim an active task (exit 1),
  - overlapping paths (`scripts` vs `scripts/lib`) produce a warning and
    require `--force`,
  - release empties the board.
- `pnpm session:brief` renders the claims section.
- `pnpm run typecheck` and the frontend build pass.
- GitHub Actions run `47494456820` on `212524d`: green (install, typecheck,
  frontend build). Vercel auto-deployed the same commit with `source=git`.

**Next step**
- T-019 is done. Start T-018 (demo data mode): verify bundling terms, then add
  the bounded snapshot and fallback chain.

**Open questions**
- Which contributor will own the first parallel task, so the claim flow gets a
  real multi-person test?

---

## 2026-12-05 — Brand prompts, evidence matrix, demo decision

**Commit:** this commit (branding docs + OG metadata).

**Done**
- `docs/BRANDING.md`: copy-paste prompts for an app icon and a 1200×630 social
  card, export sizes, safe margins, and the rule “generate geometry, typeset
  language” (image models deform Arabic).
- `docs/STATUS.md`: feature-by-feature Verified / Demo / Blocked matrix so no
  claim outruns the evidence.
- Open Graph and Twitter meta tags in `index.html`, pointing at
  `https://al-muhandis.vercel.app/opengraph.jpg`.
- `AGENTS.md`: every user-visible claim must map to evidence in
  `docs/STATUS.md`.
- New tasks: T-017 (brand assets), T-018 (demo data mode).

**Verified**
- `pnpm --filter @workspace/al-muhandis run build` passes and the built
  `index.html` contains the new meta tags.
- The two attached screenshots are not empty files: they show `/hadith` and
  `/mushaf` rendering their **empty states** because the API/database is absent.
  The orange square in the browser tab is the placeholder `favicon.svg`.

**Next step**
- T-018: research QuranEnc/HadeethEnc bundling terms, then build the bounded,
  attributed snapshot with API → snapshot → empty-state fallback.

**Open questions**
- Which Postgres/pgvector host and API host will be used (T-007)?
- Do the official APIs permit committing a subset, or should the snapshot be
  generated at build time and not committed?

---

## 2026-12-05 — Continuity system + GitHub → Vercel auto-deploy

**Commit:** `2cc9217` (live links) followed by the continuity commit.

**Done**
- Replaced the suspended Replit URL with `https://al-muhandis.vercel.app/` in the
  hadith share action; added the live URL to `README.md`.
- Confirmed the Vercel project is Git-linked to `Hayredin950/Al-Muhandis`,
  production branch `main`. A plain `git push` created a deployment with
  `source=git` and the pushed commit SHA — no CLI deploy involved.
- Added the durable continuity system:
  - `SESSION.md` (this file): append-only checkpoints.
  - `.agent/state.json`: machine-readable pointers (focus, next actions,
    blockers, env names, verified commit).
  - `docs/CONTINUITY.md`: the protocol, including cross-machine recovery.
  - `scripts/session-brief.mjs` + `pnpm session:brief`: one-command resume brief.
  - `.env.example`: env var names/purpose only; `.env` is now gitignored.

**Verified**
- GitHub-triggered Vercel deployment built from the pushed SHA
  (`dpl_6BLeBhKDE9wAStdhihE4Nz9vqpyq`, `source=git`, READY, aliased).
- `/`, `/quran`, `/hadith`, `/search`, `/ask-scholar`, `/sources`, `/sign-in`
  render with no page errors on the static deployment.
- Clerk remains optional; no publishable key means read-only stubs, not a crash.
- `pnpm session:brief` and `pnpm run typecheck` pass.

**Next step**
- T-001 and T-016 are done. Start T-004 (hadith science) and T-005 (Quran
  preservation) content layers.

**Open questions**
- Which Postgres/pgvector host will back the API and RAG index (T-007)?
- Should the demo ship a build-time static Quran/hadith fallback (T-009)?

---

## 2026-12-05 — Static SPA fixed; Clerk made optional

**Commit:** `aa87ca2`

**Done**
- Removed `manualChunks` that split React internals and crashed the app with
  `Cannot set properties of undefined (setting 'Children')`.
- `customFetch` now treats an HTML success body (the SPA shell returned for
  unknown `/api/*` paths) as an error, so list pages show an empty state instead
  of crashing on `.map`/`.filter`.
- Guarded the home hadith-summary card when the API is absent.
- Added `artifacts/al-muhandis/src/lib/auth.tsx`: real Clerk when a publishable
  key exists, honest read-only stubs otherwise.

**Verified**
- Local preview and live site render `/`, `/quran`, `/hadith`, `/search`,
  `/ask-scholar`, `/sources`, `/sign-in` with root content and no page errors.

**Next step (at the time)**
- Push the pending README/share-link edits and let Vercel auto-deploy.

---

## 2026-12-05 — Agent contract and task ledger

**Commit:** `05f5086`

**Done**
- Added `AGENTS.md` (identity, task tracking, reuse-before-building, evidence,
  build, deployment rules).
- Added `TASKS.md` as the durable backlog.
- Added the HTML-response guard commit `acef05c` for static hosting.

**Next step (at the time)**
- Fix the blank Vercel page and verify the live site.

---

## 2026-12-05 — RAG foundation

**Commit:** `e3a6093`

**Done**
- `lib/rag`: parent/child chunking, Arabic normalisation, hybrid vector +
  lexical retrieval with RRF, light/long/graph modes, deterministic router,
  citation payloads, telemetry.
- Postgres + pgvector schema and SQL indexes.
- RAG API routes, n8n automation routes/workflows, ingest CLI.
- Ask Scholar UI with mode chips, SSE meta and citations, feedback.

**Next step (at the time)**
- Deploy and verify; seed a real corpus when a database is available.

---

## 2026-12-05 — Official sources and attribution

**Commit:** `0e0fdc4`

**Done**
- Quran Arabic + English from QuranEnc `english_saheeh` v1.1.2; Amharic
  `amharic_sadiq`; tafsir `arabic_saadi`.
- HadeethEnc curated collection; Fawaz mirror disclosed for full canonical
  numbering; IslamHouse for further reading.
- Sources & Credits page, attribution metadata, AI disclaimer:
  “AI-assisted answer. Not a fatwa. Verify with the cited sources.”

**Next step (at the time)**
- Build the evidence-first RAG layer.

---

## 2026-12-05 — Clean history and static deployment

**Commit:** rebased 4-commit history on `main`

**Done**
- Rebuilt history with author `Hayredin950 <hayredin.950@gmail.com>` and
  force-pushed with lease.
- Deployed the static SPA to Vercel and pointed GitHub's homepage at it.

**Next step (at the time)**
- Add the agent contract and task ledger.

---

## 2026-12-05 — UI and data-quality hardening (T-025)

**Commit:** working tree on top of `4ab8491` (pending push)

**Done**
- Sidebar: grouped collapsible sections inside a scroll region that cannot hide
  items under the static footer; visible section boundaries; Admin only when
  signed in, with an honest disabled notice otherwise.
- Admin privacy: server-side `requireAdmin` on the full collection list and all
  mutations; SPA gate checks the API before rendering the editor.
- Hadith grades: DB-only summary; `Da'if Jiddan` and `Ḥasan Ṣaḥīḥ` derived from
  `grade_reason`; by-grade pages show real zeros with an explanation instead of
  estimate-based counts.
- Flashcards: load a real random page from the collection endpoint, filter
  unreadable rows, and show a load error instead of an empty deck.
- Isnad: parser keeps every narrator and the Companion and appends the Prophet
  ﷺ as `role: "prophet"`; UI distinguishes Prophet from Companion.
- Mushaf: 604-page Quran.com page mode, vertical word-by-word list with
  translation, and verse-level As-Sa'di tafsir.
- Clerk: light/dark-aware appearance, own logo, hidden popover footer,
  localized sign-in/sign-up titles.
- docs: STATUS/USER-ASKS/TASKS/state updated; new source list evaluated in
  `docs/SOURCES-CATALOG.md` §16.1.

**Next step (at the time)**
- Commit/push, wait for the Vercel deploy, then verify the live endpoints,
  admin privacy, and Clerk theming.

**Result**
- Deployed `88a2c31` → `f016cfc` → `a1613fd` → `1b29a05` and live-verified:
  summary 36,472/9 collections; Da'if Jiddan 231; Mawdu' 67; Hasan Sahih 797;
  admin `/api/collections` 403; ayah 1 resolves 1:1; page 1 has 7 verses with
  word data; Bukhari #1 chain ends with Umar → Prophet; Abu Dawud #3 keeps the
  unnamed shaykh and reports the gap; an empty search triggers the AI insight
  with the exact disclaimer. A visual browser pass of the sidebar and Clerk
  popover remains.

---

## Compaction recovery

If a summary replaces the conversation mid-task:

1. Run `pnpm session:brief`.
2. Read the newest checkpoint above.
3. `git status` and `git log -3` — trust git, not the summary, for what is
   actually committed.
4. Continue the recorded `Next step`. If the summary and this file disagree,
   this file plus git win; correct the file in the next checkpoint.
