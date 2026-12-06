# User asks — the inbox of record

This file exists because requests arrive **out of order and on top of each
other**. A new instruction must never bury an earlier one. `TASKS.md` is the
committed backlog; this file is the inbox that feeds it.

**Rule:** every distinct user request is appended here *immediately*, before any
decision about how to do it. An ask becomes a `T-0xx` task only after it is
scoped. If it is a question answered in chat, or a suggestion we adopt, it stays
here with that disposition. Nothing is deleted.

Statuses: `Pending` · `In progress` · `Blocked` · `Done` · `Answered` · `Deferred`.

Last audit: 2026-12-05 · HEAD `4ab8491` + full-corpus/UI hardening working tree.

| ID | Ask (as received, condensed) | Status | Tracked in |
| --- | --- | --- | --- |
| A-001 | Fix the commit labelled “initial commit” after ~70 commits and give it a real name. | Done | `TASKS.md` T-010 |
| A-002 | Fix the commit author email across the whole history. | Done | `TASKS.md` T-010 |
| A-003 | Squash the ~75 fake README-only commits into meaningful history. | Done | `TASKS.md` T-010 |
| A-004 | Research the IslamHouse.com team that invited the project; give a brief and a recommendation. | Done | T-022, `docs/PARTNERSHIP.md` |
| A-005 | Reply safely to the invitation: no secrets, no exclusivity/payment, clarify what “partner” means, ask for written confirmation for app stores, keep branding to source credit. | Done | T-022, draft in `docs/PARTNERSHIP.md` (maintainer sends) |
| A-006 | Migrate the Quran/tafsir/hadith data layer to the official IslamHouse / QuranEnc / HadeethEnc APIs and add attribution UI. | Done | T-011, T-012 |
| A-007 | Follow the publishers' content conditions (no text edits, cite source/author, keep version metadata, refresh copies, no bad ads, never present AI text as official, no ISBN/exclusivity, label abridgements). | Done | `SOURCES.md`, `README.md`, T-012 |
| A-008 | Add a Sources/Credits page, an in-UI attribution line, and the AI disclaimer. | Done | T-012, `docs/STATUS.md` |
| A-009 | Implement the RAG system with `light`/`long`/`graph` modes, n8n, and new tooling; research existing apps, gaps, and libraries to reuse. | In progress | T-003, T-014, T-015, `docs/RAG.md`, `docs/RESEARCH.md` |
| A-010 | Fix the blank page after connecting GitHub to Vercel. | Done | T-001 |
| A-011 | Deep research on the science of hadith and Quran preservation: revelation, collection, narrators, scholars, madhhabs, fiqh, collection history. | Done | T-023, `docs/ISLAMIC-SCIENCE.md` |
| A-012 | Build semantic lookup that helps when the user knows the concept but not the reference; combine Quran + tafsir + hadith; show authenticity, isnad, narrator history, and clickable citations. | In progress | T-003, T-004 |
| A-013 | Write agent/task instructions so no earlier ask is forgotten; track done/pending/not-started; always commit with the user's identity. | Done | T-002, `AGENTS.md` §0.1–0.2, this file |
| A-014 | Check existing libraries, repos, and APIs; reuse before building; optimise on top of them. | Done | `AGENTS.md` §0.3, `docs/RESEARCH.md` |
| A-015 | Provide better session continuity than copying session md/json, including across machines, and explain how to reuse it. | Done | T-016, `docs/CONTINUITY.md`, `pnpm session:brief` |
| A-016 | Replace the suspended Replit live link with `https://al-muhandis.vercel.app/`. | Done | `README.md`, `AGENTS.md` §5 |
| A-017 | Deploy by pushing to GitHub and letting Vercel auto-deploy, not by direct CLI deploy. | Done | T-016, T-020 |
| A-018 | Explain what the user must do for reliable Vercel ↔ GitHub auto-deploy. | Answered | chat + `AGENTS.md` §5 |
| A-019 | Give prompts to generate the app icon/logo and the social preview image. | Done | `docs/BRANDING.md` §1–2 |
| A-020 | Handle missing `DATABASE_URL`/Clerk/AI keys: demo or simulate now, integrate later; every claim must be backed by test, simulation, research, or verification. | Done (demo) / Blocked (full) | T-018, T-020, `docs/STATUS.md`, `AGENTS.md` §0.4 |
| A-021 | Anyone forking/cloning must continue without asking the maintainer; support parallel task claims, sync, and distribution. | Done | T-019, `docs/COLLABORATION.md`, `CONTRIBUTING.md` |
| A-022 | Continue T-018 demo mode and convert the Express API to Vercel functions. | Done | T-018, T-020 |
| A-023 | Answer side questions in chat without stopping the current task. | Done | behaviour; answers recorded in chat |
| A-024 | Give leak-free, step-by-step key placement and rotation instructions (Vercel / Neon / Supabase / NVIDIA / Gemini). | Done | `docs/NVIDIA.md` §5 |
| A-025 | Recommend Neon or Supabase. | Answered | chat; decision recorded in T-007 (Neon recommended) |
| A-026 | Add Clerk publishable/secret keys and `VITE_CLERK_PUBLISHABLE_KEY`. | Blocked | T-007; needs keys from the user |
| A-027 | Use NVIDIA free NIM endpoints + Gemini with multiple keys, retries, and fallback across models then keys. | Done (code/tests + live NVIDIA) / Pending (live Gemini drill) | T-021, `docs/NVIDIA.md`; live NVIDIA chat answered in ~3.3 s; Gemini is configured but not yet forced |
| A-037 | Deeply evaluate every supplied Islamic API/resource/library link — usefulness, integration path, and what makes the app complete. | Done | T-024, `docs/SOURCES-CATALOG.md` (all 173 URLs) |
| A-038 | Use the supplied NVIDIA/Gemini keys now without leaking them; the maintainer will rotate later. | Done (no leak) | The keys were added directly in Vercel (Production), never written to the repo, a file, a log, or a command. `/api/status` shows 1 key per provider; live NVIDIA chat Verified. Rotate at will. |
| A-028 | Research the three NVIDIA pages (models, agentic-tools/skills, blueprints); find suitable free models; verify before use. | Done (docs) / Blocked (live) | `docs/NVIDIA.md`; live calls need `NVIDIA_API_KEY` |
| A-029 | Inspect and use the three supplied brand images (arch banner, meem icon, mosque-book emblem). | Done | T-017, commit `59dbc3d` |
| A-030 | Confirm GitHub → Vercel auto-redeploy is configured. | Done | T-016, live `/api/status` commit match |
| A-031 | Explain the stale commit count / unmerged branch and merge so Vercel redeploys. | Done | PR #1 merged as `292c050` |
| A-032 | Consider a multi-agent swarm to build faster. | Answered | adopted where work parallelises; no standalone deliverable |
| A-033 | Keep a user-asks file so no request is lost; promote to `TASKS.md` after a decision. | Done | `USER-ASKS.md`, `AGENTS.md` §0.2.1, `pnpm session:brief` |
| A-034 | Finish wiring the brand artwork (sidebar, hero, OG card, Sources emblem). | Done | T-017, commit `59dbc3d` |
| A-035 | Document the NVIDIA/Gemini integration and answer the database and multi-key-provider questions. | Done | `docs/NVIDIA.md`, chat |
| A-036 | Make the app fast, efficient, and high-performance. | In progress | T-008 |
| A-039 | Fix the sidebar UX: clear separation, expandable groups/tree, nothing hidden under the static bottom block, visible boundary. | Done (Playwright-verified on `2643597`) | T-008/T-025, `components/layout.tsx` |
| A-040 | Make admin/editorial pages private; they were public even for guests. | Done (live 403 + SPA gate) | T-007, `middlewares/requireAdmin.ts`, `App.tsx` |
| A-041 | Fix hadith flashcards that opened empty. | Done (collection endpoint verified) | T-004, `pages/hadith-flashcards.tsx` |
| A-042 | Fix empty hadith grade pages (`Da'if Jiddan`, `Mawdu'`, …) whose headline counts were inflated; counts must match the imported rows. | Done (live counts verified) | T-004, `routes/hadith.ts`, `pages/hadith-grade.tsx` |
| A-043 | Fix isnad chains: include every narrator and the sahaba; never label the Prophet ﷺ as a Companion. | Done (live Bukhari/Abu Dawud verified) | T-004, `utils/isnad-parser.ts`, `data/narrators.ts`, `components/isnad-map.tsx` |
| A-044 | Add a real mushaf page-by-page book mode, a vertical word-by-word mode with translation, and ayah-by-ayah tafsir access. | Done (live page/words/tafsir verified) | T-005, `routes/quran.ts`, `pages/mushaf.tsx` |
| A-045 | Fix the Clerk theme/dark-mode mismatch; replace visible “Clerk” with “Al Muhandis”, show the logo, remove old/duplicate logos. | Done (Playwright-verified sign-in card on `2643597`; signed-in Account dialog manual check pending) | T-007/T-025, `lib/clerk-appearance.ts`, `App.tsx`, `components/layout.tsx` |
| A-046 | Deeply read the newer Sunnah.com/Dorar/Hadith Project links and the Quran/mushaf/rijal/tafsir/audio/TTS/OCR/UI source list; record usefulness and integration path. | Done | T-024, `docs/SOURCES-CATALOG.md` §16.1 |
| A-047 | Fix the Clerk regression: change only colours/branding, do not change the dialog size/layout; restore the previous layout; fix text that blends into the background; hide “Secured by Clerk”; make the sidebar System group scrollable/collapsible and make all groups accordion (one open at a time); stop the “Acc…” truncation. | Done in code; sign-in card + sidebar validated with Playwright/Chromium. Account dialog needs a manual signed-in view (Turnstile blocks automated signup) | T-025, `lib/clerk-appearance.ts`, `App.tsx`, `components/layout.tsx` |
| A-048 | Show the Admin tab only to a server-verified administrator, not every signed-in user. | Done (live non-admin check on `3761340`: `admin:false`, `/api/collections` 403, no Admin link) | T-007, `routes/auth.ts`, `lib/admin.ts`, `components/layout.tsx` |
| A-049 | Read the Master Plan and the categorized Islamic-app resources and implement their phases. | In progress (Phase 1 narrator web, Phase 3 tafsir/related, Phase 4 audio/A-B, Phase 5 search/eval, Phase 8 PWA/PWA shell shipped in this batch; remaining phases listed in `docs/MASTER-PLAN.md`) | T-026…T-029 |
| A-050 | Hide the Clerk provider footer in the Account dialog (“Secured by Clerk” and the dev badge) without changing the dialog layout. | Code + build done; live visual check after deploy | T-025, `lib/clerk-appearance.ts`, `index.css` |
| A-051 | Fix unified search quality: golden query “Seven people whome Allah put under his throne” must put Bukhari 660 and Muslim 1031 in the top 3 with no irrelevant padding; reject keyword-only ranking, common-word matches, duplicates, full-commentary dumps, wrong/inferred grades, and the raw result-count-as-success UI. Add 20+ golden queries, group results, threshold, best match, cited summary. | In progress (audit done: our imported Muslim edition numbers the seven-shade hadith 2379, not 1031; Bukhari 660 confirmed. Grade + ranking fixes underway) | T-030 |
| A-052 | Narrators and chains: import hadith-kg (49,819 narrators, sanad_rawis links, aqwal/critics, tabaqat) after a size/licence spike (CC-BY-4.0, credit author); resolve chains by narrator ID rather than name strings; map our hadiths by collection+number then matn; fix duplicate Companion step and the real Prophet connector; counts from the chain link table; narrator page search + pagination with the 100 curated bios kept as featured. Acceptance: Tirmidhi 1834 shows all 7 narrators + the Prophet, no duplicates; Shu'ba, Aisha and Ali non-zero; ~49k narrators; STATUS row. | In progress (logged; spike first) | T-031 |
| A-053 | Mushaf correctness and feel: derive the header (surah/juz/hizb/page) from the page's first verse key on every page change; put the page in the URL (`/mushaf/page/N`); jump to a surah's start page in page mode; tests for pages 1, 2, Al-A'raf start, 604; 15-line Madani layout with QUL/Quran.com line data + page fonts (licence check first), frame/margins, surah banner, centred bismillah, header/footer, hizb markers, paper theme, RTL swipe/page-flip, two-page spread on wide screens, remember last page; translation/tajweed toggles off by default in page mode. Acceptance: header and page always agree; Playwright checks for the four pages; screenshots attached. | In progress (logged; licence spike first) | T-032 |
| A-054 | Trust and polish pass: single source of truth for numbers (home, grade overview and collection counts read `/api/hadith/summary` + `/api/status`, thousands separators, test home totals = Hadith totals); show grader name next to every grade, never infer from commentary, show "Disputed" with verdicts when graders disagree, re-check Abu Dawud #10 (Munkar vs Daif) and #19, mark Bukhari/Muslim "Collection-level: authentic by scholarly consensus" and exclude from the Sahih count or footnote it, remove "Unknown" on collection cards; Quran reader footnotes as superscripts + popover/panel (no raw `[n]`), larger Arabic + higher-contrast translation + font-size control, Amharic in the translation selector (not Tafseer), fix/hide Sa'di (EN) unavailable state, related verses → tafsir cross-references + embedding similarity (hide when low), tafsir in a drawer/expanded panel with no nested scroll; mushaf juz derived from page + verse and consistent with the surah list (Al-A'raf Juz 8, Ali 'Imran Juz 3), verify word glosses against Quran.com; merge the two "About isnad" blocks into one collapsible note, show Arabic isnad once, keep Task A chain tree; home order Continue reading → Daily ayah → Search, drop sidebar-duplicating tiles. Acceptance: Playwright totals match across pages, no `[n]` on the Quran reader, grader names on every graded hadith; screenshots; STATUS rows. | In progress (logged; implementation pending) | T-033 |

---

## Gaps found by the 2026-12-05 audit

1. **A-004 / A-005 — the IslamHouse invitation.** It had no research note or
   reply draft anywhere in the repo. Closed in **T-022**:
   `docs/PARTNERSHIP.md` verifies the organisation and includes a safe reply.
   The maintainer still has to send the email.
2. **A-011 — deep Islamic-science research.** T-004/T-005/T-006 described the
   *data model and UI*, but no document laid out the scholarship. Closed in
   **T-023**: `docs/ISLAMIC-SCIENCE.md` covers Quran preservation, hadith
   science, narrator criticism, the collections, the madhhabs, and the schema
   mapping. Its Part 10 lists the page-level verification still owed before any
   content row can move from Demo to Verified.

Everything else is either Done, answered in chat, or correctly Blocked on a
missing key.

---

## How this file is maintained

1. On every new user message, append a row (or update an existing one) before
   starting the work. One row per distinct ask.
2. If the ask needs implementation, create or link a `T-0xx` in `TASKS.md`.
3. Keep the status honest: `Done` only with a commit/test/live check; otherwise
   `In progress`, `Blocked`, or `Pending`.
4. At every checkpoint, reconcile this file with `TASKS.md` and `.agent/state.json`.
5. Never delete a row. If an ask is dropped, mark it `Deferred` with the reason.
