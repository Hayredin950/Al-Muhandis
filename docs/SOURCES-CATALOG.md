# Sources catalog — every supplied link, evaluated

This document is the answer to one request: **evaluate every resource the
maintainer supplied, deeply, and record how each one helps Al-Muhandis, how it
would be integrated, and whether it is actually usable.** It is deliberately
not a link dump. Each entry carries a verdict backed by a live check, a package
registry record, a repository API response, or an official document.

- **Audit date:** 2026-12-05
- **Input:** the 173 URLs extracted from the maintainer's message dump
  (`user-asks.txt`); duplicates and malformed URLs are called out, not silently
  dropped.
- **Method:** HTTP `GET` reachability and content-type checks, official docs,
  GitHub API (`api.github.com`) and `ungh.cc` metadata, npm/PyPI registry
  metadata, Hugging Face model cards, and the project's own live endpoints.
- **Companion documents:** `docs/NVIDIA.md` (AI provider facts),
  `docs/ISLAMIC-SCIENCE.md` (scholarship and schema), `docs/PARTNERSHIP.md`
  (IslamHouse), `docs/RESEARCH.md` (landscape), `docs/STATUS.md`
  (Verified/Demo/Blocked matrix).

> **Rule:** star counts, versions, and licences change. They are recorded as of
> the audit date and are directional, not endorsements. A resource is only
> "Adopt" after its licence and terms are compatible with this project.

---

## 0. How to read the verdicts

| Verdict | Meaning |
| --- | --- |
| **Adopt** | Already used, or the chosen primary dependency/source. Licence checked. |
| **Adapter** | Useful fallback or optional provider; belongs behind an interface, never hard-coded into the core. |
| **Enrichment** | Bulk data to import once (knowledge graph, narrator data, corpus). |
| **Reference** | Useful for UX, design, or architecture; not a runtime dependency. |
| **Evaluate** | Reachable and potentially useful, but needs a key, a licence review, or a quality check first. |
| **Reject** | Unusable as supplied: no TLS, unknown provenance, incompatible licence, archived, or superseded. |
| **Own** | Al-Muhandis' own repository/deployment. |
| **Not applicable** | Supplied by mistake or unrelated to the project. |

Status tags map to `docs/STATUS.md`:

- **Verified** — exercised by a live check or test.
- **Demo** — works against the bundled snapshot.
- **Blocked** — code exists; a key, account, or corpus is missing.
- **Planned** — scoped, not built.

---

## 1. The architecture that decides "useful"

Every source below is judged against five jobs the app must do:

1. **Read** the Quran with an attributed translation, tafsir, and recitation.
2. **Find** a hadith by concept, reference, or narrator, with grade and source.
3. **Prove** an answer: exact Arabic text, edition/version, chain, grading,
   citation, and a link a reader can open.
4. **Explain** the science: revelation history, preservation, narrator
   criticism, madhhab/fiqh differences.
5. **Answer** with RAG while keeping retrieval separate from generation, and
   labelling every AI answer.

That gives a simple rule:

> **Official, versioned content → primary. Community mirrors → fallback.
> Scrapers → optional with a visible caveat. Anything unlicensed or anonymous →
> reference only.**

The current primary chain is:

```
IslamHouse / QuranEnc / HadeethEnc   (official text + translation + hadith)
        │
        ├── Quran Foundation / Quran.com  (tafsir, translations, audio — OAuth)
        ├── AlQuran Cloud                 (fallback text + audio, no key)
        ├── UmmahAPI                      (fallback prayer/qibla/duas, no signup)
        └── Emad Jumaah + isnady + Sanadset (isnad graph and narrator enrichment)
```

The AI chain is separate and documented in `docs/NVIDIA.md`:

```
NVIDIA NIM (free endpoints, key pool) → Gemini (key pool) → OpenAI (optional)
```

---

## 2. Official Islamic content — the backbone

### 2.1 IslamHouse / IslamicContent / QuranEnc / HadeethEnc

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://islamiccontent.org> | Official portal of the Islamic Content Service Association in Languages; the parent body behind IslamHouse, QuranEnc, HadeethEnc. Reachable. | Attribution target; written-permission contact | **Adopt** |
| <https://dev.islamiccontent.org> | Developer platform: APIs, MCP server, SDK, downloadable data. Reachable. | Primary integration docs | **Adopt** |
| <https://github.com/IslamHouse-API> | Official GitHub organisation. Reachable. | Source of SDK/API examples | **Adopt** |
| <https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub> | Official multilingual API hub: Quran, hadith, books, articles, fatwas, videos. GitHub API: **MIT**, 128 stars, last push 2026-08-18. | Primary reference implementation | **Adopt** |
| <https://github.com/IslamHouse-API?tab=repositories> | Repository list for the organisation. | Discovery | **Adopt** |
| <https://documenter.getpostman.com/view/7929737/TzkyMfPc> | Postman collection for the IslamHouse/QuranEnc developer APIs. Reachable. | Endpoint reference | **Adopt** |
| <https://documenter.getpostman.com/view/5211979/TVev3j7q> | Postman collection for HadeethEnc. Reachable. | Endpoint reference | **Adopt** |
| <https://islamhouse.com/en/sources/showall/countdesc/en/1> | IslamHouse source catalogue with counts. | Attribution/edition lookup | **Adopt** |
| <https://islamhouse.com/en/apps/en/1> | IslamHouse app directory. | Reference for attribution/UX | **Reference** |
| <https://stage.islamhouse.com/en> | Staging site. **Do not integrate**; unstable and not a public API. | — | **Reject** |
| <https://quranenc.com> | Quran translations and tafsir. Reachable. | Primary Quran translation | **Adopt** |
| <https://quranenc.com/en/home> | English home. | Docs/attribution | **Adopt** |
| <https://quranenc.com/en/home#devs_api> | Developer section anchor (the page itself is reachable). | API onboarding | **Adopt** |
| <https://hadeethenc.com/en/home> | Translated and explained hadith. Reachable. | Primary hadith source | **Adopt** |

**Live endpoints already exercised**

- `GET https://quranenc.com/api/v1/translation/sura/english_saheeh/1` → `200`
  JSON. This is the demo snapshot source: **Noor International Center,
  `english_saheeh` v1.1.2**.
- `GET https://hadeethenc.com/api/v1/categories/list/?language=en` → `200` JSON
  (39 KB category tree with counts). This is the demo hadith source.

**How it integrates**

1. `lib/integrations-*` client with a version field and a cached snapshot keyed
   by translation slug + version.
2. Store `source`, `edition`, `version`, `translator`, `language`, `url` beside
   every row. The reader renders them; the answer renderer cites them.
3. Refresh job compares the upstream version and updates the snapshot; never
   silently rewrites text.
4. Attribution line in the reader and on `/sources`.

**Why it matters:** these are the only sources in this catalog that are both
official and explicitly free for apps, search, RAG, and AI use **with
attribution**. Everything else is a fallback or an enrichment.

---

## 3. Quran text, translation, tafsir, and recitation

### 3.1 Quran.com / Quran Foundation

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://api.quran.com> | Quran.com API portal. Reachable. | Docs | **Adapter** |
| <https://api-docs.quran.foundation> | Official Quran Foundation API docs. Reachable. | Auth + endpoint reference | **Adapter** |
| <https://api.quran.com/api/v4/chapters?language=en> | `200`, 30 KB; 114 chapters with Arabic names, revelation place/order. | Chapter metadata | **Adapter** |
| <https://api.quran.com/api/v4/resources/translations?language=en> | `200`, 25 KB; translation catalogue. | Translation discovery | **Adapter** |
| <https://api.quran.com/api/v4/resources/tafsirs?language=en> | `200`, 4 KB; tafsir catalogue. The resource path is `/resources/tafsirs`; the bare `/api/v4/tafsirs` returns `404`. | Tafsir discovery | **Adapter** |
| <https://api.quran.com/api/v4/resources/recitations?language=en> | `200`; reciter list. | Audio discovery | **Adapter** |
| <https://api.quran.com/api/v4/verses/by_key/2:255?words=true&translations=131> | `200`, 15 KB; verse + words + translation. | Verse detail / word-by-word | **Adapter** |
| <https://api.quran.com/api/v4/search?q=mercy&size=3> | `200`; `total_results: 2156`. | Search fallback | **Adapter** |
| <https://quran/quran.com-frontend-next> (repository) | **Archived** legacy Next.js frontend; GitHub API reports no licence. | UI reference only — do not copy code | **Reference / Reject code** |

**Critical 2026 fact:** unauthenticated `api.quran.com/api/v4` still answers, but
Quran Foundation now directs production clients to **OAuth2 client
credentials** at `apis.quran.foundation`. Without `x-client-id` and
`x-auth-token`, that host returns `400` with:

```json
{"message":"Missing required authentication headers: x-client-id and x-auth-token", ...}
```

- Token lifetime: **3600 s**; granular content scopes.
- Production unlocks all 114 surahs; the **prelive** environment is limited to
  surahs 1–2.
- Official SDK: **`@quranjs/api` 3.19.0, MIT**.
- A browser must never hold the client secret.

**How it integrates:** a server-only Quran Foundation adapter that
(a) caches the token until expiry, (b) refreshes on `401`, (c) serves tafsir and
word-by-word data, and (d) falls back to the QuranEnc snapshot if unconfigured.
The current demo works without it; production tafsir should use it with a key.

### 3.2 AlQuran Cloud

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://alquran.cloud/api> | API docs, reachable. | Docs | **Adapter** |
| <https://api.alquran.cloud/v1/meta> | `200`; **6,236 ayahs, 114 surahs**. | Structural metadata | **Adapter** |
| <https://api.alquran.cloud/v1/ayah/1:1/ar.alafasy> | `200`; Arabic text + Alafasy audio. | Verse + audio fallback | **Adapter** |
| <https://api.alquran.cloud/v1/edition?format=audio> | `200`; audio edition list. | Reciter discovery | **Adapter** |
| <https://api.alquran.cloud/v1/search/mercy/all/en> | `200`; search across editions. | Search fallback | **Adapter** |
| <https://cdn.islamic.network> (audio host) | Reachable; hosts the audio editions. | Audio CDN | **Adapter** |

No key required, generous for a demo, but not the official publisher. Use it as
a **fallback** and label it in `/sources`.

### 3.3 Tafsir sources

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/spa5k/tafsir_api> | **MIT**, 215 stars, v1.2.3 (2025-11-15). **123 tafsirs**, static JSON via jsDelivr/GitHub, no rate limit; README documents known source errors. | Bulk tafsir import / self-host | **Enrichment** |
| <https://api.quran-tafseer.com> | **HTTPS times out**; plain HTTP `/tafseer/` and `/tafseer/1/1` return `200`. No TLS. | — | **Reject** (no TLS) |
| <https://api.quran.gading.dev> | `200`; returns all surahs in an Indonesian-hosted mirror. Provenance and licence unclear. | — | **Reject as primary** (anonymous mirror) |
| <https://github.com/risan/quran-json> | **CC-BY-SA-4.0**, 634 stars; Quran text + translations as JSON. | Optional static text | **Evaluate** (share-alike) |

The honest choice: **QuranEnc for the translation**, **Quran Foundation for
tafsir**, **spa5k/tafsir_api self-hosted** only for languages Quran Foundation
does not cover, with its known-errors list imported into the caveat field.
Never present a mirror as the publisher's text.

### 3.4 Quran text + recitation assets

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://tanzil.net> / <https://tanzil.net/download/> | Canonical Quran text project; download page reachable. Has its own attribution/usage terms. | Text verification | **Reference** |
| <https://qul.tarteel.ai> | Quranic Universal Library: fonts, translations, tafsir, audio, mushaf layouts. Reachable. | Font/mushaf/asset source | **Enrichment** |
| <https://qul.tarteel.ai/resources> | Resource browser. Reachable. | Asset discovery | **Enrichment** |
| <https://github.com/quran-ws/quran-svg> | KFGQPC Madinah page artwork as vector SVG + per-ayah hit polygons, pinned at `cdn.quran.ws/svg/pages/v1.1.1/hafs-kfqc`. NOTICE: KFGQPC permits free use in websites/software worldwide; the ayah hit layer is CC BY 4.0 with attribution waived inside a product; `tools/` MIT. The artwork carries the text ink only; pages 1–2 use an original Al-Muhandis shell ornament, not a copied printed border. | Printed-page artwork | **Adopted** (Task N) |
| <https://everyayah.com> | Ayah-by-ayah audio; reachable. | Recitation audio | **Adapter** |
| <https://everyayah.com/data/recitations.js> | `200`; recitation catalogue (ayah counts + reciters). | Reciter catalogue | **Adapter** |
| <https://everyayah.com/data/Alafasy_128kbps/001001.mp3> | `200`; per-ayah MP3. | Audio fallback | **Adapter** |
| <https://mp3quran.net/api> | API docs; reachable. | Docs | **Adapter** |
| <https://mp3quran.net/api/v3/reciters?language=eng> | `200`, 165 KB; 100+ reciters. | Reciter catalogue | **Adapter** |
| <https://quranicaudio.com> | Quran audio portal; reachable. | Audio reference | **Adapter** |
| <https://quranicaudio.com/api/qaris> | `200`; qari list. | Audio fallback | **Adapter** |
| <https://quranicaudio.com/api/surahs/1> | Endpoint responds. | Surah audio fallback | **Adapter** |

**Integration:** one `Recitation` interface with `surah`, `ayah`, `reciter`,
`bitrate`, `url`, `source`. Prefer a single CDN per deployment to keep caching
simple; store the URL, not the file.

### 3.5 Quran API projects of uncertain provenance

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://sunnahsource.org> | Commercial Islamic API: Quran, hadith (21 books), duas, prayer times, tafsir, 9 languages; **API key required**. Reachable. | Optional paid provider | **Evaluate** |
| <https://github.com/deenify/api> | Open-source backend, **no licence**, 0 stars, last push 2025-10-18. | Reference architecture | **Reference** |
| <https://github.com/alihmada/Islamic-APIs> | Collection of APIs, **no licence**, 23 stars, one-day history. | Link collection | **Reference** |
| <https://github.com/Mohamed20a/Islamic-API> | Collection of APIs, **no licence**, 161 stars. | Link collection | **Reference** |
| <https://github.com/louaygharsaly2025/API_islam> | Ambitious REST API/SDK, **no licence**, 1 star, new (2026). Unproven. | Reference only | **Reference** |
| <https://github.com/ground67/Islamic-Api> | 4 stars, no description, last push 2021. | — | **Reject** (stale, undocumented) |
| <https://github.com/a7med3bdulbaset/awesome-muslims> | Curated list (renamed **AhmedBaset/Awesome-Muslims**), 3 stars, no licence, last push 2024. | Discovery | **Reference** |
| <https://github.com/topics/muslim-api> | GitHub topic listing. | Discovery | **Reference** |

---

## 4. Hadith, isnad, and narrator science

This is where a normal hadith app stops and Al-Muhandis must go further: a
hadith is not just text, it is **matn + isnad + grading + narrator history +
source edition**.

### 4.1 Text corpora

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/fawazahmed0/hadith-api> | **Unlicense**, 609 stars, editions in many languages and grades, still maintained (push 2026-06-03). **Text only — no narrator biographies.** | Bulk hadith fallback | **Enrichment** |
| <https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions.json> | `200`; live edition catalogue. | Import manifest | **Enrichment** |
| <https://github.com/emadjumaah/hadith> | Relational **knowledge graph of `ilm al-hadith`**; 6 stars, CC-BY-4.0 per repo, last push 2026-07-10. | Primary isnad graph source | **Enrichment** |
| <https://huggingface.co/datasets/emadjumaah/hadith-kg> | Dataset: **567 downloads, 6 files**, CC-BY-4.0. Files: `hadith-kg.db` **1.63 GB**, `hadith-app.db` **2.90 GB**, `athar-embedding.db` **240 MB**, `matn-embedding.db` **247 MB**. Contains **715,790 hadith, 577K chains, 49,844 narrators, 127,863 jarh statements, 20,745 meaning groups, 54,862 topics**. | The core enrichment import | **Enrichment** |
| <https://github.com/AhmedElTabarani/dorar-hadith-api> | **MIT**, 128 stars, active; wrapper over **Dorar.net** with search, sharh, takhrij, similar, alternate, usul, narrator, book endpoints; 100 searches/day/IP default, 5-min cache. Upstream is unofficial and may need a browser fallback. | Optional search/takhrij service | **Evaluate** |
| <https://dorar.net> | The underlying scholarly site; reachable, Arabic. | Source/citation target | **Reference** |
| <https://pub.dev/packages/dorar_hadith> | Flutter client for Dorar; reachable. | Mobile reference | **Reference** |
| <https://sunnah.com/developers> | Official Sunnah.com developer page: API covers **a portion** of the data, key via GitHub issue, docs at `sunnah.stoplight.io`; offline dump "not available yet". | Verified citation target | **Evaluate** (key request) |
| <https://hadeethenc.com/en/home> | Official explained/translated hadith (see §2). | Primary hadith text | **Adopt** |

### 4.2 Isnad and narrator enrichment

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://pypi.org/project/isnady/> | `isnady` **0.8.10**, MIT, pre-alpha. Ibn Hajar **Taqrib 8,824 narrators**, al-Najashi **1,269**, al-Tusi **910/6,429**, **134,014 hadith** across Sunni/Shia, 18+19 collections, plus Sira/Siyar/Isaba/Usd al-Ghaba. | Narrator/isnad enrichment | **Enrichment** |
| al-Iṣāba, Usd al-Ghāba, al-Istīʿāb, Siyar Aʿlām al-Nubalāʾ | Pre-modern biographical dictionaries; the works and their classical editions are **public domain**. Al-Muhandis cites only short factual data (names, kunyas, dates, places, teacher/student links) and names the work/edition. No page images, scanned spreads, or long translated excerpts are reproduced. | Companion/narrator biography | **Adopt (facts only)** |
| `bayramkotan/isnady-data` (companion data repo) | Data repository behind isnady; check each book's own licence (recorded in-app). | Data import | **Enrichment** |
| Sanadset (peer-reviewed; PMC9440281, Mendeley DOI `10.17632/5xth87zwb5.4`) | **650,986 records from 926 books**, CC-BY-4.0, narrator-tagged CSV; 159,558 without sanad. Researched alongside the supplied links. | Machine-learning isnad corpus | **Enrichment** |

**What this makes possible (and no simple hadith API can):**

- Click a narrator → biography, teachers, students, jarh/ta'dil verdicts, and
  every hadith he appears in.
- Show the chain as a graph; highlight a broken link or a disputed narrator.
- Explain *why* a grading exists (e.g. `munkar`, `mudtarib`, `munqati'`) by
  pointing at the narrator or the discontinuity, not just a label.
- Cross-link hadith that share a narrator, a topic, or a meaning cluster.

**Integration path**

1. Import `hadith-kg.db` into Postgres tables: `narrators`, `chains`,
   `chain_links`, `jarh_statements`, `topics`, `meaning_groups`.
2. Keep `hadith` rows keyed by collection + number + edition, and store the
   original Arabic verbatim.
3. Import isnady/Sanadset as **narrator enrichment**, not as a replacement for
   the primary text.
4. Build the graph view with a force-directed canvas; fall back to a nested list
   for accessibility and print.
5. Every node links to its source edition and to a verification note.

**Licence care:** emadjumaah is CC-BY-4.0 (GitHub's detector says
`NOASSERTION`; confirm the LICENSE file before shipping). isnady is MIT for the
code; **each imported book keeps its own licence**, so the UI must show the
book-level licence, not a blanket one. Sanadset is CC-BY-4.0.

---

## 5. Prayer, qibla, duas, calendar, and calculators

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://ummahapi.com/api/docs> | Free, **no signup**, 12 services: Quran (12 languages), hadith (36,000+ from 10 collections), tafsir, prayer, qibla, names, zakat, moon, Hijri, duas, 99 names, word-by-word, mutashabihat. **Anonymous limit 5,000 requests/15 min**; calculations 300. Optional key. | Best no-signup auxiliary API | **Adapter** |
| <https://ummahapi.com/quran-api> | Quran service docs. | Quran fallback | **Adapter** |
| <https://ummahapi.com/hadith-api> | Hadith service docs. | Hadith fallback | **Adapter** |
| <https://ummahapi.com/tafsir-api> | Tafsir service docs. | Tafsir fallback | **Adapter** |
| <https://ummahapi.com/prayer-times-api> | Prayer times docs. | Prayer feature | **Adapter** |
| <https://ummahapi.com/qibla-api> | Qibla docs. | Qibla feature | **Adapter** |
| <https://ummahapi.com/duas-api> | Duas docs. | Duas feature | **Adapter** |
| <https://ummahapi.com/asma-ul-husna-api> | 99 names docs. | Names feature | **Adapter** |
| <https://ummahapi.com/hijri-calendar-api> | Hijri calendar docs. | Calendar feature | **Adapter** |
| <https://ummahapi.com/api/quran/surahs> | `200`; live. | Reachability proof | **Adapter** |
| <https://ummahapi.com/api/hadith/collections> | `200`; live. | Reachability proof | **Adapter** |
| <https://aladhan.com/prayer-times-api> | Mature free prayer-times API; reachable. | Prayer fallback/primary | **Adapter** |
| <https://islamicapi.com/doc/> | Key required (`401 Unauthorized: API key is required`). Covers prayer, fasting, zakat nisab, asma ul husna, dua, ruqyah only. | Niche provider | **Evaluate** |
| <https://rapidapi.com/Mattineex/api/islamic-utility-api> | Third-party RapidAPI marketplace listing; key and quota apply. | Optional | **Evaluate** |

**Recommendation:** UmmahAPI is the strongest no-signup auxiliary because it
covers prayer, qibla, duas, names, Hijri, and zakat in one place and its limits
are published. Put it behind a `PrayerProvider` interface with AlAdhan as the
second implementation. Do **not** let auxiliary APIs enter the Quran/hadith
citation path.

---

## 6. Audio, speech, OCR, and vision

### 6.1 Hosted AI services

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://platform.openai.com/docs/guides/text-to-speech> | Reachable; official TTS docs. | Optional TTS | **Adapter** (key) |
| <https://platform.openai.com/docs/guides/speech-to-text> | Reachable; official STT docs. | Optional STT | **Adapter** (key) |
| <https://platform.openai.com/docs/guides/images-vision> | Reachable; vision docs. | Optional OCR/vision | **Adapter** (key) |
| <https://docs.claude.com> | Reachable; Claude docs. | Optional chat fallback | **Evaluate** |
| <https://ai.google.dev> | Reachable; Gemini docs. | Secondary AI provider | **Adopt** (see `docs/NVIDIA.md`) |
| <https://cloud.google.com/text-to-speech> | Reachable. | Optional TTS | **Evaluate** |
| <https://cloud.google.com/speech-to-text> | Reachable. | Optional STT | **Evaluate** |
| <https://cloud.google.com/vision> | Reachable. | Optional OCR | **Evaluate** |
| <https://azure.microsoft.com/products/ai-services/text-to-speech> | Reachable. | Optional TTS | **Evaluate** |
| <https://azure.microsoft.com/products/ai-services/speech-to-text> | Reachable. | Optional STT | **Evaluate** |
| <https://azure.microsoft.com/products/ai-services/ai-vision> | Reachable. | Optional OCR | **Evaluate** |
| <https://azure.microsoft.com/products/ai-services/ai-document-intelligence> | Reachable. | Optional PDF/scan extraction | **Evaluate** |
| <https://aws.amazon.com/polly/> | Reachable. | Optional TTS | **Evaluate** |
| <https://aws.amazon.com/textract/> | Reachable. | Optional OCR | **Evaluate** |
| <https://elevenlabs.io> | Reachable. | High-quality TTS (paid) | **Evaluate** |
| <https://www.assemblyai.com> / <https://www.assemblyai.com/docs> | Reachable. | Optional STT | **Evaluate** |
| <https://deepgram.com> / <https://developers.deepgram.com/docs/live-streaming-audio> | Reachable. | Optional streaming STT | **Evaluate** |

**Why none of these are the default:** each adds a key, a bill, and a data
boundary. The app can ship Arabic recitation and Quran text without them. Use
hosted speech only for a clearly-labelled optional feature (e.g. recitation
practice), never for the canonical text.

### 6.2 Open speech and OCR models

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://huggingface.co/tarteel-ai/whisper-base-ar-quran> | **Apache-2.0**, 19,179 downloads, 199 likes, ASR, last modified 2022-12-13. Fine-tuned for Quranic Arabic. | Recitation ASR | **Enrichment** |
| <https://huggingface.co/hexgrad/Kokoro-82M> | **Apache-2.0**, 13.7M downloads, 7,406 likes, TTS. | TTS experiments | **Evaluate** |
| <https://huggingface.co/coqui/XTTS-v2> | **`other`** (Coqui Public Model Licence), 4.4M downloads. | — | **Reject for redistribution** (licence) |
| <https://huggingface.co/facebook/mms-tts-ara> | **CC-BY-NC-4.0** — non-commercial. | — | **Reject for a commercial app** |
| <https://huggingface.co/Salesforce/blip2-opt-2.7b> | **MIT**, 243K downloads, image-text-to-text. | Optional image description | **Evaluate** |
| <https://huggingface.co/microsoft/Florence-2-large> | **MIT**, 240K downloads, image-text-to-text. | Optional manuscript image analysis | **Evaluate** |
| <https://github.com/openai/whisper> | **MIT**, 114K stars. | Self-host ASR | **Adapter** |
| <https://github.com/SYSTRAN/faster-whisper> | **MIT**, 27K stars. | Fast self-host ASR | **Adapter** |
| <https://github.com/collabora/WhisperLive> | **MIT**, 4.3K stars. | Live transcription | **Evaluate** |
| <https://github.com/ufal/whisper_streaming> | **MIT**, 3.7K stars. | Streaming transcription | **Evaluate** |
| <https://github.com/rhasspy/piper> | **MIT**, 11.3K stars; fast local neural TTS. | Offline TTS | **Evaluate** |
| <https://github.com/rany2/edge-tts> | 12.7K stars; wraps Microsoft Edge's online TTS, no key. **Licence not declared consistently** (GitHub `NOASSERTION`, PyPI `UNKNOWN`); relies on a third-party service. | — | **Evaluate** (ToS risk) |
| <https://pypi.org/project/gTTS/> | 2.5.4; Google Translate TTS wrapper. Same ToS risk. | — | **Evaluate** |
| <https://github.com/tesseract-ocr/tesseract> | **Apache-2.0**, 77.8K stars. | OCR baseline | **Adopt** (server-side) |
| <https://github.com/JaidedAI/EasyOCR> | **Apache-2.0**, 30.2K stars, 80+ languages incl. Arabic. | OCR fallback | **Adapter** |
| <https://github.com/PaddlePaddle/PaddleOCR> | **Apache-2.0**, 93.8K stars, 100+ languages. | OCR for scanned books | **Adapter** |
| <https://kraken.re> | Kraken OCR/HTR engine; reachable. | Historical manuscript OCR | **Evaluate** |

### 6.3 Arabic NLP

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/CAMeL-Lab/camel_tools> | **MIT**, 599 stars; Arabic NLP suite (morphology, dialect, disambiguation). | Query normalisation/enrichment | **Evaluate** |
| <https://github.com/linuxscout/mishkal> | **GPL-3.0**, 325 stars; Arabic diacritization. | Offline diacritization tool | **Evaluate** (GPL boundary) |
| <https://pypi.org/project/mishkal/> | 0.4.1. | Same | **Evaluate** |
| <https://pypi.org/project/isnady/> | See §4.2. | Hadith graph | **Enrichment** |
| <https://pypi.org/project/widequran/> | 0.1.1; Python SDK for WideQuran (surahs, ayahs, hadith, tafsir). | Reference client | **Evaluate** |
| <https://pypi.org/project/quran-unified/> | 0.1.0; unified wrapper over multiple Quran sources. | Reference architecture | **Reference** |

**Normalisation rule:** diacritics, alef variants (`أإآٱ` → `ا`), ta marbuta,
tatweel, and Arabic-Indic digits are normalised **only in the search index**.
The display and citation always use the untouched original.

---

## 7. UI, UX, components, and design

The frontend is React + Vite + Tailwind + Radix/shadcn + TanStack Query +
`wouter` + Clerk. The catalog therefore separates what is already adopted from
what is merely useful to look at.

### 7.1 Frameworks and component libraries

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://reactrouter.com> | MIT; reachable. | Alternative routing | **Reference** |
| <https://nextjs.org> / <https://nextjs.org/docs/app> | MIT; reachable. | Not the current stack | **Reference** |
| <https://astro.build> | MIT; reachable. | Marketing/content site option | **Reference** |
| <https://docs.expo.dev/router/introduction> | Reachable. | Future mobile app | **Reference** |
| <https://ui.shadcn.com> | MIT; reachable. | **Already used** (Radix primitives) | **Adopt** |
| <https://www.radix-ui.com> | MIT; reachable. | **Already used** | **Adopt** |
| <https://headlessui.com> | MIT; reachable. | Alternative primitives | **Reference** |
| <https://mantine.dev> | MIT (npm `@mantine/core` 9.9.0). | Alternative component set | **Reference** |
| <https://mui.com> | MIT. | Alternative component set | **Reference** |
| <https://chakra-ui.com> | MIT (npm 3.38.0). | Alternative component set | **Reference** |
| <https://daisyui.com> | MIT (npm 5.8.3). | Tailwind plugin | **Reference** |
| <https://tailwindcss.com> | MIT. | **Already used** | **Adopt** |
| <https://motion.dev> | MIT (`motion`). | Animation (already `framer-motion`) | **Adopt / consolidate** |
| <https://sonner.emilkowal.ski> | MIT; toasts. | **Already used** (`sonner`) | **Adopt** |
| <https://github.com/emilkowalski/vaul> | MIT, 8.8K stars; drawer. | **Already used** (`vaul`) | **Adopt** |
| <https://cmdk.paco.me> | MIT; command menu. | **Already used** (`cmdk`) | **Adopt** |

### 7.2 Icons and typography

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://lucide.dev> | ISC; **already used** via `lucide-react` (npm 1.88.0). | Primary icon set | **Adopt** |
| <https://phosphoricons.com> | MIT; alternative. | Optional | **Reference** |
| <https://heroicons.com> | MIT (npm 2.2.0). | Optional | **Reference** |
| <https://tabler.io/icons> | MIT. | Optional | **Reference** |
| <https://fonts.google.com/icons> | Material Symbols; Apache-2.0. | Optional | **Reference** |
| <https://fonts.google.com/specimen/Amiri> | OFL-1.1; classical Naskh. | Arabic display font | **Adopt** |
| <https://fonts.google.com/specimen/Scheherazade+New> | OFL-1.1; Quranic Naskh. | Long-form Quran text | **Adopt** |
| <https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic> | OFL-1.1. | UI Arabic text | **Adopt** |
| `@fontsource/amiri` / `@fontsource/scheherazade-new` / `@fontsource/noto-naskh-arabic` | npm 5.3.0, OFL-1.1. | **Self-host** to avoid Google requests | **Adopt** |
| `@fontsource` packages | See above. | Offline/PWA fonts | **Adopt** |

**Typography rule:** one Quran face, one UI face, one transliteration/UI Latin
face. Do not mix more than three. Self-host so the reader works offline and no
third party sees the reader's IP.

### 7.3 Design references

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://www.figma.com> / <https://www.figma.com/community> | Reachable. | Design source files | **Reference** |
| <https://dribbble.com/search/islamic-app> | Reachable. | Visual research | **Reference** |
| <https://www.behance.net/search/projects/islamic%20app%20ui> | Reachable. | Visual research | **Reference** |
| <https://mobbin.com> | Reachable. | Interaction patterns | **Reference** |
| <https://coolors.co> | Reachable. | Palette tool | **Reference** |
| <https://www.refactoringui.com> | Reachable. | Design craft | **Reference** |

These inform the existing brand work in `docs/BRANDING.md`. They are not
dependencies.

---

## 8. Documents, readers, and media

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/mozilla/pdf.js> | **Apache-2.0**, 54.2K stars. | PDF rendering | **Adapter** |
| <https://github.com/wojtekmaj/react-pdf> | **MIT**, 11.2K stars; React wrapper for PDF.js. | PDF reader | **Adapter** |
| <https://react-pdf-viewer.dev> | **Timed out** during the audit. | — | **Reject until reachable** |
| <https://www.nutrient.io> | Commercial PDF SDK; reachable. | Paid alternative | **Reject** (cost) |
| <https://readium.org> | Open reading-system specs/toolkit; reachable. | EPUB architecture | **Reference** |
| <https://github.com/futurepress/epub.js> | **BSD-2-Clause** (npm), 7.0K stars. | EPUB rendering | **Evaluate** |
| <https://github.com/gerhardsletten/react-reader> | **Apache-2.0** (GitHub), 908 stars; EPUB.js for React. | Book reader | **Evaluate** |
| <https://videojs.org> | **Apache-2.0**; current major player. | Video/audio player | **Adopt** |
| <https://plyr.io> | Deprecated in favour of Video.js 10 per the maintainers' direction; npm licence MIT. | — | **Reject** (deprecated) |
| <https://vidstack.io> | Deprecated in favour of Video.js; npm licence MIT. | — | **Reject** (deprecated) |
| <https://github.com/video-dev/hls.js> | **Apache-2.0** (npm), 17.1K stars. | HLS streaming | **Adapter** |
| <https://github.com/cookpete/react-player> | **MIT**, 10.3K stars. | Convenience player | **Evaluate** |
| <https://howlerjs.com> | **MIT** (`howler` 2.2.4). | Audio playback | **Adapter** |
| <https://wavesurfer.xyz> | **BSD-3-Clause**; waveform/audio. | Recitation waveform | **Evaluate** |
| <https://developer.mozilla.org/docs/Web/API/Web_Speech_API> | Reachable; browser speech. | Optional voice input | **Evaluate** |
| <https://developer.mozilla.org/docs/Web/API/Media_Session_API> | Reachable; lock-screen controls. | Recitation background controls | **Adopt** |

**Media decision:** the app only needs **audio** today. Use the native
`<audio>` element plus the Media Session API for recitation, and keep
`howler`/`wavesurfer` behind a feature flag. Do not add a video stack until
there is video content.

---

## 9. Lists, state, persistence, PWA, and performance

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://tanstack.com/query> | MIT; **already used** (`@tanstack/react-query`). | Server state | **Adopt** |
| <https://tanstack.com/virtual> | MIT; virtualisation. | Long surah/hadith lists | **Adopt** |
| <https://github.com/bvaughn/react-window> | **MIT**, 17.2K stars. | Alternative virtual list | **Reference** |
| <https://shopify.github.io/flash-list> | MIT; React Native list. | Future mobile | **Reference** |
| <https://swr.vercel.app> | MIT. | Alternative data fetching | **Reference** |
| <https://dexie.org> | Apache-2.0 (`dexie` 4.4.7). | Offline IndexedDB cache | **Adapter** |
| <https://vite.dev> | MIT; **already used**. | Build tool | **Adopt** |
| <https://vite-pwa-org.netlify.app> | MIT (`vite-plugin-pwa`). | PWA/offline | **Adopt** |
| <https://www.npmjs.com/package/@next/bundle-analyzer> | npm page returned **403** (bot protection), package itself exists; Next-only. | — | **Reject** (wrong stack) |
| <https://web.dev/measure> | Reachable; performance measurement. | Performance audit | **Reference** |
| `vite-plugin-pwa` | MIT. | Service worker/manifest | **Adopt** |
| `@next/bundle-analyzer` | Next-only. | — | **Reject** |

**Performance plan (ties to T-008):** route-level `lazy()`, virtualise long
lists, cache API responses with TanStack Query, self-host fonts with
`font-display: swap`, preload only the reader's first page, and keep the Quran
snapshot compressed. Measure with Lighthouse/`web.dev/measure` before claiming a
score.

---

## 10. Markdown and content rendering

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/remarkjs/react-markdown> | **MIT**, 16.0K stars; **already used** (`react-markdown` 10.1.0). | AI answer rendering | **Adopt** |
| <https://github.com/markedjs/marked> | **MIT** (npm), 37.3K stars. | Alternative parser | **Reference** |
| <https://github.com/markdown-it/markdown-it> | **MIT**, 22.1K stars; 100% CommonMark. | Alternative parser | **Reference** |
| <https://mdxjs.com> | MIT; MDX. | Docs/content authoring | **Reference** |

**Safety rule:** render AI output through `react-markdown` with raw HTML
disabled and links sanitised; citations are structured data, not free-form HTML.

---

## 11. NVIDIA, Gemini, and the provider layer

The three NVIDIA links were the subject of a separate deep pass; the verified
model IDs, endpoints, licences, key placement, and retry/fallback design live in
**`docs/NVIDIA.md`**. This catalog records their verdict only.

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://build.nvidia.com/models> | Model catalogue reachable; NIM endpoints and licences per model. | Free chat/embed/rerank models | **Adopt** (registry implemented) |
| <https://build.nvidia.com/agentic-tools/skills> | Agentic tools/skills page reachable. | Agent tooling research | **Reference** |
| <https://build.nvidia.com/blueprints> | Blueprints (RAG, Deep Researcher) reachable. | Architecture reference | **Reference** |
| <https://ai.google.dev> | Gemini docs reachable. | Secondary provider | **Adopt** |

**Implemented state (T-021):** a provider registry with ordered
provider/model/key fallback, key pools (`NVIDIA_API_KEY`, `NVIDIA_API_KEY_2`, …,
`GEMINI_API_KEY`, `GEMINI_API_KEY_2`, …), same-key retry with jitter on
408/409/429/5xx/timeouts, immediate key rotation on 401/403, a 5-failure/60 s
circuit breaker, role separation (chat/embed/rerank/safety), and a non-secret
`/api/status` summary. **8 mocked checks pass**
(`pnpm --filter @workspace/scripts test:providers`). Live calls remain
**Blocked** until a key is placed in Vercel.

**Deliberate limit:** embeddings never fall back across models. NVIDIA's
2048-dimension vectors and OpenAI's 1536-dimension vectors are not comparable;
mixing them silently corrupts retrieval.

---

## 12. Al-Muhandis' own links and supplied demos

| Link | Verified fact | Role | Verdict |
| --- | --- | --- | --- |
| <https://github.com/Hayredin950/Al-Muhandis> | The project repository. | Source of truth | **Own** |
| <https://al-muhandis.vercel.app/> | Live production; `/api/status` reports the deployed commit, `runtime: vercel`, `environment: production`. | Production | **Own / Verified** |
| <https://al-muhandis.vercel.app/hadith/bukhari/2> | A reader route; served by the SPA. | Route check | **Own** |
| <https://al--muhandis750.replit.app/> | Old Replit deployment; **suspended** and inaccessible. | — | **Reject** (replaced) |
| <https://addis-bet.vercel.app/> | **Addis Bet Properties** — an unrelated real-estate site (title/meta verified). | — | **Not applicable** |
| <http://localhost:5177> | Local dev server address, not a resource. | — | **Not applicable** |
| `https://github.com/emadjumaah/hadithhttps://github.com/emadjumaah/hadith` | Malformed concatenation in the dump; the real repo is `emadjumaah/hadith` (see §4.1). | — | **Duplicate** |

---

## 13. Rejected, deprecated, or out of scope — with reasons

1. **`api.quran-tafseer.com`** — HTTPS times out; only plain HTTP works. Adding
   a no-TLS dependency to a production app is not acceptable.
2. **`api.quran.gading.dev`** — anonymous third-party mirror with no clear
   provenance or licence. Cannot be a primary source for scripture.
3. **`quran/quran.com-frontend-next`** — archived; no detected licence. Use as
   UX reference, not as code.
4. **`plyr`, `vidstack`** — superseded by Video.js 10; do not start new work on
   them.
5. **`api.quran.com/api/v4/tafsirs` (singular path)** — returns 404; the correct
   resource path is `/resources/tafsirs`.
6. **Coqui XTTS-v2** — `other` licence, not safe to redistribute; MMS-TTS-Arabic
   is CC-BY-NC (non-commercial). Both rejected for a distributable app.
7. **`edge-tts`, `gTTS`** — convenient, but they wrap third-party services with
   unclear terms and no SLA; not part of the canonical pipeline.
8. **`stage.islamhouse.com`** — staging, not a public API.
9. **`ground67/Islamic-Api`** — stale (2021), undocumented, 4 stars.
10. **`@next/bundle-analyzer`** — Next.js-specific; this app is Vite.
11. **Repositories with no licence** (`deenify/api`, `alihmada/Islamic-APIs`,
    `Mohamed20a/Islamic-API`, `louaygharsaly2025/API_islam`,
    `quran.com-frontend-next`, `awesome-muslims`) — reference only; no code
    copying until a licence is confirmed.
12. **GTAF / `quran.gtaf.org`** — Greentech Apps Foundation (UK charity,
    7.5M+ users, Al Quran/Hadith/Sadiq) has **no public API** found. The web
    app is a UX benchmark only. See `docs/RESEARCH.md`.

---

## 14. What actually makes the app complete

A source is only valuable if it closes a gap. Here is the mapping from gap to
source to task.

| Product gap | Source(s) | Task | Current state |
| --- | --- | --- | --- |
| Official Quran translation with attribution | QuranEnc `english_saheeh` v1.1.2 | T-011/T-012 | **Demo** (9 surahs, 178 ayahs) |
| Full Quran corpus | QuranEnc bulk + `DATABASE_URL` seed | T-007/T-018 | **Blocked** (no DB) |
| Tafsir and word-by-word | Quran Foundation (OAuth), spa5k self-host | T-003/T-014 | **Planned** |
| Hadith text with grade | HadeethEnc, fawazahmed0, Sunnah.com | T-011/T-012 | **Demo** (11 hadiths) |
| Isnad graph + narrator history | emadjumaah `hadith-kg`, isnady, Sanadset | T-004 | **Planned / Enrichment** |
| "Why is it da'if/munkar?" | narrator + jarh tables + grading reason | T-004/T-005 | **Planned** |
| Revelation/collection history | `docs/ISLAMIC-SCIENCE.md` + Tanzil/QUL | T-005 | **Research done, schema pending** |
| Madhhab/fiqh differences | curated articles, cited | T-006 | **Research done, UI pending** |
| Concept → evidence search | RAG hybrid retrieval | T-003/T-014 | **Design done, corpus blocked** |
| AI answer with citations | NVIDIA/Gemini registry + RAG | T-021 | **Code + tests done; live Blocked** |
| Recitation | EveryAyah / mp3quran / Quranicaudio | T-015 | **Planned** |
| Prayer/qibla/duas | UmmahAPI / AlAdhan | future | **Planned** |
| Offline/PWA | `vite-plugin-pwa`, IndexedDB | T-008 | **Planned** |
| Trust/transparency | `/sources`, AI disclaimer, Demo banner | T-012 | **Verified** |

**Honest conclusion:** the app is *functionally complete as a demo* and
*architecturally ready for production*, but it is **not** a production corpus
yet. The missing pieces are not more links; they are (1) a database, (2) AI
keys, (3) the full-corpus import, and (4) the page-level verification backlog in
`docs/ISLAMIC-SCIENCE.md` Part 10. No amount of additional APIs changes that.

---

## 15. Integration sequence (recommended)

**Phase A — now (no new keys)**
1. Keep QuranEnc + HadeethEnc as the only primary content.
2. Add the full source/licence metadata model so every row is citable.
3. Finish T-021 commit, tests, and docs; keep AI **Blocked** until a key exists.
4. Add `/sources` entries for every adopted source above.

**Phase B — when `DATABASE_URL` exists**
5. Seed the full Quran + translation + tafsir snapshot.
6. Import `fawazahmed0` hadith text as a fallback corpus.
7. Import `emadjumaah/hadith-kg` and isnady as the isnad/narrator layer.
8. Build hybrid search (Postgres FTS + pgvector), then the graph view.

**Phase C — when AI keys exist**
9. Run the live NVIDIA/Gemini drill; record status/latency in `docs/NVIDIA.md`.
10. Flip AI rows from Blocked to Verified only after a real cited answer.
11. Add a 20-question evaluation set with expected citations.

**Phase D — polish**
12. Tafsir via Quran Foundation OAuth; recitation audio; PWA/offline.
13. Prayer/qibla/duas through UmmahAPI behind an interface.
14. Performance pass and Lighthouse evidence.

---

## 16. Coverage appendix — every supplied URL

Every URL extracted from the dump appears below. "§" points to the section
above; the verdict explains why it is or is not used.

| # | URL | § | Verdict |
| --- | --- | --- | --- |
| 1 | `http://localhost:5177` | 12 | Not applicable (local dev) |
| 2 | `https://addis-bet.vercel.app/` | 12 | Not applicable (unrelated real-estate site) |
| 3 | `https://ai.google.dev` | 6.1 | Adopt (secondary AI) |
| 4 | `https://aladhan.com/prayer-times-api` | 5 | Adapter |
| 5 | `https://al--muhandis750.replit.app/` | 12 | Reject (suspended) |
| 6 | `https://al-muhandis.vercel.app/` | 12 | Own / Verified |
| 7 | `https://al-muhandis.vercel.app/hadith/bukhari/2` | 12 | Own |
| 8 | `https://alquran.cloud/api` | 3.2 | Adapter |
| 9 | `https://api.alquran.cloud/v1/ayah/1:1/ar.alafasy` | 3.2 | Adapter |
| 10 | `https://api.alquran.cloud/v1/edition?format=audio` | 3.2 | Adapter |
| 11 | `https://api-docs.quran.foundation` | 3.1 | Adapter |
| 12 | `https://api.quran.com` | 3.1 | Adapter |
| 13 | `https://api.quran.gading.dev` | 3.3 | Reject as primary (anonymous) |
| 14 | `https://api.quran-tafseer.com` | 3.3 | Reject (no TLS) |
| 15 | `https://astro.build` | 7.1 | Reference |
| 16 | `https://aws.amazon.com/polly` | 6.1 | Evaluate |
| 17 | `https://aws.amazon.com/textract` | 6.1 | Evaluate |
| 18 | `https://azure.microsoft.com/products/ai-services/ai-document-intelligence` | 6.1 | Evaluate |
| 19 | `https://azure.microsoft.com/products/ai-services/ai-vision` | 6.1 | Evaluate |
| 20 | `https://azure.microsoft.com/products/ai-services/speech-to-text` | 6.1 | Evaluate |
| 21 | `https://azure.microsoft.com/products/ai-services/text-to-speech` | 6.1 | Evaluate |
| 22 | `https://build.nvidia.com/agentic-tools/skills` | 11 | Reference |
| 23 | `https://build.nvidia.com/blueprints` | 11 | Reference |
| 24 | `https://build.nvidia.com/models` | 11 | Adopt |
| 25 | `https://chakra-ui.com` | 7.1 | Reference |
| 26 | `https://cloud.google.com/speech-to-text` | 6.1 | Evaluate |
| 27 | `https://cloud.google.com/text-to-speech` | 6.1 | Evaluate |
| 28 | `https://cloud.google.com/vision` | 6.1 | Evaluate |
| 29 | `https://cmdk.paco.me` | 7.1 | Adopt (already used) |
| 30 | `https://coolors.co` | 7.3 | Reference |
| 31 | `https://daisyui.com` | 7.1 | Reference |
| 32 | `https://deepgram.com` | 6.1 | Evaluate |
| 33 | `https://developer.mozilla.org/docs/Web/API/Media_Session_API` | 8 | Adopt |
| 34 | `https://developer.mozilla.org/docs/Web/API/Web_Speech_API` | 8 | Evaluate |
| 35 | `https://developers.deepgram.com/docs/live-streaming-audio` | 6.1 | Evaluate |
| 36 | `https://dev.islamiccontent.org` | 2.1 | Adopt |
| 37 | `https://dev.islamiccontent.org/` | 2.1 | Adopt (duplicate) |
| 38 | `https://dexie.org` | 9 | Adapter |
| 39 | `https://docs.claude.com` | 6.1 | Evaluate |
| 40 | `https://docs.expo.dev/router/introduction` | 7.1 | Reference |
| 41 | `https://documenter.getpostman.com/view/5211979/TVev3j7q` | 2.1 | Adopt |
| 42 | `https://documenter.getpostman.com/view/7929737/TzkyMfPc` | 2.1 | Adopt |
| 43 | `https://dorar.net` | 4.1 | Reference |
| 44 | `https://dribbble.com/search/islamic-app` | 7.3 | Reference |
| 45 | `https://elevenlabs.io` | 6.1 | Evaluate |
| 46 | `https://everyayah.com` | 3.4 | Adapter |
| 47 | `https://everyayah.com/data/Alafasy_128kbps/001001.mp3` | 3.4 | Adapter |
| 48 | `https://everyayah.com/data/recitations.js` | 3.4 | Adapter |
| 49 | `https://fonts.google.com/icons` | 7.2 | Reference |
| 50 | `https://fonts.google.com/noto/specimen/Noto+Naskh+Arabic` | 7.2 | Adopt |
| 51 | `https://fonts.google.com/specimen/Amiri` | 7.2 | Adopt |
| 52 | `https://fonts.google.com/specimen/Scheherazade+New` | 7.2 | Adopt |
| 53 | `https://github.com/a7med3bdulbaset/awesome-muslims` | 3.5 | Reference |
| 54 | `https://github.com/AhmedElTabarani/dorar-hadith-api` | 4.1 | Evaluate |
| 55 | `https://github.com/alihmada/Islamic-APIs` | 3.5 | Reference |
| 56 | `https://github.com/bvaughn/react-window` | 9 | Reference |
| 57 | `https://github.com/CAMeL-Lab/camel_tools` | 6.3 | Evaluate |
| 58 | `https://github.com/collabora/WhisperLive` | 6.2 | Evaluate |
| 59 | `https://github.com/cookpete/react-player` | 8 | Evaluate |
| 60 | `https://github.com/deenify/api` | 3.5 | Reference |
| 61 | `https://github.com/emadjumaah/hadith` | 4.1 | Enrichment |
| 62 | `https://github.com/emadjumaah/hadithhttps://github.com/emadjumaah/hadith` | 12 | Duplicate (malformed) |
| 63 | `https://github.com/emilkowalski/vaul` | 7.1 | Adopt (already used) |
| 64 | `https://github.com/fawazahmed0/hadith-api` | 4.1 | Enrichment |
| 65 | `https://github.com/futurepress/epub.js` | 8 | Evaluate |
| 66 | `https://github.com/gerhardsletten/react-reader` | 8 | Evaluate |
| 67 | `https://github.com/ground67/Islamic-Api` | 3.5 | Reject (stale) |
| 68 | `https://github.com/Hayredin950/Al-Muhandis` | 12 | Own |
| 69 | `https://github.com/IslamHouse-API` | 2.1 | Adopt |
| 70 | `https://github.com/IslamHouse-API/multilingual-quran-hadith-islamic-content-database-api-hub` | 2.1 | Adopt |
| 71 | `https://github.com/IslamHouse-API?tab=repositories` | 2.1 | Adopt |
| 72 | `https://github.com/JaidedAI/EasyOCR` | 6.2 | Adapter |
| 73 | `https://github.com/linuxscout/mishkal` | 6.3 | Evaluate (GPL) |
| 74 | `https://github.com/louaygharsaly2025/API_islam` | 3.5 | Reference |
| 75 | `https://github.com/markdown-it/markdown-it` | 10 | Reference |
| 76 | `https://github.com/markedjs/marked` | 10 | Reference |
| 77 | `https://github.com/Mohamed20a/Islamic-API` | 3.5 | Reference |
| 78 | `https://github.com/mozilla/pdf.js` | 8 | Adapter |
| 79 | `https://github.com/openai/whisper` | 6.2 | Adapter |
| 80 | `https://github.com/PaddlePaddle/PaddleOCR` | 6.2 | Adapter |
| 81 | `https://github.com/quran/quran.com-frontend-next` | 3.1 | Reference / Reject code |
| 82 | `https://github.com/rany2/edge-tts` | 6.2 | Evaluate (ToS) |
| 83 | `https://github.com/remarkjs/react-markdown` | 10 | Adopt (already used) |
| 84 | `https://github.com/rhasspy/piper` | 6.2 | Evaluate |
| 85 | `https://github.com/risan/quran-json` | 3.3 | Evaluate (share-alike) |
| 86 | `https://github.com/spa5k/tafsir_api` | 3.3 | Enrichment |
| 87 | `https://github.com/SYSTRAN/faster-whisper` | 6.2 | Adapter |
| 88 | `https://github.com/tesseract-ocr/tesseract` | 6.2 | Adopt |
| 89 | `https://github.com/topics/muslim-api` | 3.5 | Reference |
| 90 | `https://github.com/ufal/whisper_streaming` | 6.2 | Evaluate |
| 91 | `https://github.com/video-dev/hls.js` | 8 | Adapter |
| 92 | `https://github.com/wojtekmaj/react-pdf` | 8 | Adapter |
| 93 | `https://gtaf.org/` | 13 | Reference (no public API) |
| 94 | `https://hadeethenc.com/en/home` | 2.1 | Adopt |
| 95 | `https://headlessui.com` | 7.1 | Reference |
| 96 | `https://heroicons.com` | 7.2 | Reference |
| 97 | `https://howlerjs.com` | 8 | Adapter |
| 98 | `https://huggingface.co/coqui/XTTS-v2` | 6.2 | Reject (licence) |
| 99 | `https://huggingface.co/datasets/emadjumaah/hadith-kg` | 4.1 | Enrichment |
| 100 | `https://huggingface.co/hexgrad/Kokoro-82M` | 6.2 | Evaluate |
| 101 | `https://huggingface.co/microsoft/Florence-2-large` | 6.2 | Evaluate |
| 102 | `https://huggingface.co/Salesforce/blip2-opt-2.7b` | 6.2 | Evaluate |
| 103 | `https://islamhouse.com/en/apps/en/1` | 2.1 | Reference |
| 104 | `https://islamhouse.com/en/sources/showall/countdesc/en/1` | 2.1 | Adopt |
| 105 | `https://islamicapi.com/doc/` | 5 | Evaluate (key) |
| 106 | `https://islamiccontent.org` | 2.1 | Adopt |
| 107 | `https://islamiccontent.org/` | 2.1 | Adopt (duplicate) |
| 108 | `https://kraken.re` | 6.2 | Evaluate |
| 109 | `https://lucide.dev` | 7.2 | Adopt |
| 110 | `https://mantine.dev` | 7.1 | Reference |
| 111 | `https://mdxjs.com` | 10 | Reference |
| 112 | `https://mobbin.com` | 7.3 | Reference |
| 113 | `https://motion.dev` | 7.1 | Adopt / consolidate |
| 114 | `https://mp3quran.net/api` | 3.4 | Adapter |
| 115 | `https://mui.com` | 7.1 | Reference |
| 116 | `https://nextjs.org` | 7.1 | Reference |
| 117 | `https://nextjs.org/docs/app` | 7.1 | Reference |
| 118 | `https://phosphoricons.com` | 7.2 | Reference |
| 119 | `https://platform.openai.com/docs/guides/images-vision` | 6.1 | Adapter (key) |
| 120 | `https://platform.openai.com/docs/guides/speech-to-text` | 6.1 | Adapter (key) |
| 121 | `https://platform.openai.com/docs/guides/text-to-speech` | 6.1 | Adapter (key) |
| 122 | `https://plyr.io` | 8 | Reject (deprecated) |
| 123 | `https://pub.dev/packages/dorar_hadith` | 4.1 | Reference |
| 124 | `https://pypi.org/project/gTTS/` | 6.2 | Evaluate (ToS) |
| 125 | `https://pypi.org/project/isnady/` | 4.2 | Enrichment |
| 126 | `https://pypi.org/project/quran-unified/` | 6.3 | Reference |
| 127 | `https://pypi.org/project/widequran/` | 6.3 | Evaluate |
| 128 | `https://qul.tarteel.ai` | 3.4 | Enrichment |
| 129 | `https://quranenc.com` | 2.1 | Adopt |
| 130 | `https://quranenc.com/en/home` | 2.1 | Adopt |
| 131 | `https://quranenc.com/en/home#devs_api` | 2.1 | Adopt |
| 132 | `https://quran.gtaf.org/?utm_source=gtaf-website&utm_medium=apps&utm_campaign=default` | 13 | Reference |
| 133 | `https://quranicaudio.com` | 3.4 | Adapter |
| 134 | `https://rapidapi.com/Mattineex/api/islamic-utility-api` | 5 | Evaluate |
| 135 | `https://react-pdf-viewer.dev` | 8 | Reject until reachable |
| 136 | `https://reactrouter.com` | 7.1 | Reference |
| 137 | `https://readium.org` | 8 | Reference |
| 138 | `https://shopify.github.io/flash-list` | 9 | Reference |
| 139 | `https://sonner.emilkowal.ski` | 7.1 | Adopt (already used) |
| 140 | `https://stage.islamhouse.com/en` | 2.1 | Reject (staging) |
| 141 | `https://sunnah.com/developers` | 4.1 | Evaluate (key request) |
| 142 | `https://sunnahsource.org` | 3.5 | Evaluate (key) |
| 143 | `https://swr.vercel.app` | 9 | Reference |
| 144 | `https://tabler.io/icons` | 7.2 | Reference |
| 145 | `https://tailwindcss.com` | 7.1 | Adopt |
| 146 | `https://tanstack.com/query` | 9 | Adopt |
| 147 | `https://tanstack.com/virtual` | 9 | Adopt |
| 148 | `https://tanzil.net` | 3.4 | Reference |
| 149 | `https://ui.shadcn.com` | 7.1 | Adopt |
| 150 | `https://ummahapi.com/api/docs` | 5 | Adapter |
| 151 | `https://ummahapi.com/asma-ul-husna-api` | 5 | Adapter |
| 152 | `https://ummahapi.com/duas-api` | 5 | Adapter |
| 153 | `https://ummahapi.com/hadith-api` | 5 | Adapter |
| 154 | `https://ummahapi.com/hijri-calendar-api` | 5 | Adapter |
| 155 | `https://ummahapi.com/prayer-times-api` | 5 | Adapter |
| 156 | `https://ummahapi.com/qibla-api` | 5 | Adapter |
| 157 | `https://ummahapi.com/quran-api` | 5 | Adapter |
| 158 | `https://ummahapi.com/tafsir-api` | 5 | Adapter |
| 159 | `https://videojs.org` | 8 | Adopt |
| 160 | `https://vidstack.io` | 8 | Reject (deprecated) |
| 161 | `https://vite.dev` | 9 | Adopt |
| 162 | `https://vite-pwa-org.netlify.app` | 9 | Adopt |
| 163 | `https://wavesurfer.xyz` | 8 | Evaluate |
| 164 | `https://web.dev/measure` | 9 | Reference |
| 165 | `https://www.assemblyai.com` | 6.1 | Evaluate |
| 166 | `https://www.assemblyai.com/docs` | 6.1 | Evaluate |
| 167 | `https://www.behance.net/search/projects/islamic%20app%20ui` | 7.3 | Reference |
| 168 | `https://www.figma.com` | 7.3 | Reference |
| 169 | `https://www.figma.com/community` | 7.3 | Reference |
| 170 | `https://www.npmjs.com/package/@next/bundle-analyzer` | 9 | Reject (wrong stack) |
| 171 | `https://www.nutrient.io` | 8 | Reject (cost) |
| 172 | `https://www.radix-ui.com` | 7.1 | Adopt |
| 173 | `https://www.refactoringui.com` | 7.3 | Reference |

**Total: 173 URLs — 160 unique inputs after duplicates/malformed entries; all
accounted for.** The only entries not usable as supplied are the ones marked
**Reject**, each with a concrete reason.

---

## 16.1 Follow-up sources checked on 2026-12-05

These are the links supplied after the first 173-link audit. Each was checked
against the job it is supposed to do, not just for reachability.

| Source | Verdict | Live check / decision |
| --- | --- | --- |
| `https://api.quran.com/api/v4/verses/by_page/{1..604}` | **Adopt** | Verified page 1 (7 verses) and page 2 (5 verses, lines 3–8). Words include `text_uthmani`, `transliteration`, and `translation`; CORS is `*`. Now powers `/api/quran/pages/:page` and the Mushaf **Page** mode. |
| `https://api-docs.quran.foundation` | **Reference** | Official documentation for the same API and for OAuth-only endpoints. We use the public v4 read endpoints; no key is required for them. |
| `https://qul.tarteel.ai` | **Evaluate** | Best source for the 604 QCF per-page fonts and line layouts. Font licensing must be confirmed before self-hosting. Decision (Task N): the default printed page uses the KFGQPC vector artwork from `quran-svg` (see §3.4); QUL line data remains the Text fallback. |
| `https://github.com/quran/quran.com-frontend-next` | **Reference** | Open-source reference for page navigation, verse menus, and audio sync. Not vendored. |
| `https://github.com/quran/quran_android` | **Reference** | Reference for 604 page images and offline page storage. Images are exact but heavy and not searchable; text mode remains primary. |
| `https://github.com/Nodlik/StPageFlip` / `react-pageflip` | **Reference** | Book-turn animation. Deferred: the page layout and navigation are implemented without a new dependency, which keeps the bundle smaller and avoids touch/gesture conflicts. |
| `https://swiperjs.com` | **Reference** | Swipe navigation alternative. Not needed for the current page controls. |
| `https://github.com/emadjumaah/hadith` | **Enrichment** | Verified repository: 715,790 hadith, 577,024 linked isnad chains, 49,819 narrator biographies. The SQLite graph is ~1.6 GB (`hadith-kg.db`), so it cannot be imported in a serverless request; needs a one-off ETL into Postgres. The app's local 100-narrator DB remains the current runtime source. |
| `https://pypi.org/project/isnady/` | **Reference** | CLI/desktop, not a REST API. Its Taqrib narrator list (8,824 entries) is useful as an ETL input, not as a runtime dependency. |
| Sanadset 650K (`PMC9440281`) | **Enrichment** | CSV corpus with chains; licence and attribution must be recorded before import. |
| `https://dorar.net` / `dorar-hadith-api` | **Adapter** | Unofficial and rate-limited; useful for Arabic sharh/takhrij enrichment behind a cache, never as the sole grade authority. |
| `https://github.com/spa5k/tafsir_api` | **Adapter** | Static JSON tafsir editions; useful as an offline fallback. The app currently uses QuranEnc As-Sa'di and shows it verse by verse. |
| `https://api.quran-tafseer.com` | **Evaluate** | Arabic-only tafsir API; needs a licence/attribution check before production use. |
| `https://quranenc.com` | **Adopt** | Already the primary translation/tafsir source; Amharic `amharic_sadiq` was verified live and is exposed as `am.sadiq`. |
| `https://alquran.cloud/api` / `https://everyayah.com` / `https://mp3quran.net/api` | **Adapter** | Audio and text fallbacks. The app's reciter list is local; no key is required. |
| TTS: Azure, ElevenLabs, Google, Polly, `edge-tts`, Piper, XTTS-v2, Kokoro | **Evaluate** | None is wired into production. Any hadith TTS must first add verified diacritics (Mishkal/CAMeL) and keep the source text unchanged; generation would be labelled AI-assisted. |
| ASR: Whisper, faster-whisper, Deepgram, AssemblyAI, WhisperLive, Web Speech API | **Evaluate** | Browser Web Speech is already used for voice search. Server transcription is not wired; no audio upload or storage is enabled. |
| OCR: Tesseract, EasyOCR, PaddleOCR, Florence-2, cloud Vision, Kraken | **Evaluate** | No OCR pipeline is wired. Arabic manuscript scans need human verification before any text enters the corpus. |
| `https://ui.shadcn.com`, Radix, Tailwind, Lucide, Sonner, cmdk, Vaul | **Adopt** | Already the component foundation. No new UI dependency was added for the mushaf. |
| TanStack Query, TanStack Virtual, Dexie, Vite PWA | **Adopt / Evaluate** | Query is in use. Virtualisation and IndexedDB caching are planned for very long lists; the current lists are paginated. |

**What changed in the app as a result:** page-by-page Mushaf mode, real word
data for every ayah, verse-level As-Sa'di tafsir in the reader, and a corrected
isnad parser. **What did not change:** no 1.6 GB graph was committed, no font
was self-hosted without a licence check, and no TTS/OCR claim is presented as
verified.

---

## 17. Maintenance

1. Re-run the reachability and registry checks when a source is added to the
   runtime, and update the row.
2. Record the exact edition/version for any text source; never trust "latest".
3. Keep `docs/STATUS.md` in sync: a source being "useful" does not make a
   feature "Verified".
4. When a licence is unclear, treat the source as **Reference** until the
   maintainer confirms it in writing.
5. Link new sources from `README.md` → `/sources` only after they pass the
   licence and attribution check.
