# n8n automation

Al-Muhandis exposes plain HTTP/JSON endpoints so n8n can automate ingestion,
graph maintenance, and answer delivery without custom code. Secrets stay in the
API server and in n8n **environment variables** — never in imported workflow
nodes.

## Environment

Set these in the n8n instance (or use n8n credentials):

| Variable | Example | Purpose |
| --- | --- | --- |
| `AL_MUHANDIS_API_URL` | `https://api.example.com` | Base URL of the API server |
| `RAG_ADMIN_TOKEN` | long random string | Must match the API server's `RAG_ADMIN_TOKEN` |

On the API server, set the same `RAG_ADMIN_TOKEN`. Admin routes return `503` if
it is not configured and `401` if the token is wrong.

## Endpoints

| Method | Path | Auth | Purpose |
| --- | --- | --- | --- |
| `GET` | `/api/automation/n8n/health` | public | Corpus + model availability |
| `POST` | `/api/automation/n8n/ask` | public | One-shot non-streaming RAG answer |
| `POST` | `/api/automation/n8n/ingest` | admin | Batch upsert documents |
| `POST` | `/api/rag/edges` | admin | Rebuild cross-source graph edges |
| `POST` | `/api/rag/feedback` | public | Record evaluation feedback |

Admin requests use the header `x-rag-admin-token: {{$env.RAG_ADMIN_TOKEN}}`.

## Workflows

### `rag-ingest-webhook.json`

Receives `{ "documents": [...] }` on a webhook, validates the shape, and forwards
it to `/api/automation/n8n/ingest`. Use it from a scraper, a translation sync
job, or an editorial CMS.

Document shape:

```json
{
  "sourceType": "note",
  "sourceId": "editorial:2026-001",
  "title": "Editorial note",
  "text": "Plain text body",
  "arabic": "optional Arabic",
  "language": "en",
  "metadata": { "ref": "Note 1" }
}
```

Allowed `sourceType` values: `quran`, `tafsir`, `hadith`, `hadeethenc`,
`islamhouse`, `entity-topic`, `entity-narrator`, `note`.

### `graph-refresh-schedule.json`

Runs daily: checks health, then rebuilds cross-source edges. Edges are
idempotent (`ON CONFLICT DO NOTHING`), so re-running is safe.

### `ask-webhook.json`

Small "ask" API for bots or internal tools. It calls
`/api/automation/n8n/ask` and returns `{ answer, citations, mode }`. Keep it
behind your own n8n authentication if you expose it publicly.

## Importing

1. Open n8n → **Workflows** → **Import from File**.
2. Import each JSON file.
3. Set the environment variables above.
4. Replace `https://api.example.com` if you use a static value instead of
   `$env.AL_MUHANDIS_API_URL`.
5. Activate only the workflows you need.

## Safety notes

- Never place `OPENAI_API_KEY`, `DATABASE_URL`, or provider keys in a workflow
  node. n8n only needs the base URL and the scoped admin token.
- Rotate `RAG_ADMIN_TOKEN` if a workflow export leaks.
- Keep ingest batches ≤ 500 documents per request.
- Treat webhook payloads as untrusted: validate `sourceType` and cap text length
  in a Code node before forwarding.
- The `/automation/n8n/ask` route is read-only but can consume model budget. Add
  rate limiting at the proxy or in n8n if it is public.
