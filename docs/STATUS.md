# Feature status — what is actually verified

This file exists so no claim outruns the evidence. Update it whenever a feature
changes state. Three states only:

- **Verified** — exercised by a test, a live check, or a cited source.
- **Demo** — works against bundled sample data; not a production corpus.
- **Blocked** — code exists but cannot run without a missing dependency.

Last updated: 2026-12-05 · live commit `3761340` · this Master Plan batch is
built locally and awaits push/deploy · live
<https://al-muhandis.vercel.app/>

| Area | State | Evidence | What is missing |
| --- | --- | --- | --- |
| Static SPA renders | Verified | Live `/`, `/quran`, `/hadith`, `/sources` return 200 HTML; Playwright route checks pass | — |
| Git push → Vercel deploy | Verified | Merge `292c050` auto-deployed from `main`; `/api/status` reports `commit: "292c050"`, `runtime: "vercel"`, `environment: "production"` | — |
| Session continuity | Verified | `pnpm session:brief` in a clean tree; `SESSION.md`/`TASKS.md`/state loaded together | — |
| Collaboration claims | Verified | `pnpm task claim/release/status/suggest`; stale leases and path conflicts reported | GitHub write access for claim commits (fork flow documented) |
| CI gate | Verified | GitHub Actions CI passes install, typecheck, frontend build on the merged commit | — |
| Typecheck / build | Verified | `pnpm run typecheck`, frontend build, and `@workspace/api-server` build | — |
| Vercel API function | Verified | `/api/status`, `/api/healthz`, `/api/quran/surahs`, `/api/quran/surahs/1/ayahs`, `/api/hadith/collections`, `/api/search?q=mercy` return JSON; unknown route returns 404 JSON | — |
| Database configured | Verified | Neon project `mute-wind-04620158` migrated and seeded; `/api/status` reports `mode: "database"`, `databaseConfigured: true`, `reachable: true`, `schemaReady: true` and live content counts | — |
| Demo fallback when DB is not ready | Verified | Before migration, the API reported `mode: "demo"`, set `x-al-muhandis-data-mode: demo`, and served the Quran/HadeethEnc snapshot instead of 500; it flipped to `database` with no code change after seeding | — |
| Quran reader content | Verified | Full corpus imported from QuranEnc `english_saheeh` (Noor International Center v1.1.2): **6,236 ayahs, 114 surahs**; `/api/quran/surahs/3/ayahs` and `/api/quran/surahs/18/ayahs` return 200 | — |
| Hadith browser content | Verified | **36,472 hadiths** imported from the fawazahmed0 CDN mirror: bukhari 7,589 · muslim 7,563 · nasai 5,765 · abu-dawud 5,274 · ibn-majah 4,343 · tirmidhi 3,998 · malik 1,858 · nawawi-40 42 · qudsi 40. Collection totals are computed from real rows | Bukhari/Muslim use the consensus grade "Sahih"; per-hadith grading for those two is not in the source edition |
| Hadith grade pages | Verified in code; live re-check after deploy | `/api/hadith/summary` is DB-only; `Da'if Jiddan` and `Ḥasan Ṣaḥīḥ` are derived from preserved `grade_reason` text; `/api/hadith/by-grade/:grade` no longer falls back to an unrelated estimate, so a real zero is shown as a real zero with an explanatory empty state | Live confirmation on the deployed commit |
| Hadith flashcards | Verified in code; live re-check after deploy | Deck loading switched from fetching numbers `1..25` to `/api/hadith/collections/:id/hadiths?page=N&limit=60`, filters rows without Arabic text, and shows an explicit load error instead of an empty deck | Live confirmation after deploy |
| Isnad chains | Verified by parser test | `parseIsnad` splits isnad from matn, extracts every `حدثنا/أخبرنا/سمع/عن` link (including single-word names), includes the Companion named on the record, and appends the Prophet ﷺ as `role: "prophet"` only when the text actually links to him. Bukhari #1 resolves to Al-Humaidi → Sufyan → Yahya → Muhammad al-Taymi → Alqama → Umar → Prophet. A chain that stops at an unnamed shaykh (Abu Dawud #3) is not silently completed; it keeps the shaykh and adds a defect | Page-level verification of more chains across collections |
| Mushaf page mode | Verified against Quran.com API; live re-check after deploy | `/api/quran/pages/:page` proxies Quran.com v4 `verses/by_page` for pages 1–604, merges the local QuranEnc translation by verse key, and returns Uthmani words with line numbers; the reader has Surah/Page toggle, jump-to-page, and a 15-line-style page | 604 QCF page fonts (QUL) still need a licence check |
| Word-by-word + tafsir | Verified in code; live re-check after deploy | `/api/quran/ayahs/:id/words` falls back to Quran.com word data for ayahs missing the demo subset; the reader shows a vertical word list (Arabic, transliteration, translation) and a verse-level As-Sa'di tafsir panel from QuranEnc | — |
| Search | Verified in code; re-check after deploy | `/api/search` tokenises natural-language queries, applies a conservative synonym map, retrieves with OR across every matching ayah, and now ranks with inverse-document-frequency weights plus hit/length tie-breakers. Baseline before the fix: recall@10 28.0% / top-1 12.0% / MRR 0.182 on the 100-question set | Run `pnpm eval:retrieval` after deploy and record the measured score; embeddings/reranker still pending |
| Narrator web | Verified in code; live re-check after deploy | `/api/narrators` exposes 100 curated narrators with real corpus counts; `/api/narrators/:id` returns biography, named jarh wa ta'dil, resolved teachers/students and verified chain links; `/narrators` and `/narrators/:id` render, and isnad nodes deep-link to profiles | Live check of the list, a profile, and Bukhari 1 links; full 49,819-narrator graph not imported |
| Classical tafsir tabs | Verified in code; live re-check after deploy | `/api/quran/ayahs/:id/tafsirs` returns six published editions (Ibn Kathir 169, Ma'arif 168, Muyassar 16, Tabari 15, Qurtubi 90, Sa'di 91) with author, language, direction and source URL, cached six hours; the reader shows them as tabs | Live panel check; asbab and tafsir cross-references pending |
| Related verses | Verified in code; live re-check after deploy | `/api/quran/ayahs/:id/related` ranks by transparent translation-token overlap and names the method in the response; the reader shows the panel | Embedding similarity and curated topics pending |
| Media Session + A-B loop | Verified in code; browser check after deploy | Audio provider sets `MediaMetadata` (surah, ayah, human reciter, own artwork) and play/pause/prev/next/seek handlers; A-B loop repeats a time range inside the current ayah and clears on track change | Word-level timings/highlight pending |
| Recitation check (browser ASR) | Verified in code; needs a live microphone check | Check mode uses the Web Speech API with Arabic normalisation and edit-distance alignment, reporting word coverage, missed and extra words. It is labelled a practice aid, not a tajweed ruling; unsupported browsers say so | Quran-tuned Whisper worker, accuracy test set, and tajweed rules remain Blocked/pending |
| PWA offline shell | Code only; needs an offline browser check | `public/sw.js` caches the app shell and brand icons, uses cache-first for hashed assets, and stale-while-revalidate for read-only Quran/hadith GETs. Auth/admin paths and non-GET requests are never cached; registration is production-only | Verify install/offline in a browser; IndexedDB Quran text (Dexie) not added |
| Retrieval evaluation | Verified harness; baseline measured | `pnpm eval:retrieval` validates a 100-question set and scores recall@k/top-1/MRR against `/api/search`; baseline 28.0% recall@10 on `3761340` exposed the 120-row candidate cap | Domain review of the expected references; hadith questions and faithfulness scoring pending |
| Demo subset labelling | Verified | `DataModeBanner` shows the subset/source label; `/api/quran/surahs/3/ayahs` returns explicit 404 `demo_subset_limited` | — |
| AI answer generation | Verified | Live `POST /api/ai/chat` returned `{"content":"ready"}` with provider `nvidia`, model `nvidia/nemotron-3.5-lightning-30b-a3b`, and the disclaimer in ~3.3 s | RAG grounding still being indexed |
| Multi-provider fallback logic | Verified | `pnpm --filter @workspace/scripts test:providers` — 8 mocked checks: 401 key rotation, 429 same-key retry, 500 model fallback, NVIDIA→Gemini fallback, streaming fallback, circuit breaker, no-key 503, non-secret status | — |
| Live NVIDIA call (primary chat) | Verified | `/api/status` reports `nvidia.keys: 1`, `configured: true`, `chat.target.provider: "nvidia"`; live chat answered in ~3.3 s | — |
| Live Gemini call (fallback) | Blocked | `gemini.keys: 1` is configured and Gemini is second in the order, but no forced-failure drill has exercised it | Temporarily set `AI_PROVIDER_ORDER=gemini` (or force a target) and run one live call |
| RAG vector index | Blocked | `rag-index --no-embeddings` builds the lexical corpus; no embedding key is available locally | Run `rag-index` with `NVIDIA_API_KEY` (2048-d) or `OPENAI_API_KEY` (1536-d) |
| Clerk auth | Blocked (sign-in flow not exercised; sign-in card visually verified) | `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` are configured; the client accepts both `VITE_` and `NEXT_PUBLIC_` names. Playwright/Chromium on `2643597`: `/sign-in` renders the real Clerk card with the Al-Muhandis logo, dark theme, gold primary, and the “Don’t have an account? Sign up” action; **no “Secured by Clerk” text**; only the development-instance “Development mode” notice remains. Theming is colour/branding only (native sizing restored) and the Account dialog is themed through `userProfileProps` | A real sign-in/sign-out check and a visual Account-dialog check; automated sign-up is blocked by Clerk’s Turnstile bot check, so that dialog still needs a manual signed-in view. Production Clerk keys or the dashboard “Remove branding” toggle are required to remove the dev notice |
| Bookmarks / journal persistence | Blocked | UI renders | Clerk + DB + API |
| Admin | Verified server-side; SPA gate code-verified | `/api/collections` (full list) and every collection/item mutation require `requireAdmin`. Live check on `1b29a05`: an unauthenticated request returns `403 {"code":"admin_required"}`. The SPA gate also verifies `/api/collections` before rendering the editor, so a signed-in non-admin or a direct URL gets the blocked page. Set `ADMIN_USER_IDS` or a Clerk admin role to use the editor | Visual check of the blocked page in a browser |
| Source/tool evaluation | Verified | `docs/SOURCES-CATALOG.md` evaluates all 173 originally supplied URLs (160 unique) with live HTTP/registry checks, licences, integration paths, and verdicts; §16.1 evaluates the follow-up Quran/mushaf/rijal/tafsir/audio/TTS/OCR/UI links. Rejected sources have concrete reasons | — |
| Sidebar navigation | Verified | Playwright/Chromium on `2643597`: one scroll container with a single-open accordion (opening Read closed System and vice versa), System sits inside the nav (not a static footer), and the “Sign In” row is fixed at the bottom and fully inside the 1000 px viewport; mobile 390×844 shows the same System/Sources/Sign In rows | — |
| Brand icon / OG image | Verified | Supplied arch/meem/mihrab artwork wired into favicon, sidebar, home hero, and a 1200×630 OG card; production build passes | Crawler-debugger re-scrape after cache expiry |

### Turning Demo into Verified

Follow [`docs/PRODUCTION-SETUP.md`](./PRODUCTION-SETUP.md): add the Vercel env
names, run `db push` + `rag_pgvector.sql` + the seed scripts, then confirm
`/api/status` flips to `mode: "database"`, `schemaReady: true`, and
`aiProviders.*.keys >= 1`.

---

## Rules

1. A claim in the README, UI, or a commit must map to a row here.
2. “Blocked” is not a failure; claiming it works is.
3. When a dependency arrives, change the row to Verified only after a real check,
   not after configuration alone.
