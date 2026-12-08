# Database architecture

Status: **decided and applied** (single main DB holds app content + the read-only graph; an optional second graph DB path remains available).
All sizes below are measured on the live Neon project, not estimated.

- Main database: **843 MB** used of Neon's 1,024 MB project limit (after `VACUUM FULL`, the embedding backfill, and `VACUUM (ANALYZE) rag_chunks`).
- Graph tables now in the main DB: **251 MB** (`kg_sanads` 114 + `kg_route_paths` 70 + `kg_hadiths` 67 + `kg_books` 0.2).
- Stored embeddings: **42,716 of 42,716 child chunks (100%)** as `halfvec(768)`.
- `rag_chunks`: 42,716 rows / 271 MB total (74 MB heap, 83 MB HNSW index, rest TOAST). `rag_documents`: 42,716 rows / 27 MB.

> **Update (Task J/N):** the four `kg_` tables were imported into the main
> database with their indexes, including the GIN path index. `graphPool` falls
> back to the main pool when `GRAPH_DATABASE_URL` is unset, so production chain
> resolution works without a second project. The second-Postgres procedure below
> is kept for a future move if the 1 GB ceiling is reached.

## What we measured (and what it disproved)

The common advice "pgvector embeddings are eating your 1 GB" was **wrong before
the backfill**: the HNSW index on `rag_chunks.embedding` was **16 KB** because no
vectors had been stored. It is now **83 MB** for the full corpus, which is the
expected cost rather than an anomaly. Before the backfill the space was held by:

| Object | Size | Scans | Decision |
| --- | --- | --- | --- |
| `rag_chunks_search_trgm` (GIN trigram) | 42 MB | 0 | **Dropped and removed from `rag_pgvector.sql`** — no code references it |
| `rag_chunks_search_tsv` (GIN tsvector) | 20 MB | 7 | Kept — used by `lib/rag/src/retrieval.ts` |
| `hadiths` table + indexes | 108 MB | — | Keep, core content |
| hadith-kg graph tables | 251 MB | — | Imported into the main DB; a second Postgres remains the fallback |
| narrator tables (aliases/relations/statements) | 96 MB | — | Keep, Task I profiles |
| `rag_documents` | 27 MB | — | Keep |

`VACUUM (FULL, ANALYZE)` on the seven largest mutable tables removed all dead
tuples (`hadiths` alone had 2,374) and rewrote their heap files. Together with
dropping the unused trigram index this took the project from **853 MB → 678 MB**,
freeing **175 MB** more headroom. Both operations are repeatable; the index is
recreatable at any time and was never queried (0 scans).

The embedding backfill then added the vectors it was always meant to add:
**678 MB → 843 MB**, of which `rag_chunks` grew from 106 MB to 271 MB (83 MB of
that is the HNSW index). The project keeps **~181 MB** of headroom, and
`VACUUM (ANALYZE) rag_chunks` refreshed planner statistics after the last batch.

## Recommendation

**Do not stack multiple free accounts of the same provider.** Free-tier terms from
Neon and Supabase generally forbid creating accounts to bypass limits, accounts can
be suspended together with their data, and you would lose joins, foreign keys and
transactions across the shards.

Instead **keep one writer and split only if needed**:

1. **Main Postgres (Neon, current project)** — users, bookmarks, notes, Quran,
   hadith text, search indexes, narrator profiles, RAG documents/chunks, the
   mapping table `hadith_kg_map`, and the read-only `kg_*` graph tables. This is
   the single writer for app state. Current: **843 MB**, leaving ~181 MB headroom.
2. **Graph Postgres (optional, a second Neon project)** — only if the main DB
   approaches 1 GB: `kg_books`, `kg_hadiths`, `kg_sanads`, `kg_route_paths`
   (**251 MB**). Neon's Free plan allows **100 projects with 1 GB each (20 GB
   total per account)**, so a second project in the *same account* is possible;
   no second email or second provider is needed. Accessed through
   `GRAPH_DATABASE_URL`.
3. **Vector store (later, only when RAG embeddings are actually generated)** —
   none today. See below.

This is a legitimate "split by purpose" architecture, not account-stacking: each
database has one role and is replaceable, with no data mirrored across accounts.

### Why the graph splits cleanly

Every graph query is keyed by `kg_group_id`, and the mapping
(`hadith_kg_map.our_hadith_id → kg_group_id`) is small and stays in the main DB.
There is **no cross-database join**: the API fetches the mapping from the main DB,
then fetches graph rows from the graph DB by group id and merges in application
code. That is already how `artifacts/api-server/src/routes/chains.ts` works.

### `GRAPH_DATABASE_URL`

`lib/db/src/index.ts` exports `graphPool` and `hasGraphDatabase`:

- If `GRAPH_DATABASE_URL` is set and differs from `DATABASE_URL`, a second pool is
  created.
- If it is unset, `graphPool === pool`, so single-database deployments keep
  working with no code change.

Graph endpoints (`/api/hadith/:collection/:number/chains`, `/kg-map`) use
`graphPool` for graph rows and `pool` for the mapping. The hadith detail endpoint
reads `hadith_kg_map` from `pool` and the group counts from `graphPool` separately.

## Loading the graph into a second Postgres (optional, future move)

The graph is already in the main DB. Follow this only if the main DB approaches
1 GB and you decide to move it out.

1. Create one project (Supabase free 500 MB, or a second Neon project).
2. Save its connection string to `/tmp/opencode/.alm-graph-db-url` (never paste it
   into chat or commit it).
3. Run:

   ```bash
   GRAPH_DATABASE_URL_FILE=/tmp/opencode/.alm-graph-db-url \
     python3 scripts/import-hadith-kg-graph.py
   ```

   The script prefers `--graph`, then `GRAPH_DATABASE_URL`, then
   `GRAPH_DATABASE_URL_FILE`, then `DATABASE_URL`. It exports TSVs to
   `/tmp/opencode/kg-graph/` and copies `kg_books`, `kg_hadiths`, `kg_sanads`,
   `kg_route_paths`.
4. Verify counts: `425 / 715,790 / 577,024 / 577,024` (route paths export every
   sanad; the live main DB holds the 474,126 routes in mapped groups).
5. Set `GRAPH_DATABASE_URL` in the deployment environment.
6. Once verified, drop the four `kg_*` tables from the main Neon project to
   reclaim ~228 MB.

## Vector plan (applied)

The column and the provider now share one width. `rag_chunks.embedding` is
**`halfvec(768)`**; NVIDIA Nemotron 3.5 Embed and OpenAI text-embedding-3 are
both asked for 768 d (Matryoshka truncation / `dimensions`). Half precision
halves both the heap and the HNSW index.

- Measured cost for all 42,716 chunks: **843 MB total DB** (from 678 MB), i.e.
  ~165 MB of vectors plus index; the HNSW index alone is 83 MB. The main DB
  keeps ~181 MB headroom, so the corpus fits without moving the graph.
- The backfill is resumable: `POST /api/rag/backfill` (or
  `pnpm --filter @workspace/scripts run rag-embed`) embeds one batch of
  NULL-embedding chunks per call under a two-minute lease row
  (`rag_backfill_lease`); an expired lease is taken over safely.
- `ensureEmbeddingColumn()` refuses to rewrite the column when real vectors
  exist; a dimension change is an explicit migration, never a silent config
  change.
- Keep `rag_chunks` text out of the vector table if it ever grows; store vectors
  keyed by chunk id.
- Only move to Qdrant Cloud (free 4 GB) or Zilliz (free 5 GB) if the corpus grows
  past roughly 100k chunks or multi-tenant filtering needs outgrow SQL.

| Option | Free room | When to use |
| --- | --- | --- |
| pgvector `halfvec(768)` in Neon | ~165 MB used for the full corpus; ~181 MB free | **Applied** |
| Qdrant Cloud | 4 GB, 0.5 vCPU / 1 GB RAM | >100k chunks or heavy filtered search |
| Zilliz (Milvus) | 5 GB | Large experiments |
| Pinecone Starter | 2 GB | Managed, but pauses after inactivity |

## Rules that keep this honest

- One writable database for app state. The graph DB is read-only corpus data.
- No mirrored/duplicated datasets across free accounts.
- Every count shown in the UI comes from `/api/status`, `/api/hadith/summary`, or
  a query on the database that owns the rows; nothing is estimated.
- The `hadith_kg_map` mapping is the only link between the two databases, and it
  is small enough to stay in the main DB.
- AI-assisted answer. Not a fatwa. Verify with the cited sources.
