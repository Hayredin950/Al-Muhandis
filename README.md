<div align="center">

<img src="artifacts/al-muhandis/public/brand/logo-mark.png" alt="Al-Muhandis logo" height="150">

# Al-Muhandis

**An independent Quran and hadith study platform — Arabic text, translations, tafsir, and AI-assisted reading tools.**

**Live app:** <https://al-muhandis.vercel.app/>

> **Resuming work (human or agent)?** Run `pnpm session:brief`. It prints the
> current focus, the newest checkpoint, open blockers, git state, and which env
> vars are present. See [`docs/CONTINUITY.md`](./docs/CONTINUITY.md) for the
> cross-session and cross-machine protocol.

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-61DAFB?style=flat&logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=flat&logo=vite&logoColor=white)](https://vite.dev/)

</div>

> **AI disclaimer:** “AI-assisted answer. Not a fatwa. Verify with the cited sources.”
>
> AI-generated or AI-assisted text is labelled throughout the app. It is not a
> scholarly verdict and should not be treated as a fatwa.

## Overview

Al-Muhandis is a full-stack TypeScript workspace for reading and studying the
Quran and hadith. It combines an official-source content pipeline with a React
reader, a searchable hadith browser, and study tools such as bookmarks, notes,
flashcards, and reading progress.

## Features

### Quran
- Verse-by-verse reader with Arabic text and translation from the same official
  QuranEnc edition.
- Complete 114 surahs and 6,236 ayahs, with juz boundaries derived from the
  standard 30-juz divisions.
- Mushaf-style continuous reading view, audio recitation, and word-by-word
  analysis for selected surahs.
- Tafsir panel: official Arabic As-Sa'di tafsir plus a clearly labelled
  AI-assisted English rendering.

### Hadith
- **HadeethEnc** curated browser with categories, original Arabic, English
  translation, grade, attribution, and explanation.
- Full canonical collections (Bukhari, Muslim, Abu Dawud, Tirmidhi, Nasa'i,
  Ibn Majah, Malik, Nawawi 40, Qudsi) with grade badges, isnad views, and
  narrator information.
- Search across Quran and hadith, topic pages, weak-hadith reference, and
  flashcards.

### Study tools
- Bookmarks, personal notes and journal, collections, reading goals, khatmah
  plans, hifz tracking, and a reading analytics dashboard.
- Sources & Credits page with publisher, edition, version, and AI disclosure.

### Grounded RAG (light · long · graph)
- **Light** mode for fast passage retrieval, **Long** mode for small-to-big
  context expansion, and **Graph** mode for relationship questions across
  ayah ↔ tafsir ↔ hadith ↔ topic ↔ narrator links.
- Deterministic **Auto** router picks a mode without spending a model call.
- Hybrid retrieval combines pgvector embeddings with Postgres full-text search
  (RRF fusion), with Arabic normalisation and a lexical fallback.
- Every answer shows linked citations, source grades, retrieval latency, and the
  required AI disclaimer. A citation digest is returned when no model is
  configured.
- n8n automation for batch ingestion, scheduled graph refresh, and one-shot ask
  endpoints. See [docs/RAG.md](./docs/RAG.md) and
  [docs/n8n/README.md](./docs/n8n/README.md).

## Official content sources

| Content | Source | Edition / version |
| --- | --- | --- |
| Quran Arabic + English | QuranEnc | `english_saheeh` (Noor International Center), v1.1.2 |
| Quran Arabic + Amharic | QuranEnc | `amharic_sadiq` (Muhammad Sadiq), v1.1.2 |
| Arabic tafsir | QuranEnc | `arabic_saadi` (As-Sa'di), v1.0.0 |
| Curated hadith | HadeethEnc | Official curated entries |
| Full hadith numbering | Fawaz Ahmed Hadith API | Canonical collection mirror |
| Further reading | IslamHouse | Official books and articles |

See [SOURCES.md](./SOURCES.md) for endpoint details, fallback disclosure, and
attribution notes, and [CREDITS.md](./CREDITS.md) for the full credit list.

No publisher listed above endorses this project. Their names appear only as
source credits. No ISBN, exclusive rights, partnership, or paid placement is
claimed.

## Tech stack

| Layer | Technologies |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, TanStack Query, Wouter, Framer Motion |
| Backend | Node.js, Express 5, TypeScript, Zod |
| Database | PostgreSQL, Drizzle ORM, pgvector |
| Auth | Clerk |
| AI | OpenAI-compatible API (streaming SSE), hybrid RAG |
| Automation | n8n webhooks and schedules |
| Tooling | pnpm workspaces, esbuild, Orval (OpenAPI codegen) |

## Repository structure

```
Al-Muhandis/
├── artifacts/
│   ├── al-muhandis/        # React + Vite frontend
│   ├── api-server/         # Express API and content integrations
│   └── mockup-sandbox/     # UI mockup sandbox
├── lib/
│   ├── api-client-react/   # Generated React API client
│   ├── api-spec/           # OpenAPI specification
│   ├── api-zod/            # Shared Zod schemas
│   ├── db/                 # Drizzle schema, pgvector RAG tables, SQL migration
│   ├── rag/                # Retrieval, chunking, graph, embeddings, answers
│   └── integrations-openai-ai-server/  # OpenAI client
├── scripts/                # Seed, RAG index, and maintenance scripts
├── docs/
│   ├── RAG.md              # RAG architecture, API, configuration
│   ├── RESEARCH.md         # Landscape, gaps, build/buy decisions
│   ├── SOURCES-CATALOG.md  # Every supplied API/library, evaluated
│   ├── PRODUCTION-SETUP.md # Keys, migrations, seed, and live verification
│   └── n8n/                # Importable n8n workflows
├── SOURCES.md
└── CREDITS.md
```

## Getting started

### Prerequisites
- Node.js 22+ (pinned in `.nvmrc`; `nvm use`)
- pnpm 11 (pinned in `package.json`; `corepack enable`)
- PostgreSQL 15+ with pgvector (only for the API/RAG features)

### Install

```bash
git clone https://github.com/Hayredin950/Al-Muhandis.git
cd Al-Muhandis
corepack enable
pnpm install --frozen-lockfile
pnpm session:brief
```

`pnpm session:brief` is the resume screen: current focus, latest checkpoint,
active task claims, blockers, git state, and missing env vars. Read it before
changing code. To pick up work:

```bash
pnpm task status     # tasks + who holds them
pnpm task suggest    # unclaimed tasks that do not collide with active claims
pnpm task claim T-0xx --branch feat/t0xx --touches <paths>
```

See [CONTRIBUTING.md](./CONTRIBUTING.md) for the full loop and
[docs/COLLABORATION.md](./docs/COLLABORATION.md) for parallel work and handoff.

### Environment

Create a `.env` file (or set the variables in your host) with:

```env
# Required
DATABASE_URL=postgresql://user:password@localhost:5432/al_muhandis

# Clerk authentication
CLERK_PUBLISHABLE_KEY=pk_...
CLERK_SECRET_KEY=sk_...
VITE_CLERK_PUBLISHABLE_KEY=pk_...

# OpenAI-compatible AI integration
AI_INTEGRATIONS_OPENAI_BASE_URL=https://api.openai.com/v1
AI_INTEGRATIONS_OPENAI_API_KEY=sk-...

# RAG (optional overrides)
RAG_EMBEDDING_MODEL=text-embedding-3-small
# Must match rag_chunks.embedding halfvec(N); default 768.
RAG_EMBEDDING_DIM=768
RAG_ADMIN_TOKEN=generate-a-long-random-string

# Local development
PORT=5173
BASE_PATH=/
```

For the API server, `PORT` is required. The frontend defaults to port `5173`
and base path `/` when these are not set, so static builds work without extra
configuration.

### Database and seed data

```bash
# Push the Drizzle schema
pnpm --filter @workspace/db run push

# Seed surah metadata and base collections
pnpm --filter @workspace/scripts run seed

# Import all 114 surahs from QuranEnc (Arabic + English translation)
pnpm --filter @workspace/scripts run seed-quran-api

# Import the classical hadith collections (Fawaz mirror)
pnpm --filter @workspace/scripts run seed-hadiths-cdn

# Enable pgvector + indexes, then build the retrieval corpus
psql "$DATABASE_URL" -f lib/db/sql/rag_pgvector.sql
pnpm --filter @workspace/scripts run rag-index
```

`seed-quran-api` replaces existing ayah rows with the QuranEnc
`english_saheeh` edition and derives juz numbers from standard boundaries.
`rag-index` is incremental and can be scoped with `-- --source=quran,tafsir`.
See [docs/RAG.md](./docs/RAG.md) for modes, endpoints, and tuning.

### Develop

```bash
# API server
pnpm --filter @workspace/api-server run dev

# Frontend
pnpm --filter @workspace/al-muhandis run dev
```

### Build

```bash
pnpm run typecheck
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/al-muhandis run build
```

The frontend build outputs to `artifacts/al-muhandis/dist/public`.

## Deployment

The frontend is a static Vite SPA. The API server is an Express app that
requires `DATABASE_URL`, Clerk keys, and the OpenAI integration variables.
Postgres must have the `vector` extension for RAG features.

### Vercel

The project is Git-linked to `Hayredin950/Al-Muhandis` with `main` as the
production branch. **Push to `main`; Vercel builds and aliases
<https://al-muhandis.vercel.app/> automatically.** Do not run
`vercel deploy` for normal releases.

`vercel.json` builds the static SPA only. The API server is an Express app that
requires `DATABASE_URL`, Clerk keys, and the OpenAI integration variables; deploy
it separately (or as serverless functions) and point the frontend at it. The
static site runs without them and shows labelled empty states.

The API server can also be deployed on any Node.js host that provides
PostgreSQL and the required environment variables.

## Content and attribution policy

- Original Arabic Quran and hadith text is displayed without alteration.
- Translation editions show publisher and version metadata.
- HadeethEnc entries retain their grade, attribution, and explanation.
- AI-assisted text is labelled and is not a fatwa or official ruling.
- Full-collection hadith numbering uses the Fawaz Ahmed mirror because no
  official API currently exposes complete Bukhari/Muslim numbering. This is
  disclosed in the UI and in [SOURCES.md](./SOURCES.md).
- IslamHouse is credited as a source only; it does not endorse this project.

For corrections or takedown requests, open an issue at
<https://github.com/Hayredin950/Al-Muhandis/issues>.

## License

MIT © [Hayredin950](https://github.com/Hayredin950). See [LICENSE](./LICENSE).

---

<div align="center">
Made for the Muslim Ummah by Hayredin950.
</div>
