# Sources & Attribution

Al-Muhandis is an independent study project. All Quran and hadith content is
attributed to the publisher or API that provides it. Original Arabic text is
displayed without alteration, and translation editions are shown together with
their publisher and version metadata.

> **AI disclaimer:** “AI-assisted answer. Not a fatwa. Verify with the cited sources.”
>
> AI-generated or AI-assisted text is labelled in the interface. It is not a
> scholarly verdict, not a fatwa, and not an official publication of any of the
> sources listed below.

## Quran

| Content | Edition | Publisher / platform | Version |
| --- | --- | --- | --- |
| Arabic text + English translation | English Translation – Noor International Center (`english_saheeh`) | Noor International Center, distributed via QuranEnc | 1.1.2 |
| Arabic text + Amharic translation | Amharic Translation – Muhammad Sadiq (`amharic_sadiq`) | Muhammad Sadiq, distributed via QuranEnc | 1.1.2 |
| Arabic tafsir | As-Sa'di Tafsir (`arabic_saadi`) | QuranEnc | 1.0.0 |

- QuranEnc API: <https://quranenc.com/en/home/api>
- The Arabic text and the translation come from the same QuranEnc edition, so
  verse numbering stays aligned.
- Juz numbers are derived from standard 30-juz boundaries because QuranEnc does
  not expose juz/page metadata. Mushaf page numbers are left unset (`0`).
- The English tafsir option is an **AI-assisted rendering of the official Arabic
  As-Sa'di text**. It is clearly labelled and is *not* an official QuranEnc
  edition.
- AI tafsir synthesis, when shown, is labelled as AI-assisted.

### Bundled demo subset (live, no database)

The live demo serves a bounded, committed snapshot generated from the same
official APIs, not hand-copied text:

| Content | Source | Coverage in the demo |
| --- | --- | --- |
| Surah metadata | QuranEnc `english_saheeh` | all 114 surahs |
| Arabic text + English translation | QuranEnc `english_saheeh` (Noor International Center v1.1.2) | 9 surahs / 178 ayahs (1, 2, 18, 36, 55, 67, 112, 113, 114) |
| Curated hadith | HadeethEnc | 11 records |

`/api/status` publishes this coverage and the source metadata at runtime. A surah
outside the snapshot returns an explicit `demo_subset_limited` 404 rather than
pretending to be empty. Regenerate with
`pnpm --filter @workspace/scripts run build-demo-snapshot`.

## Hadith

### HadeethEnc — curated authenticated collection

- Site: <https://hadeethenc.com/en/api>
- Used for the curated HadeethEnc browser, including category lists, the
  original Arabic, English translation, grade, attribution, and explanation.
- Each entry links back to its HadeethEnc record. Grade and attribution text is
  preserved as published.

### Fawaz Ahmed Hadith API — full canonical collections

- Mirror: <https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/>
- Used for the complete numbering of the major collections (Bukhari, Muslim,
  Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah, Malik, Nawawi 40, Qudsi).
- **Disclosure:** no official API currently provides complete, canonical
  Bukhari/Muslim numbering, so this mirror is used for full-collection
  navigation. HadeethEnc remains the official curated source for the entries it
  publishes. Where a collection is not available on the mirror (for example
  Musnad Ahmad), the reader shows chapter navigation only.

## Further reading — IslamHouse

- Site: <https://islamhouse.com>
- API v3: <https://api3.islamhouse.com/v3/>
- Used on the Sources & Credits page for official books and articles.
- **IslamHouse does not endorse this application.** Its name appears only as a
  source credit. No ISBN, exclusive rights, partnership, or paid placement is
  claimed.

## AI

AI features use an OpenAI-compatible integration. Answers are grounded in the
retrieval corpus and cite their sources. AI output is labelled and is never
presented as a fatwa, an official ruling, or the words of a publisher.

Planned/optional providers, all called server-side only:

- **NVIDIA NIM** — Nemotron chat, embedding, rerank, and safety models through
  OpenAI-compatible endpoints. See `docs/NVIDIA.md` for verified model IDs,
  endpoints, and licences.
- **Google Gemini** — used as a fallback chat provider when configured.

Keys live only in the server environment (Vercel), never in the browser bundle
or the repository. When no provider is configured, `/api/ai/chat` returns a
plain `503 ai_unavailable` instead of inventing an answer.

Retrieval uses PostgreSQL full-text search and the open-source
[pgvector](https://github.com/pgvector/pgvector) extension. Automation workflows
are built with [n8n](https://github.com/n8n-io/n8n). No publisher listed here
endorses or sponsors this project.

For the full evaluation of every API, dataset, library, and design resource
that was considered — with licences, live-check results, and integration
paths — see [`docs/SOURCES-CATALOG.md`](./docs/SOURCES-CATALOG.md).

## Corrections and takedown

If you are a publisher, translator, or rights holder and want a credit changed
or content removed, open an issue at
<https://github.com/Hayredin950/Al-Muhandis/issues>. We will update or remove
the content promptly.
