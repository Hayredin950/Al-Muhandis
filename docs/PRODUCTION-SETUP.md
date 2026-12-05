# Production setup — the exact steps that turn Demo into Verified

This is the short, honest runbook for the live deployment. It assumes the
Vercel project is `hayrebuilds-projects/al-muhandis` and production is
`https://al-muhandis.vercel.app/`.

> **Never paste a secret into chat, an issue, a commit, or a screenshot.**
> Add keys directly in the Vercel dashboard. If a key has already been pasted
> into a chat, treat it as exposed and rotate it.

---

## 1. What the live status says today

`GET /api/status` is the single source of truth. On a healthy full deployment it
should look like:

```json
{
  "mode": "database",
  "database": true,
  "databaseConfigured": true,
  "databaseHealth": { "reachable": true, "schemaReady": true },
  "content": { "surahs": 114, "ayahs": 6236, "hadiths": 36432 },
  "aiProviders": {
    "configured": true,
    "providers": {
      "nvidia": { "keys": 1, "state": "ok" },
      "gemini": { "keys": 1, "state": "ok" }
    }
  }
}
```

If `schemaReady` is `false`, the API correctly serves the attributed demo
subset and the UI shows “Content database not initialized.” If
`aiProviders.*.keys` is `0`, AI answers are correctly `503 ai_unavailable`.

---

## 2. Vercel environment variables (Production)

| Name | Needed for | Notes |
| --- | --- | --- |
| `DATABASE_URL` | Full corpus, bookmarks, RAG | Postgres + pgvector. Use Neon or Supabase. |
| `NVIDIA_API_KEY` | Primary chat/embed/rerank | Optional numbered keys: `NVIDIA_API_KEY_2` … `_9` |
| `GEMINI_API_KEY` | Secondary chat fallback | Optional numbered keys: `GEMINI_API_KEY_2` … `_9` |
| `OPENAI_API_KEY` | Optional fallback | Not required |
| `CLERK_SECRET_KEY` | Auth (server) | Already set |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` **or** `VITE_CLERK_PUBLISHABLE_KEY` | Auth (client) | The app accepts both names |
| `CLERK_PUBLISHABLE_KEY` | Auth (server, optional) | Falls back to `NEXT_PUBLIC_…` |
| `ADMIN_USER_IDS` | Admin/editorial pages | Comma-separated Clerk user ids. Without it, only a user whose session claims contain `role: admin` (or `owner`/`org:admin`/`superadmin`) can edit collections. |

### Admin access

The full collections list and every mutation are rejected with `403` unless the
signed-in user is an administrator. To make yourself one:

1. Sign in once, open the Clerk dashboard → **Users**, and copy your user id
   (`user_…`).
2. Add `ADMIN_USER_IDS=user_…` to Vercel **Production** and redeploy.
3. Alternatively, set `publicMetadata.role = "admin"` on the user in Clerk.

Until one of those is set, `/admin/collections` correctly shows the blocked
page. This is deliberate: the old page was public to guests.

Rules:

- Add every variable to **Production** (Preview only if you want preview auth).
- Do **not** prefix server secrets with `VITE_` or `NEXT_PUBLIC_`; those are
  embedded in the browser bundle.
- After adding or changing a variable, **redeploy**. Vercel injects env vars only
  at deployment time.
- Verify with `curl -s https://al-muhandis.vercel.app/api/status`; it reports
  counts, never values.

---

## 3. Migrate and seed the database

Run these **locally**, with `DATABASE_URL` exported in your shell. Do not commit
it and do not paste it into chat.

```bash
cd Al-Muhandis
pnpm install

# 1. Create the Drizzle schema
pnpm --filter @workspace/db push

# 2. Add pgvector + the RAG tables/extensions
psql "$DATABASE_URL" -f lib/db/sql/rag_pgvector.sql

# 3. Seed the core curated data (surahs, sample ayahs, hadith, narrators)
pnpm --filter @workspace/scripts seed

# 4. Import the full Quran (6,236 ayahs) from QuranEnc
pnpm --filter @workspace/scripts seed-quran-api

# 5. Import the full hadith mirror (36,432 hadiths across 7 collections)
pnpm --filter @workspace/scripts seed-hadiths-cdn
#    or only some collections:
# pnpm --filter @workspace/scripts seed-hadiths-cdn bukhari muslim

# 6. Build the retrieval index (needs NVIDIA_API_KEY or OPENAI_API_KEY)
pnpm --filter @workspace/scripts rag-index
```

After the seed the database holds:

| Table | Rows |
| --- | --- |
| `surahs` | 114 |
| `ayahs` | 6,236 |
| `hadiths` | 36,432 |
| `hadiths` by collection | bukhari 7,589 · muslim 7,563 · nasai 5,765 · abu-dawud 5,274 · ibn-majah 4,343 · tirmidhi 3,998 · malik 1,858 · nawawi-40 42 |

`/api/status` now includes a `content` block with these live counts, so the
deployment can be checked without shelling into the database.

Then reload `/api/status`:

- `databaseHealth.schemaReady` → `true`
- `mode` → `"database"`
- the “Content database not initialized.” banner disappears

If step 6 has no embedding key, run it with `--no-embeddings` to build the
lexical index first; add vectors after the key is in place.

---

## 4. Verify AI keys without exposing them

After adding `NVIDIA_API_KEY` and `GEMINI_API_KEY` in Vercel and redeploying:

```bash
curl -s https://al-muhandis.vercel.app/api/status | jq '.aiProviders'
```

Expected: `nvidia.keys >= 1`, `gemini.keys >= 1`, `configured: true`. Then:

```bash
curl -s -X POST https://al-muhandis.vercel.app/api/ai/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Reply with one word: ready"}' | head -20
```

The response must carry a `provider`, a `model`, and the disclaimer. Record the
status and latency in `docs/NVIDIA.md` §4, then move the AI rows in
`docs/STATUS.md` to Verified.

---

## 5. Rotate exposed keys

If a key was pasted into a chat or a screenshot:

1. Revoke it in the provider console (NVIDIA build portal / Google AI Studio).
2. Create a new key.
3. Add the new value in Vercel → Settings → Environment Variables.
4. Redeploy.
5. Confirm the new count in `/api/status` (the count does not prove the key is
   valid; the live chat call does).

The repository never stores key values. `grep -R "nvapi-"` and
`grep -R "AIza"` must stay empty.
