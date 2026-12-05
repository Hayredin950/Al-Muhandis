# Task ledger — Al-Muhandis

This file is the durable memory for the project. Every request gets a task.
Statuses: `Not started` · `In progress` · `Blocked` · `Done`.

## Current focus

1. **T-004** Hadith science knowledge layer (isnad, narrators, grading).
2. **T-005** Quran preservation and revelation knowledge layer.
3. **T-008** Empty states and performance polish.

Resume with `pnpm session:brief`, then read `SESSION.md`.

---

## Open tasks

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

**Status:** Blocked
**Blocker:** No `DATABASE_URL`, Clerk keys, or AI provider keys are available in
the deployment environment. The static SPA is live; the API is not.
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

---

## Done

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
