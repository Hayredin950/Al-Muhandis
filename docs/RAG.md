# RAG system (light · long · graph)

Al-Muhandis answers questions by retrieving evidence from the official Quran,
tafsir, hadith, and curated collections, then asking a model to answer **only**
from that evidence with inline citations. Every answer ends with:

> AI-assisted answer. Not a fatwa. Verify with the cited sources.

The retrieval layer is deterministic and works without an LLM: when no model key
is configured, the API returns a citation digest instead of a generated answer.

---

## Quick start

```bash
# 1. Provision the database and RAG tables
export DATABASE_URL="postgresql://..."
pnpm --filter @workspace/db push
psql "$DATABASE_URL" -f lib/db/sql/rag_pgvector.sql

# 2. Seed official content (if not already done)
pnpm --filter @workspace/scripts run seed
pnpm --filter @workspace/scripts run seed-quran-api
pnpm --filter @workspace/scripts run seed-hadiths-cdn

# 3. Build the retrieval corpus
export AI_INTEGRATIONS_OPENAI_API_KEY="..."
export AI_INTEGRATIONS_OPENAI_BASE_URL="https://api.openai.com/v1"
pnpm --filter @workspace/scripts run rag-index

# 4. Run the app
pnpm --filter @workspace/api-server run dev
```

The indexer is incremental: unchanged documents are skipped by content hash.
Use `-- --force` to rebuild everything, or `-- --source=quran,tafsir` to rebuild
only part of the corpus.

---

## Modes

| Mode | What it does | Typical latency | Use when |
| --- | --- | --- | --- |
| `auto` | Deterministic cue router picks one of the modes below | — | Default |
| `light` | Hybrid child-chunk retrieval (vector + lexical, RRF) | Fastest | Direct lookups: "What does the Quran say about patience?" |
| `long` | Light + parent passage + adjacent chunks (small-to-big) | Balanced | Explanations, tafsir, multi-part questions |
| `graph` | Light seeds + bounded graph walk across source links | Thorough | "How is this ayah connected to that hadith?" |

The router never calls a model. It looks for graph cues ("related", "isnad",
"compare", Arabic equivalents), long-form cues ("explain in detail", "tafsir",
"why"), question length, and multiple question marks. Users can always override
the mode in the Ask Scholar UI.

---

## API

All routes are under `/api`.

| Method | Route | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/rag/modes` | public | Mode descriptions, availability flags, disclaimer |
| `POST` | `/rag/query` | public | Retrieve + answer. `stream: false` returns JSON |
| `GET` | `/rag/stats` | public | Document/chunk/edge/embedding counts |
| `POST` | `/rag/feedback` | public | Store a rating for a query log id |
| `GET` | `/rag/graph/:chunkId?depth=1` | public | Neighbourhood of a chunk |
| `GET` | `/rag/citation/:chunkId` | public | Resolve a chunk's citation label |
| `GET` | `/rag/backfill/status` | public | Column type, total chunks, stored/remaining embeddings |
| `POST` | `/rag/backfill` | maintenance | Embed a resumable batch of NULL-embedding chunks |
| `POST` | `/rag/ingest` | admin | Upsert documents (max 500/request) |
| `POST` | `/rag/edges` | admin | Rebuild cross-source edges |
| `GET` | `/rag/queries` | admin | Recent retrieval telemetry |

Admin routes require `x-rag-admin-token: $RAG_ADMIN_TOKEN` (or a bearer token).

### Embedding backfill

The production server holds the provider key, so the backfill runs there in
small batches instead of requiring the key on an operator machine:

```bash
curl -s -X POST https://al-muhandis.vercel.app/api/rag/backfill \
  -H 'Content-Type: application/json' \
  -H "x-rag-admin-token: $RAG_ADMIN_TOKEN" \
  -d '{"limit":64}'
```

The response reports `processed`, `embedded`, `remaining`, `total`, `dimension`
and `model`. Repeat until `remaining` is 0. Overlapping calls return HTTP `409`
with `busy: true` and the real backlog instead of doing double work. Coordination
uses a one-row **expiring lease** (`rag_backfill_lease.locked_until`, two
minutes) rather than a session advisory lock: a frozen serverless instance can
strand an advisory lock for hours, while an expired lease is taken over safely
because re-embedding a chunk is idempotent.
`ensureEmbeddingColumn()` runs first and will raise, rather than discard
vectors, if the physical column width and `RAG_EMBEDDING_DIM` disagree.

When the deployment has no `RAG_ADMIN_TOKEN` (the current production project is
managed outside this repository's Vercel scope), create a short-lived row in
`rag_maintenance_tokens`:

```bash
psql "$DATABASE_URL" -f lib/db/sql/rag_maintenance.sql
TOKEN="alm_$(openssl rand -hex 32)"
psql "$DATABASE_URL" -c \
  "INSERT INTO rag_maintenance_tokens (token_hash, label, expires_at)
   VALUES (encode(sha256('$TOKEN'::bytea),'hex'), 'backfill', now() + interval '1 day');"
# send $TOKEN as x-rag-admin-token, then revoke:
psql "$DATABASE_URL" -c \
  "UPDATE rag_maintenance_tokens SET revoked_at = now() WHERE revoked_at IS NULL;"
```

The database token only unlocks `/rag/backfill`; ingest, edge rebuilds and
telemetry still require `RAG_ADMIN_TOKEN`. The plaintext is never stored in the
database.

With an embedding key on the operator machine, the same work is available as
`pnpm --filter @workspace/scripts run rag-embed -- --once`.

### Streaming response (SSE)

`POST /api/rag/query` with `stream: true` emits:

```
event: meta
data: {"mode":"long","reason":"...","latencyMs":84,"citations":[...],"queryLogId":123}

event: delta
data: {"content":"The Quran describes patience..."}

event: citations
data: {"citations":[...]}

event: done
data: {"done":true,"mode":"long","latencyMs":84,"degraded":false}
```

The UI stores citations on the assistant message and renders them as linked
chips (surah:ayah, collection #number, HadeethEnc id, topic, narrator).

### Non-streaming example

```bash
curl -s http://localhost:3000/api/rag/query \
  -H 'Content-Type: application/json' \
  -d '{"query":"What does the Quran say about patience?","mode":"light","stream":false}'
```

---

## Data model

| Table | Purpose |
| --- | --- |
| `rag_documents` | One row per logical source record (ayah, tafsir entry, hadith, entity). Unique on `(source_type, source_id)`. Stores a content hash for incremental indexing. |
| `rag_chunks` | Parent and child passages. `embedding halfvec(768)` for child chunks (Matryoshka truncation, `RAG_EMBEDDING_DIM`). `search_text` holds normalised Arabic + English for lexical search. |
| `rag_edges` | Directed/undirected chunk links with relation and weight. |
| `rag_query_log` | Minimal telemetry: query, mode, reason, latency, result count, degraded flag. No answer text. |
| `rag_feedback` | Ratings and optional comments for evaluation. |

Chunking rules:

- Ayahs and short/entity documents become a single child chunk.
- Long documents (tafsir) get parent passages (~3,200 chars) and overlapping
  child passages (~900 chars, 120-char overlap).
- Arabic display text and English translation are stored together but never
  mutated; only `search_text` is normalised.

---

## Graph edges

Built deterministically from existing data (`buildCrossSourceEdges`):

| Relation | Meaning |
| --- | --- |
| `part_of` | Child chunk belongs to a parent passage |
| `adjacent` | Neighbouring chunks inside the same document |
| `tafsir_of` | Tafsir chunk explains an ayah chunk |
| `ayah_hadith` | Existing ayah ↔ hadith link table |
| `adjacent_ayah` | Previous/next ayah |
| `hadith_topic` | Hadith ↔ topic entity |
| `hadith_narrator` | Hadith ↔ narrator entity |
| `hadeethenc_topic` | HadeethEnc entry ↔ topic entity |

Graph mode uses a bounded recursive CTE (depth ≤ 3) and scores by depth and path
weight. It degrades to hybrid results if the walk fails or no edges exist.

---

## Arabic and lexical search

- Diacritics, tatweel, alef variants, ya/alef maqsura, ta marbuta, and hamza
  forms are normalised for matching only.
- Postgres `to_tsvector('simple', search_text)` is used instead of a
  language-specific configuration so mixed Arabic/English text works.
- A trigram index and `ILIKE` fallback cover short or noisy queries on the
  content tables; `rag_chunks` itself uses the tsvector index only (the unused
  trigram index was removed to reclaim ~42 MB).
- Original Arabic is always returned untouched for display.

---

## Configuration

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | — | Postgres connection (pgvector enabled) |
| `AI_INTEGRATIONS_OPENAI_API_KEY` / `OPENAI_API_KEY` | no | — | Embeddings + answer generation |
| `AI_INTEGRATIONS_OPENAI_BASE_URL` / `OPENAI_BASE_URL` | no | `https://api.openai.com/v1` | OpenAI-compatible endpoint |
| `RAG_EMBEDDING_MODEL` | no | `text-embedding-3-small` | Embedding model |
| `RAG_EMBEDDING_DIM` | no | `768` | Matryoshka output width; must match `rag_chunks.embedding halfvec(N)` |
| `RAG_CHAT_MODEL` | no | mode-dependent | Override the answer model |
| `RAG_ADMIN_TOKEN` | for writes | — | Enables ingest/edge/telemetry routes |
| `RAG_INDEX_LIMIT` | no | `0` (all) | Limit documents per source during indexing |
| `RAG_HADEETHENC_MAX` | no | `250` | Max HadeethEnc entries to fetch |

Without embedding credentials the indexer still populates lexical search, and
queries fall back to lexical retrieval (`degraded: true`). Without a chat model
the API returns a digest of the retrieved citations.

---

## Performance

- **Incremental indexing**: content hash per document; unchanged docs cost one
  `SELECT`.
- **Batched embeddings**: 64 inputs per request with retry/backoff.
- **Embedding cache**: in-process LRU (500 entries) keyed by model + hash.
- **Retrieval cache**: 10 minutes / 200 entries, keyed by mode + limit + depth +
  normalised query.
- **HNSW** (`m=16`, `ef_construction=64`) for cosine search; tune `hnsw.ef_search`
  for recall/latency.
- **Parallel stages**: vector and lexical searches run concurrently.
- **Bounded context**: per-mode character budgets (light 9k, long 22k, graph 18k).
- **Frontend**: lazy routes, vendor chunk splitting, no production sourcemaps.

Recommended database settings for small/medium deployments:

```sql
-- Per session, raise recall a little if needed.
SET hnsw.ef_search = 80;
-- Keep telemetry bounded.
DELETE FROM rag_query_log WHERE created_at < now() - interval '90 days';
```

---

## Evaluation

Use `rag_query_log` + `rag_feedback` to build a small evaluation set:

1. Collect 100–200 real questions.
2. Label the expected references (surah:ayah, collection #number, HadeethEnc id).
3. Measure recall@k, citation precision, and answer faithfulness.
4. Compare light vs long vs graph and embedding models.
5. Keep regressions in CI as a scripted query set once the corpus is stable.

Feedback is intentionally minimal and never stores answers. Review it before
changing prompts, chunk sizes, or fusion weights.

---

## Limitations

- Requires Postgres with the `vector` extension; the HNSW/GIN indexes must be
  applied with `lib/db/sql/rag_pgvector.sql`.
- Graph quality depends on cross-source metadata. Entities are deterministic, not
  LLM-extracted, so very long-tail topics may be sparse.
- The English tafsir rendering is labelled AI-assisted; the Arabic edition is the
  official source of record.
- Full canonical hadith numbering comes from the Fawaz mirror; this is disclosed
  in the UI and docs.
- No fatwas. Personal legal questions are redirected to qualified scholars.
