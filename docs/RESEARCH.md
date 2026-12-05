# Research: Islamic knowledge apps, retrieval systems, and automation

This document records the research that shaped Al-Muhandis: what existing
projects do well, where they fall short, what we deliberately reused, and what
we avoided. It is a living document — update it when a major dependency or
design choice changes.

Research was gathered from project READMEs, public documentation, and the
official QuranEnc / HadeethEnc / IslamHouse APIs. Repository metrics (stars,
licenses) change constantly; treat them as directional, not as endorsements.

---

## 1. Landscape

### 1.1 Quran readers and study apps

| Project | Stack / approach | What it does well | Gaps we can fill |
| --- | --- | --- | --- |
| **Quran.com frontend** (`quran/quran.com-frontend-next`) | Next.js, MIT, large component library, verse-by-verse reading, translations, tafsir, audio | Mature reading UX, keyboard navigation, translation switching, polished typography | Not a retrieval system; cross-source Q&A is out of scope; heavy client bundle |
| **QuranyApp** (`MahmoudMabrok/QuranyApp`) | Android, offline-first, small APK | Works offline, reading + listening + quizzes, very small footprint | Mobile-only, no hybrid retrieval or citations, no graph links |
| **Mihrab** (`MihrabHQ/Mihrab`) | Kotlin Multiplatform + Compose, privacy-first, multi-platform | Local-first data, calm UI, prayer times + Quran + duas in one app | Not a scholarly RAG system; no cross-source evidence graph |
| **NoorUlHuda** (`mirfatif/NoorUlHuda`) | Android, simple reader | Focused, free, low-friction reading | No tafsir/hadith linking, no retrieval |
| **Mushaf / Hifz style apps** | Page-image or word-by-word memorisation | Excellent memorisation loops and spaced repetition | Usually no grounded Q&A, no source grading |

**Takeaways**

- Reading UX is a solved problem; we should not reinvent it. Al-Muhandis keeps a
  calm reader and focuses effort on retrieval quality, citations, and study tools.
- Offline-first matters for trust and speed, but a server-side RAG index is the
  right trade-off for a web app with large tafsir/hadith corpora.
- Privacy expectations are high. We keep query telemetry minimal and never store
  the model's answer.

### 1.2 Islamic retrieval and knowledge projects

| Project | Approach | What to borrow | What to avoid |
| --- | --- | --- | --- |
| **Islamic Knowledge Skill** (`shadysalman/islamic-knowledge-skill`) | RAG over ~20k curated records with citations | Citation-first answers, curated corpora, explicit source metadata | A single flat index cannot answer relationship questions well |
| **Hadith-AI** (`ahmedeltaher/Hadith-AI`) | Arabic-first RAG with LlamaIndex + Qdrant | Arabic normalisation, vector store separation, evaluation mindset | Single-source scope; no tafsir/Quran graph |
| **Maktabah Knowledge Base** (`warifmust/maktabah-knowledge-base`) | Precomputed embeddings for pgvector/Qdrant | Precompute embeddings offline; keep the app fast at query time | Keeping only vectors loses exact Arabic text and edition metadata |
| **LightRAG** (`HKUDS/LightRAG`) | Dual-level retrieval: local entities + global themes, graph + vector | Two-level graph retrieval, cheap incremental indexing | Full GraphRAG-style community summaries are expensive to maintain |
| **Microsoft GraphRAG** (`microsoft/graphrag`) | Entity/relationship extraction, community summaries, global search | Graph neighbourhood expansion, provenance per node | Maintenance mode; LLM-heavy indexing is not viable for every corpus refresh |
| **n8n** (`n8n-io/n8n`) | Fair-code workflow automation, 1,500+ integrations, AI nodes | Webhook ingestion, scheduled syncs, human-in-the-loop review queues | Don't put secret keys in workflow nodes; use server-side env + admin tokens |

**Takeaways**

- The winning architecture is **hybrid retrieval + parent-child expansion +
  a light graph**, not a heavy GraphRAG pipeline. It gives most of the quality
  at a fraction of the indexing cost.
- Arabic retrieval needs its own normalisation. Diacritics, alef variants,
  ta marbuta, and tatweel must be normalised for lexical search while the
  original text stays untouched for display.
- Citations are a product feature, not a debugging aid. Every answer should show
  exact references with links and grades.

### 1.3 Data sources

| Source | Role in Al-Muhandis | Notes |
| --- | --- | --- |
| **QuranEnc** | Arabic Quran, English translation, Arabic tafsir | Official publisher editions; translation key `english_saheeh` (Noor International Center, v1.1.2) |
| **HadeethEnc** | Curated hadith + explanations + grades | Official, categorised, multilingual; good for study-oriented answers |
| **IslamHouse** | Further reading / books | Linked from the Sources page; not dumped into the index |
| **Fawaz Ahmed Hadith API** | Canonical full numbering for Bukhari/Muslim etc. | Disclosed mirror; no official API exposes complete numbering |
| **AlQuran Cloud / quran.com tafsir ids** | Removed | Replaced by QuranEnc official editions |

---

## 2. Gap analysis

The market is crowded with readers and thin with **verifiable, cross-source
study assistants**. The specific gaps Al-Muhandis targets:

1. **Cross-source evidence, not just verse lookup.** Most apps return one verse
   or one hadith. Real questions need Quran + tafsir + hadith + narrator/topic
   context stitched together.
2. **Verifiable citations.** Answers must point to exact references, with grades
   and edition/version metadata, and a visible AI disclaimer.
3. **Arabic-first retrieval quality.** Transliteration and English-only search
   miss Arabic queries. We normalise Arabic for matching but preserve display
   text.
4. **Relationship questions.** "How is this ayah connected to that hadith?"
   requires a graph, not a flat vector index.
5. **Cost-aware modes.** Not every question needs a long-context model. A cheap
   router and three retrieval modes keep latency and spend down.
6. **Automation without lock-in.** Editorial sync, ingestion, and evaluation can
   run in n8n while the API remains a plain HTTP service.
7. **Honest boundaries.** No fatwa generation, no exclusivity or endorsement
   claims, no fake partnership branding.

---

## 3. What we reused, borrowed, and avoided

### Reused directly

- **QuranEnc** official Arabic text, translation, and tafsir editions.
- **HadeethEnc** curated hadith content and category structure.
- **IslamHouse** book metadata for further reading.
- **Fawaz Ahmed Hadith API** for complete classical numbering (disclosed).
- **pgvector** for vector search inside the existing Postgres database.
- **Postgres full-text search** (`simple` config) + trigram fallback for lexical
  retrieval, so no extra search service is required.
- **n8n** as the automation layer, via plain webhook endpoints.

### Borrowed as design patterns

- **Small-to-big / parent-child retrieval** (long mode).
- **Hybrid vector + lexical fusion with reciprocal rank fusion (RRF)**.
- **Graph neighbourhood expansion** with bounded depth (graph mode).
- **Deterministic query routing** before any model call.
- **Citation-first prompting** and a retrieval digest fallback when the model is
  unavailable.
- **Lazy route loading + vendor chunk splitting** for frontend performance.

### Deliberately avoided

- **Full GraphRAG community summaries** on every corpus update: expensive,
  slow, and hard to keep fresh for 6k+ verses plus tens of thousands of hadiths.
- **A separate vector database** (Qdrant/Weaviate/Pinecone) at this stage:
  operational overhead without a clear quality win over pgvector.
- **LLM-based query routing**: adds latency and can misroute; a deterministic
  router is cheaper and debuggable.
- **Sending keys or private data to third parties**: secrets stay server-side;
  n8n uses an admin token, never provider keys.
- **Unverified "AI scholar" claims**: every answer carries the exact disclaimer
  and a sources panel.
- **Copying another app's UI wholesale**: we mirror interaction patterns
  (chips, citation panels, calm typography), not copyrighted assets.

---

## 4. Architecture decisions

### 4.1 Retrieval modes

| Mode | Pipeline | Best for |
| --- | --- | --- |
| **Light** | Hybrid child-chunk search (vector + lexical, RRF) | Short factual lookups |
| **Long** | Light + parent passages + adjacent child chunks | Explanations, multi-part questions |
| **Graph** | Light seeds + bounded walk over chunk edges (`tafsir_of`, `ayah_hadith`, `adjacent_ayah`, `hadith_topic`, `hadith_narrator`, `adjacent`, `part_of`) | "How are these related?" questions |
| **Auto** | Deterministic cue router | Default; picks light/long/graph with no model call |

### 4.2 Why Postgres + pgvector

- One datastore for relational content, telemetry, and vectors.
- Transactional ingestion and simple backups.
- HNSW index for cosine search; GIN indexes for lexical search.
- No cross-service consistency problems.

### 4.3 Why a chunk graph instead of entity extraction

Chunk-to-chunk edges can be built deterministically from existing foreign keys
and metadata (ayah ↔ tafsir, ayah ↔ hadith, hadith ↔ topic, hadith ↔ narrator).
That keeps indexing cheap and reproducible. Entity documents are still indexed
for topic/narrator lookups, but no LLM extraction pass is required.

### 4.4 Performance choices

- Embedding cache (LRU, 500 entries) and retrieval cache (10 min, 200 entries).
- Batched embeddings (64 inputs) with retry/backoff.
- Content-hash based skip: unchanged documents are not re-embedded.
- Query telemetry logs latency and mode but never the answer text.
- Frontend: lazy routes, manual vendor chunks, no production sourcemaps.

---

## 5. Open questions / next experiments

1. **Reranking**: add a small cross-encoder or Cohere/BGE reranker for long mode
   if citation precision plateaus.
2. **Arabic embeddings**: compare `text-embedding-3-small` against a
   multilingual/Arabic-first model on a labelled query set.
3. **Evaluation set**: 100–200 real questions with expected references, scored
   for recall@k and citation precision.
4. **Graph UI**: expose `/api/rag/graph/:chunkId` as an interactive neighbourhood
   explorer.
5. **Offline reading**: cache Quran/tafsir locally while keeping answers online.
6. **Human review queue**: n8n workflow that routes low-confidence or flagged
   answers to an editor before they influence any curated content.

---

## 6. References

- QuranEnc API — https://quranenc.com/en/home/api
- HadeethEnc API — https://hadeethenc.com/en/api
- IslamHouse API v3 — https://api3.islamhouse.com
- Fawaz Ahmed Hadith API — https://github.com/fawazahmed0/hadith-api
- Quran.com frontend — https://github.com/quran/quran.com-frontend-next
- Mihrab — https://github.com/MihrabHQ/Mihrab
- QuranyApp — https://github.com/MahmoudMabrok/QuranyApp
- NoorUlHuda — https://github.com/mirfatif/NoorUlHuda
- Islamic Knowledge Skill — https://github.com/shadysalman/islamic-knowledge-skill
- Hadith-AI — https://github.com/ahmedeltaher/Hadith-AI
- Maktabah Knowledge Base — https://github.com/warifmust/maktabah-knowledge-base
- LightRAG — https://github.com/HKUDS/LightRAG
- Microsoft GraphRAG — https://github.com/microsoft/graphrag
- n8n — https://github.com/n8n-io/n8n
- pgvector — https://github.com/pgvector/pgvector
