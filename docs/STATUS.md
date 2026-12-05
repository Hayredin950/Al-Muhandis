# Feature status — what is actually verified

This file exists so no claim outruns the evidence. Update it whenever a feature
changes state. Three states only:

- **Verified** — exercised by a test, a live check, or a cited source.
- **Demo** — works against bundled sample data; not a production corpus.
- **Blocked** — code exists but cannot run without a missing dependency.

Last updated: 2026-12-05 · commit `27d2cdd` + Clerk-alias working tree · live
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
| Database configured | Verified | `/api/status` on `27d2cdd`: `databaseConfigured: true`, `databaseHealth.reachable: true`, `schemaReady: false` | Run migrations + seed |
| Demo fallback when DB is not ready | Verified | On `27d2cdd` the API reports `mode: "demo"`, sets `x-al-muhandis-data-mode: demo`, and serves the Quran/HadeethEnc snapshot instead of 500 | — |
| Quran reader content | Demo | `/api/quran/surahs` → 114; `/api/quran/surahs/1/ayahs` → 7; snapshot sources QuranEnc `english_saheeh` (Noor International Center v1.1.2) | Full corpus: migrate + seed the configured Postgres |
| Hadith browser content | Demo | `/api/hadith/collections` and `/api/hadith/collections/hadeethenc/hadiths` return attributed HadeethEnc records | Full collections: `DATABASE_URL` + seeded Postgres |
| Search | Demo | `/api/search?q=mercy` returns matched ayahs/hadiths from the snapshot | Real corpus index for full recall |
| Demo subset labelling | Verified | `DataModeBanner` shows the subset/source label; `/api/quran/surahs/3/ayahs` returns explicit 404 `demo_subset_limited` | — |
| AI answer generation | Blocked | `/api/ai/chat` returns 503 JSON `ai_unavailable`; code, UI, and disclaimer exist | `NVIDIA_API_KEY`/`GEMINI_API_KEY`/`OPENAI_API_KEY` + RAG corpus |
| Multi-provider fallback logic | Verified | `pnpm --filter @workspace/scripts test:providers` — 8 mocked checks: 401 key rotation, 429 same-key retry, 500 model fallback, NVIDIA→Gemini fallback, streaming fallback, circuit breaker, no-key 503, non-secret status | — |
| Live NVIDIA/Gemini calls | Blocked | Registry wired; `/api/status` on `27d2cdd` reports `nvidia.keys: 0` and `gemini.keys: 0`, so no live call has been made | `NVIDIA_API_KEY`, `GEMINI_API_KEY` (Production) + redeploy |
| Clerk auth | Blocked (keys present, flow not exercised) | `CLERK_SECRET_KEY` and `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` are configured; the client now accepts both `VITE_` and `NEXT_PUBLIC_` names (build in progress) | A real sign-in/sign-out check after deploy |
| Bookmarks / journal persistence | Blocked | UI renders | Clerk + DB + API |
| Admin | Blocked | Route renders | Clerk + DB + API |
| Source/tool evaluation | Verified | `docs/SOURCES-CATALOG.md` evaluates all 173 supplied URLs (160 unique) with live HTTP/registry checks, licences, integration paths, and verdicts; rejected sources have concrete reasons | — |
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
