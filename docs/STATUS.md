# Feature status — what is actually verified

This file exists so no claim outruns the evidence. Update it whenever a feature
changes state. Three states only:

- **Verified** — exercised by a test, a live check, or a cited source.
- **Demo** — works against bundled sample data; not a production corpus.
- **Blocked** — code exists but cannot run without a missing dependency.

Last updated: 2026-12-05 · commit `212524d` · live
<https://al-muhandis.vercel.app/>

| Area | State | Evidence | What is missing |
| --- | --- | --- | --- |
| Static SPA renders | Verified | Playwright: `/`, `/quran`, `/hadith`, `/search`, `/ask-scholar`, `/sources`, `/sign-in` return content, no page errors | — |
| Git push → Vercel deploy | Verified | Push `f8e8994` created `source=git` deployment, READY, aliased to `al-muhandis.vercel.app` | — |
| Session continuity | Verified | `pnpm session:brief` in a clean tree; `SESSION.md`/`TASKS.md`/state loaded together | — |
| Collaboration claims | Verified | `pnpm task claim/release/status/suggest`; stale leases and path conflicts reported | GitHub write access for claim commits (fork flow documented) |
| CI gate | Verified | GitHub Actions run `47494456820` on `212524d`: install, typecheck, frontend build all green | — |
| Typecheck / build | Verified | `pnpm run typecheck`, `pnpm --filter @workspace/al-muhandis run build` | — |
| Clerk auth | Blocked | Adapter renders honest stubs when no key; `/sign-in` explains | `VITE_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY` |
| Quran reader content | Blocked | Empty state renders; API client guards HTML responses | `DATABASE_URL`, seeded Postgres, API host |
| Hadith browser content | Blocked | Empty state renders | `DATABASE_URL`, seeded Postgres, API host |
| Search | Blocked | UI renders | API + DB |
| Ask Scholar RAG answers | Blocked | Code, schema, UI, n8n docs exist | Postgres + pgvector, seeded corpus, RAG index, model key |
| Bookmarks / journal persistence | Blocked | UI renders | Clerk + DB + API |
| Admin | Blocked | Route renders | Clerk + DB + API |
| Demo dataset (read-only) | Not started | — | T-018 |
| Brand icon / OG image | Not started | Placeholders only | T-017 |

## Rules

1. A claim in the README, UI, or a commit must map to a row here.
2. “Blocked” is not a failure; claiming it works is.
3. When a dependency arrives, change the row to Verified only after a real check,
   not after configuration alone.
