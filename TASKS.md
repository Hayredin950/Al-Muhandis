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
- Real embedding similarity remains Blocked until one embedding model is
  indexed; the API must label the method it actually used rather than claiming
  semantic search.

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

**Status:** In progress (licence spike first)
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

### T-033 — Trust and polish pass (Task C)

**Status:** In progress (logged; implementation pending)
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
