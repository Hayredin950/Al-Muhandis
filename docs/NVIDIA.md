# NVIDIA NIM + Gemini — verified model research and fallback plan

This document separates **what official NVIDIA pages say** from **what has been
tested in this repository**. It exists so the AI integration can be built on
facts, not on remembered model names.

Last verified against the live catalog: **2026-12-05**.
**Live NVIDIA chat is Verified** on the production deployment (1 key, fallback
order NVIDIA → Gemini → OpenAI). Live embedding, rerank, and a forced Gemini
fallback drill are still unexercised; everything marked “blocked” has no live
result yet.

> Rule: a model name below is safe to use only with the endpoint shown. If the
> catalog changes, re-open the linked page before shipping.

---

## 1. Verified NVIDIA NIM models

### 1.1 Embedding — Nemotron 3.5 Embed 1B

| Field | Value |
| --- | --- |
| Model ID | `nvidia/nemotron-3.5-embed-1b` |
| Endpoint | `POST https://integrate.api.nvidia.com/v1/embeddings` |
| Output | 2048-dimensional L2-normalised vector per input |
| Max context | 32,768 tokens (source model); hosted API truncates or rejects per `truncate` |
| Languages evaluated (text retrieval) | 34, including **Arabic**, Urdu, Persian, English, Hindi, Bengali, Turkish, Malay, Indonesian |
| Licence | Hosted trial: NVIDIA API Trial ToS; source model: OpenMDW-1.1 |
| Commercial use | “Ready for commercial or non-commercial use” |
| Page | <https://build.nvidia.com/nvidia/nemotron-3_5-embed-1b> |

Why it matters for Al-Muhandis: it is explicitly evaluated on Arabic and Urdu
retrieval, and it accepts text, document images, or both. An 8B variant exists
(`nvidia/nemotron-3.5-embed-8b`) for higher quality at higher cost.

### 1.2 Reranking — Nemotron 3.5 Rerank 1B

| Field | Value |
| --- | --- |
| Model ID | `nvidia/nemotron-3.5-rerank-1b` |
| Endpoint | `POST https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking` |
| Input | one text query + 1–512 candidate passages (text and/or image) |
| Output | `rankings[]` with `index` and raw relevance `logit` (not a probability) |
| Hosted pair limit | 10,240 tokens per query–passage pair |
| Languages evaluated (text retrieval) | 34, including **Arabic**, Urdu, Persian |
| Licence | Hosted trial: NVIDIA API Trial ToS; source model: OpenMDW-1.1 |
| Page | <https://build.nvidia.com/nvidia/nemotron-3_5-rerank-1b> |

Why it matters: it slots directly after dense retrieval and before the answer
model. The blueprint benchmark on its page reranks the top 50 candidates from
the 1B embedder. An 8B variant exists (`nvidia/nemotron-3.5-rerank-8b`).

### 1.3 Chat / reasoning — Nemotron 3.5 Lightning 30B A3B

| Field | Value |
| --- | --- |
| Model ID | `nvidia/nemotron-3.5-lightning-30b-a3b` |
| Endpoint | `POST https://integrate.api.nvidia.com/v1/chat/completions` |
| Architecture | 30B total / 3B active MoE (Mamba-2 + MoE + attention) |
| Context | up to 1M tokens |
| Supported languages (official) | English + coding, Spanish, French, German, Italian, Japanese |
| Licence | Hosted trial: NVIDIA API Trial ToS; model: OpenMDW-1.1 |
| Notes | OpenAI-compatible request; `stream: true` returns SSE; `chat_template_kwargs.enable_thinking` controls reasoning |
| Page | <https://build.nvidia.com/nvidia/nemotron-3.5-lightning-30b-a3b> |

**Honest limit:** the official supported-language list does **not** include
Arabic. The training corpus does mention Arabic among crawled languages, but
that is not a support claim. Use this model for English answers over Arabic
sources; do not claim Arabic chat quality without an evaluation.

### 1.4 Chat — Nemotron 3.5 Bolt E4B

| Field | Value |
| --- | --- |
| Model ID | `nvidia/nemotron-3.5-bolt-e4b` |
| Endpoint | `POST https://integrate.api.nvidia.com/v1/chat/completions` |
| Architecture | Gemma-4-E4B post-trained by NVIDIA; 8B total / 4B effective |
| Context | 65,536 tokens on the hosted endpoint |
| Supported languages (official) | English + coding, Spanish, French, German, Italian, Japanese |
| Licence | Hosted trial: NVIDIA API Trial ToS; model: OpenMDW-1.1; base: Apache-2.0 |
| Capabilities | function calling, structured output, reasoning |
| Page | <https://build.nvidia.com/nvidia/nemotron-3.5-bolt-e4b> |

Use it as the cheap second chat attempt, not the primary Arabic model.

### 1.5 Deep reasoning — Nemotron 3 Ultra 550B A55B

Listed in the catalog as an open hybrid Mamba-Transformer MoE with 1M context,
excelling at agentic reasoning, coding, planning, and tool calling. It is the
model the Deep Researcher blueprint uses for clarification and deep research.
Page: <https://build.nvidia.com/nvidia/nemotron-3-ultra-550b-a55b>

Treat it as the expensive last NVIDIA chat attempt. Confirm the exact model ID
and endpoint on its API reference page before enabling it.

### 1.6 Safety models (catalog listing only)

The catalog currently lists:

- **Nemotron 3.5 Content Safety** — multilingual, multimodal unsafe/toxic
  content detection.
- **NemoGuard Jailbreak Detect** — jailbreak classification.
- **Llama 3.1 Nemotron Safety Guard 8B v3** and **Llama 3.1 NemoGuard 8B Topic
  Control** — older guard models used by the RAG blueprint.

The exact model IDs must be read from each model page before use; only the
catalog listing was verified here.

---

## 2. Verified blueprints and skills

### 2.1 RAG Blueprint

<https://build.nvidia.com/nvidia/build-a-rag-pipeline>

Official description: a modular reference architecture for ingestion,
retrieval, reasoning, and generation over multimodal data, built on NeMo
Retriever and Nemotron. It advertises:

- hybrid dense + sparse retrieval, multi-collection search, reranking;
- OpenAI-compatible APIs, native Python libraries, and **MCP server support**;
- query decomposition and dynamic metadata filtering;
- optional programmable guardrails, OpenTelemetry, and RAGAS evaluation;
- Docker / Kubernetes / OpenShift deployment, with Elasticsearch default and
  Milvus optional.

Minimum hardware for a full local deployment is 3× H100 (Docker) or 8× H100
(Kubernetes); it can instead call NVIDIA-hosted NIM endpoints. **Al-Muhandis
should borrow the architecture, not deploy the whole blueprint** — the project
already has its own `lib/rag` hybrid retrieval and pgvector schema.

### 2.2 Deep Researcher Agent

<https://build.nvidia.com/nvidia/deep-researcher-agent>

Official description: a deployable research system on LangChain Deep Agents and
the NeMo Agent Toolkit, with an intent classifier, shallow research, deep
research with planning and concurrent workers, writer synthesis, MCP support,
sandboxed skills, and evaluation harnesses. It is **Apache-2.0**.

Its default self-hosted profile uses **Nemotron 3.5 Lightning 30B A3B** for
intent classification and shallow research and **Nemotron 3 Ultra 550B A55B**
for clarification/deep research, with the RAG Blueprint as optional retrieval.
This is the best reference for the “Ask Scholar” deep mode.

### 2.3 Agent skills

<https://github.com/NVIDIA/skills> — official NVIDIA-verified Agent Skills and
plugins, Apache-2.0 / CC-BY-4.0. It includes a RAG/AI-Blueprints category and a
skill finder. Install into a coding agent with:

```bash
npx skills add nvidia/skills --list
npx skills add nvidia/skills --skill <skill-name> --yes
```

This is a developer-tooling aid, not a runtime dependency of Al-Muhandis.
`https://build.nvidia.com/agentic-tools/skills` is a JavaScript-rendered page
that blocks automated fetches (000/timeout in the audit); the GitHub repo is the
verifiable catalogue.

---

## 3. Implemented provider registry

Status: **implemented and unit-tested** in
`lib/integrations-openai-ai-server/src/providers.ts` (T-021). Live calls remain
Blocked on a missing key; see §6.

All provider calls stay **server-side** in `artifacts/api-server`. The browser
never receives a key.

```ts
type Role = "chat" | "embed" | "rerank" | "safety";

interface ProviderTarget {
  id: string;             // "nvidia-lightning", "gemini-flash", ...
  provider: "nvidia" | "gemini";
  role: Role;
  baseUrl: string;
  model: string;
  keyEnvs: string[];      // ordered; each env holds one key
  timeoutMs: number;
  maxAttempts: number;
}
```

### 3.1 Environment variables

```text
# NVIDIA (server only)
NVIDIA_API_KEY=
NVIDIA_API_KEY_2=
NVIDIA_CHAT_MODELS=nvidia/nemotron-3.5-lightning-30b-a3b,nvidia/nemotron-3.5-bolt-e4b
NVIDIA_EMBED_MODEL=nvidia/nemotron-3.5-embed-1b
NVIDIA_RERANK_MODEL=nvidia/nemotron-3.5-rerank-1b

# Gemini (server only)
GEMINI_API_KEY=
GEMINI_API_KEY_2=
GEMINI_MODEL=
GEMINI_BASE_URL=https://generativelanguage.googleapis.com/v1beta/openai/

# Behaviour
AI_PROVIDER_ORDER=nvidia,gemini
AI_MAX_ATTEMPTS=6
AI_REQUEST_TIMEOUT_MS=30000
```

`NVIDIA_CHAT_MODELS` is an ordered list so a model can be disabled without a
code change. Do not hard-code a key, and do not expose these names through
`VITE_*`.

### 3.2 Retry and fallback rules

1. **Per key:** on `429`, `500`, `502`, `503`, `504`, timeout, or connection
   error, retry the same model once with jittered exponential backoff
   (`500ms × 2^attempt + random(0–250ms)`).
2. **Rotate key:** if the same key fails twice, try the next key for the same
   provider/model. On `401`/`403`, rotate immediately (the key is invalid), but
   only once per key.
3. **Next model:** after all keys for a model fail, move to the next model in
   the provider's ordered list.
4. **Next provider:** after the provider's models are exhausted, move to the
   next provider in `AI_PROVIDER_ORDER`.
5. **Do not retry** `400`, `404`, `422` (request bug), or a content-policy
   refusal. Return a labelled error instead of looping.
6. **Circuit breaker:** after 5 consecutive failures for a provider, skip it
   for 60 seconds and report `degraded` in `/api/status`.
7. **Never** log or return a key. Log `{provider, model, keyIndex, status,
   latencyMs}` only.

A response should carry the final `provider` and `model` so the UI can show
which engine produced the answer, alongside the mandatory disclaimer:
“AI-assisted answer. Not a fatwa. Verify with the cited sources.”

### 3.3 Role ordering for Al-Muhandis

| Role | First | Second | Third | Last |
| --- | --- | --- | --- | --- |
| Chat | NVIDIA Lightning 30B | NVIDIA Bolt E4B | NVIDIA Ultra 550B | Gemini |
| Embed | NVIDIA Embed 1B (2048-d) | Gemini embedding, only if dim is configured | — | — |
| Rerank | NVIDIA Rerank 1B | skip rerank (log `rerank=off`) | — | — |
| Safety | NVIDIA content safety | NVIDIA jailbreak detect | rule-based filter | — |

**Embedding warning:** vectors from different embedding models are not
comparable. Store `embedding_model` and `embedding_dim` with every chunk and
never mix 2048-d NVIDIA vectors with a Gemini vector in the same column/index.
A provider switch requires a re-embed, not a silent fallback.

### 3.4 `/api/status` fields

Add a non-secret summary:

```json
{
  "ai": {
    "configured": true,
    "chat": { "provider": "nvidia", "model": "nvidia/nemotron-3.5-lightning-30b-a3b" },
    "embedding": { "provider": "nvidia", "model": "nvidia/nemotron-3.5-embed-1b", "dim": 2048 },
    "rerank": { "provider": "nvidia", "model": "nvidia/nemotron-3.5-rerank-1b" },
    "providers": { "nvidia": { "keys": 2, "state": "ok" }, "gemini": { "keys": 1, "state": "unconfigured" } }
  }
}
```

`keys` is a count, never a value.

### 3.5 What was implemented (T-021)

File: `lib/integrations-openai-ai-server/src/providers.ts`

- `chatTargets()` builds the ordered list from `AI_PROVIDER_ORDER`
  (`nvidia,gemini,openai`) and the per-provider model lists. Missing-key
  providers are skipped; the order is data-driven, not hard-coded.
- `keyEnvNames()` expands a base name into `BASE`, `BASE_2` … `BASE_9`, plus an
  optional `BASE_KEYS` comma-separated pool. Order is stable.
- `chatWithFallback()` / `streamChatWithFallback()` walk **key → model →
  provider**. Each result reports the winning `provider`, `model`, `attempts`,
  `keyIndex`, and a non-secret `fallbackPath`.
- Retry: same key once on `408/409/429/500/502/503/504`, timeout, or connection
  error, with `500ms × 2^attempt + jitter`. `401/403` rotate the key
  immediately. `400/404/422` are not retried.
- Circuit breaker: `AI_CIRCUIT_THRESHOLD` (default 5) consecutive provider
  failures opens the provider for `AI_CIRCUIT_COOLDOWN_MS` (default 60 s);
  `/api/status` then reports `degraded`.
- `embedTextsWithFallback()` keeps one model role. Cross-model embedding
  fallback is intentionally disabled (dimension mismatch).
- `rerankPassages()` uses the NVIDIA rerank endpoint; absence of a key skips
  rerank instead of failing the answer.
- `getAIStatus()` returns counts and model IDs only. It never serialises a key.

Wiring:

- `artifacts/api-server/src/routes/ai.ts` uses `chatConfigured()` /
  `chatWithFallback()` / `streamChatWithFallback()` and returns the provider,
  model, and disclaimer with each answer.
- `artifacts/api-server/src/routes/health.ts` adds `aiProviders` to
  `/api/status`.
- `lib/rag/src/answer.ts` and `lib/rag/src/embeddings.ts` use the same registry.
- `scripts/src/test-provider-fallback.ts` simulates the network with a fake
  `fetch`; **8 checks pass**:
  key rotation on `401`, same-key retry on `429`, model fallback on `500`,
  NVIDIA → Gemini provider fallback, streaming fallback before the first token,
  circuit-breaker open, no-key `AIUnavailableError`, and status key counts
  without values.

Run it with:

```bash
pnpm --filter @workspace/scripts test:providers
```

`NVIDIA_BASE_URL` and `NVIDIA_RERANK_BASE_URL` exist only so the test can point
at a local stub; production leaves them unset.

---

## 4. Test commands (run once a key exists)

Do not paste the key into the repository or chat. Export it in the shell or add
it in Vercel, then run:

```bash
# 1. Embedding
curl -sS https://integrate.api.nvidia.com/v1/embeddings \
  -H "Authorization: Bearer $NVIDIA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"nvidia/nemotron-3.5-embed-1b","input":["الرحمن الرحيم"],"encoding_format":"float"}' \
  | python3 -c 'import json,sys; d=json.load(sys.stdin); print(len(d["data"][0]["embedding"]))'

# 2. Chat
curl -sS https://integrate.api.nvidia.com/v1/chat/completions \
  -H "Authorization: Bearer $NVIDIA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"model":"nvidia/nemotron-3.5-lightning-30b-a3b","messages":[{"role":"user","content":"Reply with one word: ready"}],"max_tokens":16,"stream":false}'

# 3. Rerank
curl -sS https://ai.api.nvidia.com/v1/retrieval/nvidia/nemotron-3.5-rerank-1b/reranking \
  -H "Authorization: Bearer $NVIDIA_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"query":{"text":"mercy"},"passages":[{"text":"The Most Merciful"},{"text":"A list of dates"}]}'
```

Record the status code, latency, and a one-line excerpt in this file after each
run.

### Live results (production, 2026-12-05)

| Check | Result |
| --- | --- |
| `/api/status` provider counts | `nvidia.keys: 1`, `gemini.keys: 1`, `configured: true` |
| Chat target | `nvidia / nvidia/nemotron-3.5-lightning-30b-a3b` |
| `POST /api/ai/chat` ("Reply with exactly one word: ready") | `200`, SSE `{"content":"ready"}`, then `done` with provider `nvidia`, model `nvidia/nemotron-3.5-lightning-30b-a3b`, and the disclaimer; **3.275 s** |
| Embedding / rerank | **Not run** (no local key; not yet exercised in production) |
| Gemini fallback | **Not run** — Gemini is configured and second in order, but no forced-failure drill has been performed |

Commits: `4ab8491` (deployment) / `4edc48a` (docs). Do not treat the Gemini row
as Verified until a real drill runs.

---

## 5. Key placement (no values in chat)

### Vercel (runtime API)

1. Vercel → project **al-muhandis** → Settings → Environment Variables.
2. Add each name from §3.1 for **Production** (and Preview if desired).
3. Mark them **Sensitive**; do not prefix with `VITE_`.
4. Save, then **Redeploy** (or push a commit). Vercel only injects new env vars
   on a new deployment.
5. Verify with `curl -s https://al-muhandis.vercel.app/api/status` — it should
   show `configured: true` and key **counts**, never values.

### NVIDIA

1. Sign in at <https://build.nvidia.com>.
2. Open a model page → **Get API Key** (or Account → API Keys).
3. Create a key, copy it once, paste it directly into the Vercel field.
4. Do not commit it, do not paste it into an issue, and do not send it to any
   third-party service.

### Gemini

1. Open <https://aistudio.google.com/app/apikey>.
2. Create a key in the intended Google Cloud project.
3. Add it as `GEMINI_API_KEY` in Vercel (same rules as above).

---

## 6. Verified vs still unverified

**Implementation is done and proven by simulation; NVIDIA chat is now Verified
live.** Verified:

- The registry, key pools, retry/backoff, key rotation, model fallback,
  provider fallback, streaming fallback, circuit breaker, and non-secret status
  all pass 8 mocked checks (§3.5).
- Live deployment `4ab8491`: `/api/status` reports `nvidia.keys: 1`,
  `gemini.keys: 1`, `configured: true`, and chat target
  `nvidia/nemotron-3.5-lightning-30b-a3b`.
- Live `POST /api/ai/chat` returned `{"content":"ready"}` with provider
  `nvidia`, the model above, and the disclaimer in **3.275 s**.

Not verified, and therefore not claimed:

- **Gemini fallback** has not been forced. Gemini is configured and second in
  the order; run a drill (e.g. temporarily set `AI_PROVIDER_ORDER=gemini` or
  force the target in a test) before marking it Verified.
- **Embeddings and rerank** have not been called live. `rag-index` therefore
  ran with `--no-embeddings` (lexical only).
- The exact free quota, rate limits, and current trial credit balance are **not**
  verified here. Read the NVIDIA API Trial Terms and your account dashboard;
  do not advertise “unlimited free”.
- Arabic chat quality for Lightning/Bolt is **not** claimed; their official
  language lists exclude Arabic.
- Exact safety-model IDs and endpoints need a page-level check before use.
- Gemini model IDs are intentionally not pinned in this document; set
  `GEMINI_MODEL` from the models available to your key.

Before marking a row Verified, run the matching command in §4 and record the
status/latency here.
