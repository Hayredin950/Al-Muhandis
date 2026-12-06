# Al-Muhandis — Master Plan

Version 1 · 5 December 2026 · Companion to the document Islamic App Resources (categorized). Items marked (verify) come from general knowledge: confirm the endpoint, licence and quality before building on them.

## 1. The project in one minute

Al-Muhandis is an independent Quran and hadith study platform for people who want to see where knowledge comes from. For every hadith it shows who said it, when, why, who carried it, how reliable each narrator is and what scholars ruled. For every ayah it shows the revelation context, how the Companions and later scholars understood it, several tafsirs, word-by-word meaning and linked hadith. Search works by meaning, returns several cited answers, and AI only summarises what was retrieved. It never issues a fatwa.

What sets it apart:

- Narrators form a navigable web (teachers, students, critics), not a flat list.
- Every statement is cited, graded and tied to a named edition.
- Scholarly text comes first; AI is a labelled fallback.
- It reads and listens: synced reciters, readers, voice tracking, image search.

Live: https://al-muhandis.vercel.app/ · Repo: https://github.com/Hayredin950/Al-Muhandis

## 2. Where we are today

**Verified** (per docs/STATUS.md): Vercel auto-deploy from main; API as Vercel functions; Neon Postgres with 6,236 ayahs and 36,472 hadiths; search; mushaf page mode (Quran.com); word-by-word and As-Sa'di tafsir; isnad parser; admin lock; live NVIDIA chat; provider fallback logic (mocked tests); brand and OG assets.

**Blocked or unverified:** RAG vector index (needs an embeddings key), live Gemini fallback, Clerk sign-in flow, bookmarks and journal persistence.

**Gaps against the vision:** only about 15 narrators in the database; no isnad tree; sharh mostly AI; no word-level audio sync; no readers (TTS); no voice or image search; no recitation tracking; no document or media library.

## 3. Principles

1. **Evidence first.** Every claim links to a source, edition and grade.
2. **Original text is never altered.** Arabic is normalised only for search.
3. **AI assists, never rules.** AI text is labelled, cited, and carries the exact line: AI-assisted answer. Not a fatwa. Verify with the cited sources.
4. **Non-AI first.** Published scholarly text is the default; AI fills gaps and says so.
5. **Human voice for the Quran.** Quran audio is always a human reciter. Synthetic voices are used only for hadith, sharh and translations, and are labelled.
6. **Attribute everything.** No claim of endorsement, partnership, ISBN or exclusivity.
7. **Verified or labelled.** Every feature is Verified, Demo or Blocked in docs/STATUS.md.
8. **Fast and graceful.** Works without the database or AI, with clear empty states.

## 4. Target architecture

**Content layer.** Postgres (Neon) with pgvector holds Quran, hadith, tafsir, sharh, library metadata and the narrator graph. Files (PDF, EPUB, audio, video, generated TTS) live in object storage (Cloudflare R2 or Vercel Blob (verify)).

**Services.** The Express API runs as Vercel functions for reads, search and CRUD. A separate worker service handles heavy jobs off the request path: embeddings, speech-to-text, TTS generation, OCR, indexing. n8n schedules syncs (IslamHouse version checks, graph refresh).

**AI layer.** Provider registry (NVIDIA primary, Gemini fallback) with retries and circuit breaker. Retrieval modes light, long, graph and auto, chosen by a deterministic router (no model call). A reranker sits after hybrid retrieval.

**Client.** The Vite React SPA, RTL-first, installable as a PWA, with every module lazy-loaded. Graphs use React Flow with an ELK or dagre layered layout.

**Scale decision.** The hadith-kg databases are about 1.6 GB (graph) and 2.9 GB (app). Do not copy them wholesale into a small Postgres plan. Phase 1 starts with a spike: import only narrators, chain links, criticism and meaning groups; measure the size; then choose between a larger Postgres plan or a read-only SQLite/libSQL service behind the API.

**Embeddings.** The docs disagree today (1536 vs 2048 dimensions; hadith-kg uses Gemini at 768). Pick one model for production, benchmark it on Arabic, and record it in docs/RAG.md.

## 5. Data sources and how each is used

### 5.1 Text and translations

- **QuranEnc** (IslamHouse family): official Arabic, English (english\_saheeh), Amharic (amharic\_sadiq), As-Sa'di tafsir. Source of record; credit on every page.
- **HadeethEnc:** curated hadith with grade, explanation and many languages. First choice for explanations.
- **IslamHouse and dev.islamiccontent.org:** books, articles, audio, video, plus an MCP server and TypeScript SDK. Feeds the library and RAG through our adapter. Get rehosting terms in writing.
- **fawazahmed0/hadith-api:** full numbering for the major collections, many languages. Numbering backbone (already used).
- **Quran.com API** (docs at api-docs.quran.foundation): pages, words, translations, tafsirs, audio. Some endpoints may now need credentials (verify).
- **QUL by Tarteel** (qul.tarteel.ai): mushaf layouts, page fonts, word data, tafsir and timing downloads. Check licence for the 604 page fonts.
- **Quranic Arabic Corpus** (corpus.quran.com): morphology and roots (verify licence). **Al Quran Cloud, Tanzil:** alternates and text cross-checks.

### 5.2 Narrators, chains, criticism

- **emadjumaah/hadith and dataset emadjumaah/hadith-kg** (CC-BY-4.0): 715,790 hadith, 577,024 chains, 49,819 narrator biographies with generation and grading, 127,863 jarh wa ta'dil statements by 1,015 critics, 20,745 meaning groups, a 54,862-node topic tree, Quran quotes as text offsets. Backbone of the narrator web and meaning-level search. Caveat: the raw 2017 source dump is not distributed, so confirm the provenance of the underlying data before launch, and credit the author.
- **isnady:** Taqrib al-Tahdhib (8,824 narrators) and al-Najashi's Rijal. Cross-check gradings.
- **Sanadset 650K** (PMC9440281): chain dataset for validation.

### 5.3 Tafsir and sharh

- **spa5k/tafsir\_api:** many tafsirs as static JSON, including Ibn Kathir. Tafsir tabs. Also Quran Tafseer API and the WideQuran SDK.
- **Dorar.net** and wrappers (AhmedElTabarani/dorar-hadith-api): sharh, takhrij, grades. Unofficial; cache, credit, and ask permission (verify terms).
- **Sunnah.com API** (key required): Arabic/English text and grades.
- **Classical sharh and asbab texts** (Fath al-Bari, Nawawi on Muslim, al-Wahidi, al-Suyuti) from open text corpora such as OpenITI, Shamela or Turath exports. Licence per book (verify).

### 5.4 Audio, speech, vision

- **Reciters:** everyayah.com (ayah-level MP3), Quranic Audio, MP3Quran API, Quran.com audio (verse segments with word timings for some reciters (verify)).
- **Speech to text:** Whisper and faster-whisper; tarteel-ai/whisper-base-ar-quran for Quran; WhisperLive or whisper\_streaming for live use.
- **Text to speech:** Azure Arabic neural voices (ar-SA) and Amharic (am-ET) (verify), edge-tts, ElevenLabs, Piper offline. Add diacritics first with Mishkal or CAMeL Tools.
- **OCR and vision:** Gemini or NVIDIA vision models, Tesseract, EasyOCR, PaddleOCR, Kraken for manuscripts.

### 5.5 Extras

Aladhan prayer times (already used), UmmahAPI and API\_ISLAM (duas, azkar, 99 Names, zakat, Qibla, Hijri) for a later daily-life tab.

## 6. Feature modules

### A. Narrator web and isnad tree (the core)

**User sees:** a chain drawn as a branching tree: Prophet, Companions, generations, book authors. Edge thickness is the number of routes. Sound and weak links differ by colour and a text badge. The pivot narrator (madar) is marked. Tap a node: a dialog with name, kunya, generation, death year, grade and a two-line bio, plus Full profile, Teachers, Students, Hadith. On mobile the dialog is a bottom sheet.

**Narrator page:** Biography · Jarh wa ta'dil (statements grouped by critic with verdict) · Teacher and student network · Hadith narrated · Books and further reading (library items).

**Built from:** hadith-kg tables mapped to our hadith by collection and number, with a matn-text fallback. React Flow plus ELK layered layout; collapse branches over about 200 nodes; keyboard accessible.

**Done when:** Bukhari 1 renders its full tree; the top 1,000 narrators have pages; every grade shows who graded; tests cover the ID mapping.

### B. Hadith page

Sections: Arabic text · Translations · Grade and takhrij (grader named) · Chain tree · Context (who, when, why, sabab al-wurud, taken from sharh and labelled) · Sharh (non-AI first, AI only as a labelled fallback) · Related (all routes of the same meaning) · Quran links · Ruling (madhhab named where they differ) · How hadith were preserved (reviewed article) · Listen.

### C. Quran reader

**Modes:** Mushaf (604 pages, page fonts) · Ayah by ayah (GTAF-style cards) · Word by word · Study.

**Tap an ayah:** a sheet with Translation · Tafsir tabs (Sa'di, Ibn Kathir, Jalalayn, Muyassar, Qurtubi, Tabari where available) · Related ayat · Linked hadith · Context.

**Context tab:** asbab al-nuzul, reports of Companions and Tabi'in as quoted in tafsir, the Prophet's reactions where narrated (through linked hadith). Reviewed articles cover revelation, collection (Abu Bakr, Uthman) and preservation (qira'at, rasm).

**Related ayat:** three signals: tafsir cross-references, ayah-to-ayah embedding similarity, curated topics. Linked hadith come from hadith-kg Quran quotes and our ayah\_hadith\_links.

### D. Audio, reciters and sync

Reciter picker (Quran.com and MP3Quran lists); player with speed, repeat and A-B loop, Media Session lock-screen controls. Word highlight uses published word timings. If a reciter has none, generate them offline with forced alignment (WhisperX or aeneas (verify)) and store in ayah\_word\_timings. Fall back to ayah-level highlight. Hover or tap a word for translation and root. Auto-scroll follows the recitation.

### E. Readers

Hadith Arabic (diacritised text), sharh and translations are read by TTS, generated lazily, cached in object storage, labelled synthetic. Quran is never read by TTS. One voice per language, with an Amharic voice if quality passes review.

### F. Search

Pipeline: normalise Arabic query, route (light, long, graph), hybrid vector plus full-text with reciprocal rank fusion, rerank, group by type (Quran, hadith, tafsir, sharh, library). Hadith are collapsed by meaning group so one matn shows once with all its routes; this gives several distinct answers per question. An AI summary then answers from retrieved passages only, with numbered citations, states each hadith's grade, and redirects personal rulings to a qualified scholar.

**Voice search:** browser Web Speech API first (quick win), Whisper for Arabic Quran. **Image search:** upload, OCR through a vision model with Tesseract fallback, clean the text, test for an exact Quran match first, then search.

### G. Recitation tracking

**Follow-along:** live microphone, streaming Quran-tuned Whisper, match against the expected text with edit distance in a sliding window, highlight the current word and ayah. **Check mode:** mark skipped, extra and wrong words. Audio is not stored by default. v1 covers words only; tajweed rules come later. It supports practice and is not a replacement for a teacher. Run on the worker service; consider on-device models later (verify). Accuracy targets are set after measuring on a labelled test set.

### H. Library and media

Documents (PDF, EPUB, Markdown), audio and video for khutbah, dawah, lectures and books. Upload is editor-only at first. Each item carries title, author or scholar, language, topic, source, licence and a link to the original. Viewers: react-pdf, epub.js, a Markdown renderer, Vidstack with hls.js, WaveSurfer. Lectures get Whisper transcripts so they are searchable and citable with timestamps. Only content whose licence allows it enters the AI index.

### I. Platform

Clerk auth; bookmarks, notes and journal; editorial admin panel; Arabic, English and Amharic interface (RTL-first); PWA with offline Quran and saved items; accessibility checks; privacy-minimal analytics; prayer times widget.

### J. Madhhabs and comparative fiqh

**Why.** Fiqh questions are where people most need to see that qualified scholarship differs, and where the app is most tempted to invent an answer. A sourced madhhab module replaces the unsourced AI fiqh panel with published text. It is an editorial project measured in years, so it ships as a coverage-tracked learning path, never as “every masalah answered”.

**User sees.** A learning path from foundations to masalah pages:

0. **Foundations** — what a madhhab is; why scholars differ (sources, usul, transmission, region); how the schools formed.
1. **History** — founders, students and key scholars; spread by region; relations between schools; the lost schools (Awza'i, Thawri, Laythi, Zahiri, Jariri) and why they faded.
2. **The four schools** — Hanafi, Maliki, Shafi'i, Hanbali, each with its core texts and principles.
3. **Fiqh tracks** — beginner (purity, prayer, fasting, zakat, hajj), intermediate (transactions, family), advanced (usul al-fiqh, qawa'id fiqhiyya, maqasid).
4. **Masalah pages** — one per question: the question, then points of agreement, then a ruling per school side by side.

**Masalah page.** The question, the agreed points, then each school's ruling. Every ruling carries its evidence (ayah, hadith with grade, Companion report, ijma', qiyas), its source (book, chapter, page), and the reason for the difference (*sabab al-ikhtilaf*). A **My madhhab** setting shows the chosen school first without hiding the others. The app never declares one view correct and links to **ask a qualified scholar**.

**Built from (verify licence and edition before ingestion).**

- **Bidat al-Mujtahid** (Ibn Rushd) — the skeleton, because it explains why the schools differ.
- **Mukhtasars:** al-Quduri (Hanafi), Risalat Ibn Abi Zayd (Maliki), Minhaj al-Talibin (Shafi'i), Umdat al-Fiqh (Hanbali).
- **Deeper comparison:** al-Mughni (Hanbali) and al-Majmu' (Shafi'i).
- **al-Mawsu'a al-Fiqhiyya** (Kuwait) — large comparative-fiqh encyclopedia; Dorar may host a copy (verify).
- **IslamHouse and HadeethEnc** — fiqh books and hadith explanations.
- **Open Arabic texts:** OpenITI or Shamela for classical texts.
- Modern English translations are usually copyrighted: link out or obtain permission.

**Data model additions.** `madhhabs`, `madhhab_works`, `fiqh_tracks`, `fiqh_topics`, `masail`, `masala_positions`, `masala_evidence`, `ikhtilaf_reasons`, `masala_reviews`, `coverage_snapshots`. Every row stores source, edition, version, licence, citation and `is_ai`. An unreviewed row is labelled Demo/Unreviewed, never authoritative.

**Coverage, not estimates.** Coverage per track = reviewed masail with at least two school positions and cited evidence ÷ the published target catalogue. Start at 0% and show the real number. Never publish an estimated total.

**Cross-links.** Each hadith page gets “Used in these masail”; ayat al-ahkam link to their masail; chains, grades and narrators feed each masalah's evidence section.

**AI role.** Retrieval and summary over fiqh text it actually retrieved, with numbered citations. It writes no new rulings. If nothing sourced matches, the answer is “No sourced answer; ask a scholar.”

**School scope.** Phase 1 is the four Sunni schools. The Zaydi, Ja'fari and Ibadi schools are real traditions; if included, each gets its own sources, its own scholars and the same neutral layout in a later opt-in phase, with no correctness claim. “Ahl al-Hadith”/Salafi approaches are noted as a methodological position, presented the same way.

**Review gate.** Every masalah needs a named qualified second reviewer and a review date before it moves from Demo/Unreviewed to Verified. This is the slowest and most important step.

**Done when.** The foundations and history articles are reviewed and cited; the four school pages exist; the first 20 worship masail are reviewed with per-school evidence and reasons; coverage renders from data; **My madhhab** reorders without hiding; and AI returns “No sourced answer” when retrieval finds nothing.

## 7. Data model additions

- narrators, narrator\_links (teacher to student), aqwal (jarh wa ta'dil), critics, tabaqat, chains, chain\_links, meaning\_groups
- asbab\_nuzul, ayah\_related, ayah\_hadith\_links (extended)
- sharh (per hadith, source, book and page, is\_ai flag), tafsir\_entries (per ayah per source)
- ayah\_word\_timings (reciter, ayah, word, start, end)
- tts\_cache (text hash, voice, file)
- library\_items, media\_assets, transcripts (with timestamps)
- search\_feedback, eval\_questions
- madhhabs, madhhab\_works, fiqh\_tracks, fiqh\_topics, masail, masala\_positions, masala\_evidence, ikhtilaf\_reasons, masala\_reviews, coverage\_snapshots

Rule: every content row stores source, edition, version, licence and is\_ai.

## 8. Trust, AI and quality

- Citations are mandatory on AI surfaces; a citation digest is returned when no model is available.
- No LLM in routing. Cache embeddings and retrieval. Provider chain with retries and a circuit breaker.
- Evaluation set of 100 to 200 real questions with expected references; track recall@k, citation precision and faithfulness; run it in CI.
- Any change to Quran or hadith text, grading or attribution needs a second reviewer with domain knowledge. This is the one area where moving fast is forbidden.
- Takedown and correction channel stays public (GitHub issues, email).

## 9. Performance and UX

- Static shell first; every module lazy-loaded; TanStack Query caching; virtualised long lists; skeleton loaders; prefetch the next page or surah.
- Offline Quran text in IndexedDB (Dexie); font-display swap; WebP or AVIF images.
- Cap graph size and collapse by default; precompute chains and trees where possible.
- Heavy work (embedding, ASR, TTS, OCR) never runs in a request; use the worker and cache results.
- Measure with Lighthouse and the bundle analyzer on every release.

## 10. Roadmap

### Phase 0 — Housekeeping (about 1 week)

- Fix stale docs (static-only deploy text, OpenAI references, old hadith counts, tafsir ID names).
- Reword the commit labelled initial commit on a branch (git rebase -i --root); force-push only with approval, since main auto-deploys.
- Run the live Gemini drill; run rag-index with an embeddings key; fix one embedding model; verify Clerk sign-in.
- Send the IslamHouse reply drafted in docs/PARTNERSHIP.md; rotate any key ever pasted into chat.
- Build the first 100-question evaluation set. **Exit:** these rows are Verified in docs/STATUS.md.

### Phase 1 — Narrator web and isnad tree (3 to 4 weeks)

Spike and licence check on hadith-kg; import subset; ID mapping; narrator API; chain tree; narrator dialog and page; chain verdict panel (defects such as tadlis and inqita'). **Exit:** Module A done-when list passes.

### Phase 2 — Complete hadith page (2 to 3 weeks)

Sharh sources and ingestion with book and page references; context section; meaning-group Related tab; Quran links from hadith-kg offsets; ruling section with madhhab named.

### Phase 3 — Quran reader and context (3 weeks)

Four modes; tap-ayah sheet; more tafsirs; asbab ingestion; related ayat; page-font licence decision.

### Phase 4 — Audio and readers (2 to 3 weeks)

Reciter picker; word timings and highlight; TTS generation and cache; Media Session.

### Phase 5 — Search upgrade, voice, image (3 weeks)

Grouped multi-answer results; reranker; evaluation gate; Web Speech and Whisper voice search; OCR image search.

### Phase 6 — Recitation tracking (4 to 6 weeks, highest risk)

Live ASR on the worker; follow-along; check mode; test set and accuracy report.

### Phase 7 — Library and media (3 weeks)

Upload and moderation; viewers; transcripts; licence flags; IslamHouse content integration.

### Phase 8 — Launch and growth

PWA polish, i18n review, accessibility audit, store listing decision, partner badge only after the listing is live.

### Phase 9 — Madhhabs and comparative fiqh (editorial, multi-year, parallel)

Start once the hadith and Quran evidence surfaces are stable. Phase 9a: foundations and history articles from reviewed sources. Phase 9b: the four school pages and the first 20 worship masail from Bidayat al-Mujtahid plus the four mukhtasars. Phase 9c: remaining worship, transactions and family. Phase 9d: usul, qawa'id and maqasid. Phase 9e: AI retrieval over the reviewed fiqh corpus only. Each masalah is Verified only after a named second reviewer signs it off; coverage is a measured percentage, never an estimate.

Phases 3 and 4 can run in parallel with 1 and 2 when a second contributor joins.

## 11. Licensing and partnerships

- IslamHouse family: content is free with source credit. Reply to the invitation, ask for written confirmation of our use (including AI retrieval) and for the stable status of their MCP server and SDK. No payment, exclusivity or endorsement claims.
- hadith-kg: CC-BY-4.0; credit the author and verify upstream provenance.
- Dorar, classical texts, page fonts, Quranic Arabic Corpus: licence check recorded in docs/SOURCES.md before use.
- Keep Sources and Credits page and attribution lines current for every new source.

## 12. How the team works

The repo is the memory. Start with pnpm session:brief; take work with pnpm task claim; one task, one branch, one claim; checkpoint before stopping; CI must be green; a feature is Done only with a docs/STATUS.md evidence row. New asks go to USER-ASKS.md and TASKS.md. Never commit secrets or .env.

## 13. Risks and mitigations

- **Data provenance (hadith-kg):** verify upstream, keep attribution, keep a fallback to current sources.
- **Database size and cost:** import a subset; measure; choose plan or read-only service.
- **Unofficial APIs (Dorar, Quran.com) change or limit use:** adapters, caching, permission, fallbacks.
- **AI errors on religious content:** retrieval-only answers, citations, grades, disclaimers, review queue, evaluation gate.
- **Recitation tracking accuracy:** staged rollout, honest labelling, test set before launch.
- **Scope creep:** ship phases in order; every phase has an exit test.
- **Single maintainer:** the claim and checkpoint workflow keeps handoff cheap.

## 14. Short answers for anyone who asks

- **What is it?** A Quran and hadith study platform that shows sources, chains, narrators and rulings with citations.
- **Is it a fatwa app?** No. AI is labelled and never gives rulings.
- **Where does the content come from?** QuranEnc, HadeethEnc, IslamHouse, fawazahmed0, Quran.com, hadith-kg and classical texts, all credited.
- **Is it endorsed by those publishers?** No, and it never says so.
- **What is built?** Reader, hadith browser, search, RAG, mushaf mode, tafsir, isnad parser, AI chat.
- **What is next?** The narrator web, then the complete hadith and Quran study pages, synced audio, voice and image search, recitation tracking and the library.

## 15. Next ten actions

1. Send the IslamHouse reply.
2. Rotate any exposed keys.
3. Run rag-index with embeddings and choose one embedding model.
4. Run the Gemini fallback drill and the Clerk sign-in check.
5. Fix the stale docs.
6. Reword the initial commit on a branch.
7. Download hadith-kg and run the size and licence spike.
8. Write the 100-question evaluation set.
9. Add the Phase 1 to 7 tasks to TASKS.md with acceptance criteria.
10. Pick the first narrator-tree test case (Bukhari 1) and build it end to end.
