# Database architecture

Status: **decided and applied** (single main DB holds app content + the read-only graph; an optional second graph DB path remains available).
All sizes below are measured on the live Neon project, not estimated.

- Main database: **853 MB** used of Neon's 1,024 MB project limit.
- Graph tables now in the main DB: **251 MB** (`kg_sanads` 114 + `kg_route_paths` 70 + `kg_hadiths` 67 + `kg_books` 0.2).
- Stored embeddings: **0** (`rag_chunks.embedding` is all NULL).
- `rag_chunks`: 42,716 rows / 206 MB. `rag_documents`: 42,716 rows / 54 MB.

> **Update (Task J/N):** the four `kg_` tables were imported into the main
> database with their indexes, including the GIN path index. `graphPool` falls
> back to the main pool when `GRAPH_DATABASE_URL` is unset, so production chain
> resolution works without a second project. The second-Postgres procedure below
> is kept for a future move if the 1 GB ceiling is reached.

## What we measured (and what it disproved)

The common advice "pgvector embeddings are eating your 1 GB" is **wrong for this
project**. The HNSW index on `rag_chunks.embedding` is **16 KB** because there are
no vectors yet. The space was actually held by:

| Object | Size | Scans | Decision |
| --- | --- | --- | --- |
| `rag_chunks_search_trgm` (GIN trigram) | 101 MB | 0 | **Dropped** — no code references it |
| `rag_chunks_search_tsv` (GIN tsvector) | 36 MB | 3 | Kept — used by `lib/rag/src/retrieval.ts` |
| `hadiths` table + indexes | 133 MB | — | Keep, core content |
| hadith-kg graph tables | 228 MB | — | Imported into the main DB; a second Postgres remains the fallback |
| narrator tables (aliases/relations/statements) | 141 MB | — | Keep, Task I profiles |
| `rag_documents` | 54 MB | — | Keep |

Dropping the unused trigram index took the project from **885 MB → 785 MB**.
That index is recreatable at any time; it was never queried (0 scans).

## Recommendation

**Do not stack multiple free accounts of the same provider.** Free-tier terms from
Neon and Supabase generally forbid creating accounts to bypass limits, accounts can
be suspended together with their data, and you would lose joins, foreign keys and
transactions across the shards.

Instead **keep one writer and split only if needed**:

1. **Main Postgres (Neon, current project)** — users, bookmarks, notes, Quran,
   hadith text, search indexes, narrator profiles, RAG documents/chunks, the
   mapping table `hadith_kg_map`, and the read-only `kg_*` graph tables. This is
   the single writer for app state. Current: **853 MB**, leaving ~170 MB headroom.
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

## Vector plan (do not add a vector DB yet)

There are **zero embeddings**. Adding Qdrant/Zilliz/Pinecone now would be paying
complexity for an unused index. When RAG embeddings are actually generated:

- Use **768-dimension `halfvec(768)`** in the main Postgres after either moving
  the graph to a second Postgres or pruning. Rough cost for 42,716 chunks: ~66 MB
  of vectors + ~110 MB HNSW, ≈ 180 MB; the main DB currently has ~170 MB
  headroom, so the graph move (~251 MB) or pruning comes first.
- Keep `rag_chunks` text out of the vector table if it ever grows; store vectors
  keyed by chunk id.
- Only move to Qdrant Cloud (free 4 GB) or Zilliz (free 5 GB) if the corpus grows
  past roughly 100k chunks or multi-tenant filtering needs outgrow SQL.
- Pin the embedding dimension in one place. The current column is
  `vector(1536)`; switching to `halfvec(768)` is a migration, not a config change.

| Option | Free room | When to use |
| --- | --- | --- |
| pgvector `halfvec(768)` in Neon | ~180 MB needed; ~170 MB free today | **Default**, after moving the graph or pruning |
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
