# Islamic science — a source map for Al-Muhandis

This document is the research foundation for the content layer: **T-004** (hadith
science), **T-005** (Quran preservation and revelation), and **T-006** (fiqh and
the madhhabs). It is written so the project can build accurate data models and
UI without inventing history, chains, or grades.

It is a **map of the sources**, not a fatwa and not a substitute for a scholar.

---

## 0. How to read this document

Every claim is labelled:

- **[Established]** — widely documented in the primary literature and standard
  reference works.
- **[Differed]** — scholars genuinely disagree; the app must show the positions,
  not flatten them.
- **[Design]** — a product decision, not a religious ruling.
- **[Verify]** — needs a page-level or edition-level check before it is shipped
  as a fact.

**Citation policy**

- Hadith numbers confirmed on `sunnah.com` on 2026-12-05: **Bukhari 660, 4986,
  4987; Muslim 1031a**. These are safe to display with their collection and
  number.
- Other hadith references are given by **collection + book/chapter** unless a
  number is verified. Edition numbering differs; never present one edition's
  number as universal.
- Classical works are cited by **author + title** (and chapter where useful).
  Page numbers are deliberately avoided until the edition is fixed.
- Quran references are by **surah:ayah**.
- Anything that cannot be sourced stays out of the UI, or is marked
  **unverified**.

**Why this matters for the product:** `docs/STATUS.md` requires every
user-visible claim to map to a test, a live check, or a cited source. This file
is the cited-source layer for the Islamic content.

---

# Part 1 — The Quran

## 1.1 Revelation (al-wahy)

**[Established]** Muslims hold that the Quran is the word of Allah revealed to
the Prophet Muhammad ﷺ through the Angel Jibril over roughly twenty-three years.
The Quran describes three modes of revelation in **42:51**: direct revelation,
speech from behind a veil, and a messenger sent by Allah's permission.

Key anchors:

- **96:1–5** — the first revelation, “Read in the name of your Lord…”. The
  report of the first encounter in the cave of Hira is in **Bukhari, Kitab
  Bad' al-Wahy** (the opening reports of the collection). **[Established]**
- **15:9** — “Indeed, it is We who sent down the Quran and indeed, We will be
  its guardian.”
- **75:17–18** — “Indeed, upon Us is its collection and its recitation.”
- **80:11–16** — the Quran is on honoured pages, in the hands of noble scribes.
- **16:44** — the Prophet is to explain what was revealed.

**[Established]** The revelation was both memorised and written during the
Prophet's lifetime. He had scribes; the reports name Zayd ibn Thabit, Ali ibn
Abi Talib, Mu'awiya, and others. Materials included palm stalks, thin white
stones, and shoulder blades (see **Bukhari 4986**).

**[Differed]** The exact chronology and the classification of every passage as
Makkan or Madinan is a scholarly exercise, not a single revealed list. The app
should present the classification with its source, not as revelation itself.

## 1.2 Occasions of revelation (asbab al-nuzul)

**[Established]** Some verses were revealed in response to an event, a question,
or a dispute. The classical source is **al-Wahidi, Asbab al-Nuzul**; later works
include **al-Suyuti, Lubab al-Nuqul fi Asbab al-Nuzul** and the relevant sections
of **Ibn Kathir** and **al-Tabari**.

**[Design]** For each ayah the reader should be able to see:

- the occasion, if one is recorded;
- who narrated the occasion;
- the source (tafsir edition, chapter);
- a clear “not recorded” state rather than silence that looks like “none”.

**[Differed]** Not every verse has a recorded occasion; reports can be weak or
conflicting. The app must show the report's chain/grade status where available,
or label it as an ungraded report.

## 1.3 Preservation and compilation

### During the Prophet's life

**[Established]** The Quran was preserved in two parallel channels: memorisation
in the chests of the Companions, and writing by the scribes. The Prophet recited
and reviewed the Quran annually with Jibril, and twice in his final year
(reported in the hadith literature; **[Verify]** the exact number and wording
against the edition you ship).

### Abu Bakr's compilation

**[Established]** After heavy casualties among the reciters at the Battle of
Yamama (12 AH), Umar ibn al-Khattab urged Abu Bakr to collect the Quran into one
written collection. Zayd ibn Thabit did so, gathering from written fragments and
from memorisers, and the sheets (suhuf) remained with Abu Bakr, then Umar, then
Hafsa bint Umar.

Primary evidence: **Bukhari 4986** (verified). The report is explicit that the
collection followed written fragments *and* the memories of men, and that Zayd
was careful about verification.

### Uthman's standardisation

**[Established]** Under Uthman (around 25–30 AH), reports of recitation
differences in the provinces led to a standard written copy. Uthman borrowed
Hafsa's sheets, had Zaid ibn Thabit and three Qurayshi scribes copy them, returned
the sheets, and sent one copy to each major province. Other written materials
were destroyed to end the disputes.

Primary evidence: **Bukhari 4987** (verified).

**[Differed]** The precise number of copies, where each was sent, and which
manuscripts survive today are studied in the manuscripts literature. The app
should not assert a number without an edition citation.

### The seven ahruf and the qira'at

**[Established]** The Prophet is reported to have said the Quran was revealed in
**seven ahruf** (al-Bukhari, Kitab Fada'il al-Qur'an). **[Differed]** What the
ahruf are is debated: dialects, recitational variants, or meanings. The ten
canonical **qira'at** (readings) are a later, technical discipline.

Standard references:

- **Ibn al-Jazari, al-Nashr fi al-Qira'at al-'Ashr**
- **al-Shatibi, Hirz al-Amani wa Wajh al-Tahani**
- **al-Suyuti, al-Itqan fi 'Ulum al-Quran**

**[Design]** Store the **qira'ah** and the **rasm/edition** next to every text.
Never silently mix readings. If the app displays only Hafs 'an 'Asim (the common
digital text), say so.

### The Cairo edition and modern texts

**[Established]** The 1924 Cairo (Amiriyya) edition standardised the rasm and is
the basis of most modern printed and digital Qurans. QuranEnc, Tanzil, and
quran.com inherit this tradition with their own metadata.

**[Design]** Treat the QuranEnc edition key (for example `english_saheeh`,
Noor International Center v1.1.2) as the identity of a translation. Keep the
Arabic rasm and the translation as separate fields.

## 1.4 Tafsir

**[Established]** Tafsir is traditionally divided into:

1. **Tafsir bi'l-ma'thur** — Quran by Quran, then by Sunnah, then by the
   Companions and Successors. Examples: **al-Tabari, Jami' al-Bayan**;
   **Ibn Kathir, Tafsir al-Quran al-'Azim**; **al-Baghawi, Ma'alim al-Tanzil**;
   **al-Sa'di, Taysir al-Karim al-Rahman**.
2. **Tafsir bi'l-ra'y** — reasoning and language, with strict conditions.
   Examples: **al-Zamakhshari, al-Kashshaf**; **al-Razi, Mafatih al-Ghayb**;
   **al-Baydawi, Anwar al-Tanzil**.
3. **Specialised tafsir** — legal verses (**al-Jassas, Ahkam al-Quran**;
   **Ibn al-Arabi, Ahkam al-Quran**), grammar, qira'at, and thematic works.

**[Differed]** The boundary between acceptable reason-based tafsir and
speculation is itself debated. The app should attribute each view and avoid
presenting one tafsir as the only meaning.

**[Design]** Use licensed published editions (QuranEnc provides Arabic tafsir
such as al-Sa'di). AI-generated English explanation is labelled
“AI-assisted” and linked to the Arabic source. The disclaimer is mandatory:
**“AI-assisted answer. Not a fatwa. Verify with the cited sources.”**

---

# Part 2 — Hadith: structure and terminology

## 2.1 Isnad and matn

**[Established]** A hadith has two parts:

- **Isnad** (chain): the sequence of narrators who transmitted it.
- **Matn** (text): the content itself.

The isnad is the distinguishing tool of this community. The early scholars
treated it as part of the religion. In the introduction of **Sahih Muslim**,
Muhammad ibn Sirin is reported to have said: “Indeed this knowledge is religion,
so look from whom you take your religion.” **[Established]** (cite the
introduction, not a verse).

Other transmitted material:

- **Athar** — a report from a Companion or Successor, not the Prophet.
- **Hadith qudsi** — a report in which the Prophet relates words from Allah,
  distinct from the Quran.
- **Hadith marfu'** — attributed to the Prophet; **mawquf** — to a Companion;
  **maqtu'** — to a Successor.

## 2.2 Transmission wording

**[Established]** The exact wording matters:

- `haddathana` / `haddathani` — “he narrated to us/me”.
- `akhbarana` / `akhbarani` — “he informed us/me”.
- `'an` — “from”, which may imply direct hearing or not.
- `an` with a gap is **'an'anah**; if a mudallis uses it, it needs
  clarification.
- `sami'tu` — “I heard”.
- `qala` — “he said”, weaker for connection unless context clarifies.

**[Design]** Store the transmission wording per link, not just “narrated by”.
The wording is evidence for connection and for detecting **tadlis**.

## 2.3 Classification by number of chains

| Term | Meaning | Notes |
| --- | --- | --- |
| **Mutawatir** | Transmitted by so many chains at every level that collusion is inconceivable | Few hadith meet the full conditions; do not overuse the label. |
| **Ahad** | Any report not mutawatir | The majority of the corpus. |
| **Mashhur** | At least three chains at a level | Not identical to “famous” in a casual sense. |
| **'Aziz** | At least two chains at a level | |
| **Gharib** | A single chain at some level | Can be **gharib mutlaq** or **gharib nisbi**. |

**[Differed]** The exact thresholds and whether a report is mutawatir are
scholarly judgements. The app should cite the grader.

## 2.4 Classification by authenticity

**[Established]** The five conditions of a **sahih** hadith (Ibn al-Salah,
**Muqaddimah fi 'Ulum al-Hadith**; Ibn Hajar, **Nuzhat al-Nazar**):

1. **Ittisal al-sanad** — the chain is connected.
2. **'Adalah** — each narrator is morally reliable.
3. **Dabt** — each narrator has accurate memory/recording.
4. **No shudhudh** — it does not contradict a stronger report.
5. **No 'illah** — it has no hidden defect.

Then:

- **Hasan** — a lesser degree of precision, or supported by another chain
  (**hasan li-ghayrihi**).
- **Sahih li-ghayrihi** — a hasan report raised by corroboration.
- **Da'if** — fails one or more conditions; many sub-grades.
- **Mawdu'** — fabricated; identified by a lying narrator, a contradicted text,
  or other signs.

**[Differed]** Grading is **ijtihad**. Al-Albani, Shu'ayb al-Arna'ut, and the
classical graders differ on many reports. The app must store **grader + grade +
reason**, never a single anonymous “authentic” badge.

## 2.5 Hidden defects ('ilal)

**[Established]** An **'illah** is a subtle defect that invalidates a report even
though it looks sound. Examples:

- raising a **mawquf** report to the Prophet (**raf' al-mawquf**);
- inserting a narrator (**idraj** in the isnad);
- confusing a name (**ikhtilat**);
- a chain that is apparently connected but is not (**irsal khafi**);
- a defect in the matn.

Key sources:

- **al-Tirmidhi, al-'Ilal** (at the end of his Jami')
- **Ibn Abi Hatim, 'Ilal al-Hadith**
- **al-Daraqutni, al-'Ilal al-Waridah fi al-Ahadith al-Nabawiyya**
- **Ibn Rajab, Sharh 'Ilal al-Tirmidhi**
- **al-Khatib al-Baghdadi, al-Kifaya fi 'Ilm al-Riwaya**

**[Design]** The chain explorer must be able to show *why* a report is weak:
the specific defect, the grader, and the statement. “Da'if” alone is not enough.

## 2.6 Shudhudh, munkar, and other defects

| Term | Working meaning | Note |
| --- | --- | --- |
| **Shadhdh** | A reliable narrator contradicts someone more reliable | Definitions differ on which side is “stronger”. |
| **Munkar** | A weak narrator contradicts a reliable one | Some scholars use it differently; cite the definition. |
| **Mudraj** | An addition inserted into the matn or isnad | Must be shown as an insertion. |
| **Maqlub** | A name or text reversed | |
| **Mudtarib** | Conflicting versions with no preponderance | |
| **Musahhaf / Muharraf** | A textual or diacritic corruption | |

**[Differed]** The definitions of shadhdh and munkar are not identical across
Ibn Hajar, al-Dhahabi, and others. Do not present one definition as the only one.

## 2.7 A grade is not a ruling

**[Established]** Authenticity (sahih) answers “is this reliably attributed?”.
It does not answer “is this obligatory?”, “is it abrogated?”, or “does it apply
to this person?”. Those are fiqh questions with their own evidence and method.

**[Design]** The UI must separate:

- **Grade** (sahih/hasan/da'if, grader, reason);
- **Meaning** (translation/explanation);
- **Ruling** (only from a cited scholar, with school and context);
- **AI text** (labelled, never a fatwa).

---

# Part 3 — Narrator science ('ilm al-rijal)

## 3.1 The data fields

**[Established]** A narrator entry traditionally records:

- full name, **kunya**, **laqab**, **nasab** (lineage), **nisba** (origin);
- birth and death dates (often approximate);
- places of residence and travel;
- teachers and students;
- reliability (**'adalah**) and precision (**dabt**);
- **jarh wa ta'dil** statements, each with its source;
- the narrators ranked as **thiqah**, **saduq**, **da'if**, **matruk**, etc.

## 3.2 Jarh wa ta'dil

**[Established]** **Jarh** is criticism (impugning reliability); **ta'dil** is
endorsement. The scholars developed ranked wording. A simplified ladder:

- **Ta'dil:** “thiqah hafiz” → “thiqah” → “saduq” → “shaykh” (depending on the
  critic).
- **Jarh:** “kadhdhab” (liar) → “matruk” (abandoned) → “da'if” → “layyin”
  (soft).

**[Differed]** The ranks are not a single universal scale; each critic's wording
has its own weight. The app should show the exact statement and its source, not
a normalised number that hides the disagreement.

**[Design]** A narrator page should answer:

- Who is he? (biography)
- What did the critics say? (statement + critic + source)
- Whom did he teach, and from whom did he learn?
- Which hadith depend on him?
- What is the effect on those hadith?

## 3.3 The major biographical works

**[Established]**

- **Ibn Sa'd, Kitab al-Tabaqat al-Kubra** — early generations.
- **Khalifa ibn Khayyat, al-Tabaqat**.
- **al-Bukhari, al-Tarikh al-Kabir**.
- **Ibn Abi Hatim, al-Jarh wa al-Ta'dil** — the foundational jarh/ta'dil work.
- **Ibn Hibban, al-Thiqat**.
- **al-Mizzi, Tahdhib al-Kamal** — the great source for the six books.
- **al-Dhahabi, Siyar A'lam al-Nubala**, **Mizan al-I'tidal**, **Tadhkirat
  al-Huffaz**.
- **Ibn Hajar, Tahdhib al-Tahdhib**, **Taqrib al-Tahdhib**, **Lisan al-Mizan**.

**[Verify]** These are large, edition-dependent works. Any dataset built from
them needs a licence and a clear edition. Do not scrape and silently merge
editions.

## 3.4 The narrator graph

**[Design]** Model it as a property graph:

- **nodes:** narrator, hadith, collection, topic, place.
- **edges:** “narrated to”, “narrated from”, “graded”, “criticised by”,
  “corroborates”, “contradicts”.

Each edge carries:

- the transmission wording (`haddathana`, `'an`, …);
- the position in the chain;
- the source (book, chapter, edition);
- a confidence label if the link is inferred.

**[Rule]** Never infer a teacher/student edge that the source does not state. A
graph edge without a citation is a bug.

---

# Part 4 — The major collections

**[Established]** The “six books” (**al-kutub al-sitta**) are the best-known
canon, but the canon formed over time and the list is not beyond discussion.

| Collection | Author (d. AH) | Character | Notes for the app |
| --- | --- | --- | --- |
| **Sahih al-Bukhari** | al-Bukhari (256) | Highest prestige; rigorous; includes chapters and mu'allaqat | Numbering varies by edition; the “sahih” label is the author's project, not a modern grading of every chain. |
| **Sahih Muslim** | Muslim (261) | Rigorous; groups chains; important introduction on isnad | Some reports are only in the introduction; distinguish from the main books. |
| **Sunan Abi Dawud** | Abu Dawud (275) | Legal focus; includes weak reports with comments | The author's remarks on grades must travel with the report. |
| **Jami' al-Tirmidhi** | al-Tirmidhi (279) | Grades many reports; ends with 'ilal | A key source for grade + reason. |
| **Sunan al-Nasa'i** | al-Nasa'i (303) | Strong on narrator criticism | |
| **Sunan Ibn Majah** | Ibn Majah (273) | Contains many weak/fabricated reports | Inclusion in the six is debated; grade every report. |
| **Muwatta Malik** | Malik (179) | Early; mixes marfu', mawquf, and reports | Not a “sahih” collection; grade each report. |
| **Musnad Ahmad** | Ahmad (241) | Huge; not all reports are sahih | Use a graded edition or grade each report. |

**[Differed]** Which works count as “the six” and whether Ibn Majah belongs are
debated; some scholars prefer the Muwatta or al-Darimi. The UI should say
“commonly counted among the six”, not “the six” as if revealed.

**[Design]** Store **collection + edition + book + number**. Never reduce a
hadith to a bare number. The same report may be Bukhari 660 in one edition and a
different number elsewhere.

---

# Part 5 — History of hadith collection

**[Established] — a timeline**

1. **Prophetic era (610–632 CE).** Oral transmission dominates; writing exists
   in letters, treaties, and personal sheets. The **sahifa** of Abdullah ibn Amr
   ibn al-As is a famous early written collection.
2. **Companions.** They memorised, taught, and travelled; some wrote. The
   generation is treated as trustworthy in transmission, with scholarly
   discussion of the fitna period.
3. **Successors (Tabi'in).** Circles of learning, travel for hadith (**rihla**),
   and early chains.
4. **Umar ibn Abd al-Aziz (d. 101 AH).** Reportedly ordered the collection of
   Sunnah, an important early official impulse. **[Verify]** the exact report
   and its chain before displaying it.
5. **Early musannaf works.** Malik's **Muwatta**, Abd al-Razzaq's
   **Musannaf**, Ibn Abi Shayba's **Musannaf**.
6. **Third century.** The great collections, the science of **jarh wa ta'dil**,
   and the critique of chains.
7. **Fourth–fifth centuries.** Mustakhrajat, 'ilal works, and refinement.
8. **Seventh–tenth centuries.** **Ibn al-Salah** (d. 643) codifies the sciences
   in his **Muqaddimah**; **al-Nawawi** (d. 676) writes **al-Taqrib**;
   **al-Suyuti** (d. 911) writes **Tadrib al-Rawi**; **Ibn Hajar** (d. 852)
   writes **Nuzhat al-Nazar** and **Fath al-Bari**.
9. **Modern period.** Critical editions, alphabetical/biographical indexes, and
   grading projects (for example al-Albani and Shu'ayb al-Arna'ut). Their
   gradings are scholarly opinions, not revelation; cite them as such.
10. **Digital period.** `sunnah.com`, HadeethEnc, and Fawaz's datasets make
    numbering and translation accessible. Each has its own edition and
    numbering; keep the metadata.

**[Differed]** The historiography of “when writing began” and the reliability of
specific reports about the collection are debated. Present the reports with
their chains and let the reader see the discussion.

---

# Part 6 — Fiqh and the madhhabs

## 6.1 Sources of law

**[Established]** The classical **usul al-fiqh** sources are:

- **Quran**;
- **Sunnah** (with authenticity conditions);
- **ijma'** (consensus);
- **qiyas** (analogy).

Schools add or emphasise:

- **istihsan** (juristic preference — Hanafi);
- **'amal ahl al-Madina** (Madinan practice — Maliki);
- **masalih mursala** (public interest — Maliki);
- **'urf** (custom);
- **istishab** (presumption of continuity — Shafi'i);
- **sadd al-dhara'i'** (blocking means — Maliki/Hanbali).

## 6.2 The four schools

**[Established]** The four Sunni schools are named after their formative
authorities. They are legal methodologies, not sects.

| School | Formative figure (d. AH) | Early centre | Key early texts | Methodological emphasis |
| --- | --- | --- | --- | --- |
| **Hanafi** | Abu Hanifa (150) | Kufa | al-Sarakhsi, **al-Mabsut**; al-Marghinani, **al-Hidaya** | Reason, qiyas, istihsan; later Hanafi texts are layered. |
| **Maliki** | Malik (179) | Madina | **al-Muwatta**; Sahnun, **al-Mudawwana** | Madinan practice, masalih, sadd al-dhara'i'. |
| **Shafi'i** | al-Shafi'i (204) | Iraq/Egypt | **al-Risala**, **al-Umm** | Explicit usul, qiyas, istishab. |
| **Hanbali** | Ahmad (241) | Baghdad | Ibn Qudama, **al-Mughni**; al-Mardawi, **al-Insaf** | Hadith-centred, cautious qiyas. |

**[Established]** The four are not the only schools. Historical schools include
the **Zahiri**, **Thawri**, **Awza'i**, **Tabari**, and **Jariri**; the **Ja'fari**,
**Zaydi**, and **Ibadi** schools are distinct traditions. Contemporary
“Ahl al-Hadith”/Salafi approaches are also a real methodological position.

**[Design]** A school page must say:

- who the formative figure was;
- what the school's method emphasises;
- which texts are authoritative *within the school*;
- where it differs from the others;
- that a position is a human interpretation, not revelation.

## 6.3 Examples of ikhtilaf (illustrative only)

> These examples show *why* schools differ. They are not rulings and must not be
> presented as “the answer” for a user's situation.

1. **Touching a woman and wudu'** — Quran **5:6**. Hanafis generally hold that
   mere skin contact does not break wudu'; Shafi'is generally hold that it does;
   Malikis and Hanbalis have detailed positions. The difference turns on the
   meaning of “lamastum” and on hadith evidence.
2. **Reciting al-Fatiha behind the imam** — Hanafis generally discourage it in
   loud recitation; Shafi'is and Hanbalis generally require it; Malikis differ.
   The dispute is over the apparent conflict between “recite what you can” and
   the imam's recitation.
3. **Raising the hands (raf' al-yadayn)** — Hanafis raise at the opening;
   Shafi'is and Hanbalis raise at several points; Malikis have a narrower
   practice. The evidence is a set of authenticated reports understood
   differently.
4. **Zakat on jewellery** — Hanafis generally require it; the other three
   generally do not, with details. The difference is in the reports and in the
   analogy used.
5. **Marriage without a wali** — Hanafis allow an adult woman to contract her
   own marriage; the others generally require a wali. The dispute is over the
   hadith “There is no marriage without a wali” and its scope.
6. **Camel meat and wudu'** — Hanbalis generally hold that eating camel meat
   breaks wudu'; the others generally do not. The dispute is over a specific
   report and its implication.

**[Differed]** These summaries are deliberately broad. Each school has internal
detail and minority positions. The app must cite the school's own text, not a
caricature.

## 6.4 Adab al-ikhtilaf

**[Established]** The ethics of disagreement include:

- assuming the other position is a sincere attempt at the truth;
- distinguishing **usul** (method) from **furu'** (details);
- avoiding sectarian labels as insults;
- not issuing a fatwa without qualification and context;
- recognising that a muqallid follows a school and a mufti answers a specific
  question.

**[Design]** The app never says “the correct ruling is…”. It says “Hanafi view:
…; Shafi'i view: …; evidence cited: …”. A scholar-reviewed answer, if ever added,
is clearly attributed and dated.

---

# Part 7 — Mapping to the data model

**[Design]** This is how the research becomes schema (T-004/T-005/T-006).

| Domain | Core tables | Key fields | UI |
| --- | --- | --- | --- |
| Quran text | `surahs`, `ayahs`, `translations` | surah/ayah, rasm, edition, translation key, version, publisher | Reader; copy; compare |
| Quran knowledge | `ayah_knowledge`, `asbab_al_nuzul`, `collection_history` | place, order, occasion, narrator, source, grade | “About this ayah” |
| Tafsir | `tafsirs`, `tafsir_passages` | author, edition, language, passage, source URL | Side-by-side tafsir |
| Hadith text | `hadiths`, `hadith_texts` | collection, edition, book, number, Arabic, translation, grade | Hadith reader |
| Isnad | `hadith_isnad`, `narrators`, `transmission_edges` | position, wording, narrator, teacher, source | Chain explorer |
| Narrator science | `narrator_statements`, `narrator_ranks` | critic, statement, rank, source, date | Narrator page |
| Grading | `hadith_grades` | grader, grade, reason, defect type, source | Grade badge + “why” |
| Fiqh | `fiqh_topics`, `school_positions`, `evidence_links` | school, position, evidence, text, source | Madhhab comparison |
| Concepts | `concept_articles` | term, definition, conditions, examples, sources | Glossary / article |
| Citations | `source_editions`, `citations` | publisher, edition, version, URL, accessed date | Everywhere |

**[Rule]** Every row that a user can see must resolve to a `source_edition` and
a `citation`. If it cannot, it is not ready to ship.

## 7.1 Worked examples the app must handle

These are the acceptance examples for T-003/T-004.

1. **“Hadith about the seven whom Allah shades.”**
   Return **Bukhari 660** and **Muslim 1031a**, show both chains, the grade
   (sahih), the wording difference, and the meaning. Do not return only one.
2. **“Verse about eyes turning blue on the Day of Judgement.”**
   Return **Quran 20:102**, the Arabic, the translation, and the tafsir
   discussion (blue eyes, blindness, thirst) with sources. Do not assert one
   meaning as the only one.
3. **“A hadith is called munkar — why?”**
   Open the chain, highlight the narrator whose contradiction or weakness
   caused the label, show the critic's statement and the source, and explain
   the definition used.
4. **“What do the schools say about X?”**
   Show each school's position, its evidence, and the point of difference. No
   personal fatwa.

---

# Part 8 — Source list

## Primary

- **The Quran** (with a fixed rasm/edition and translation metadata).
- **Sahih al-Bukhari**; **Sahih Muslim**; **Sunan Abi Dawud**; **Jami'
  al-Tirmidhi**; **Sunan al-Nasa'i**; **Sunan Ibn Majah**; **Muwatta Malik**;
  **Musnad Ahmad**.
- **Ibn al-Salah, Muqaddimah fi 'Ulum al-Hadith**.
- **al-Nawawi, al-Taqrib wa al-Taysir** (with **al-Suyuti, Tadrib al-Rawi**).
- **Ibn Hajar, Nuzhat al-Nazar fi Tawdih Nukhbat al-Fikar**; **Fath al-Bari**;
  **Tahdhib al-Tahdhib**; **Taqrib al-Tahdhib**.
- **al-Khatib al-Baghdadi, al-Kifaya fi 'Ilm al-Riwaya**.
- **Ibn Abi Hatim, al-Jarh wa al-Ta'dil**; **'Ilal al-Hadith**.
- **al-Tirmidhi, al-'Ilal**; **Ibn Rajab, Sharh 'Ilal al-Tirmidhi**.
- **al-Dhahabi, Siyar A'lam al-Nubala**; **Mizan al-I'tidal**.
- **al-Mizzi, Tahdhib al-Kamal**.
- **al-Zarkashi, al-Burhan fi 'Ulum al-Quran**; **al-Suyuti, al-Itqan**.
- **al-Wahidi, Asbab al-Nuzul**; **al-Suyuti, Lubab al-Nuqul**.
- **Ibn al-Jazari, al-Nashr**; **al-Shatibi, Hirz al-Amani**.
- **al-Tabari, Jami' al-Bayan**; **Ibn Kathir, Tafsir**; **al-Sa'di, Taysir
  al-Karim al-Rahman**.
- **al-Shafi'i, al-Risala**; **al-Umm**.
- **al-Sarakhsi, al-Mabsut**; **Sahnun, al-Mudawwana**; **Ibn Qudama,
  al-Mughni**; **Ibn Rushd, Bidayat al-Mujtahid**; **al-Nawawi, al-Majmu'**.

## Modern reference works

- **Manna' al-Qattan, Mabahith fi 'Ulum al-Quran**.
- **Muhammad al-Zurqani, Manahil al-'Irfan**.
- **Mahmud al-Tahhan, Taysir Mustalah al-Hadith**.
- **Nur al-Din 'Itr, Manhaj al-Naqd fi 'Ulum al-Hadith**.
- **Muhammad Ajaj al-Khatib, Usul al-Hadith**.
- **Akram al-Umari, Buhuth fi Tarikh al-Sunnah**.
- **Mustafa al-Siba'i, al-Sunnah wa Makanatuha**.

## Digital (with edition caveats)

- <https://sunnah.com> — hadith text and numbering; verified on 2026-12-05 for
  Bukhari 660, 4986, 4987 and Muslim 1031a.
- <https://quranenc.com> — Quran translations and tafsir; use the edition key.
- <https://hadeethenc.com> — curated hadith with grades and explanations.
- <https://dev.islamiccontent.org> — unified APIs, MCP server, SDK.
- <https://quran.com> — reading and tafsir; check the edition.
- <https://shamela.ws> — classical texts; verify the edition and page.

---

# Part 9 — Rules for the app

1. **Never auto-grade.** A grade is a scholar's judgement; store the grader,
   the wording, and the reason.
2. **Never invent a chain.** If the source does not state a link, it does not
   exist in the graph.
3. **Never present a grade as a ruling.** Sahih ≠ obligatory.
4. **Show the school.** Fiqh content names the madhhab and the evidence.
5. **Keep the text unchanged.** Arabic and published translations are immutable;
   AI text is separate and labelled.
6. **Keep edition metadata.** Collection, edition, book, number, publisher,
   version, accessed date.
7. **Label AI.** “AI-assisted answer. Not a fatwa. Verify with the cited
   sources.”
8. **No polemics.** Present disagreement without contempt.
9. **No fatwa.** The app helps study; it does not answer personal legal
   questions.
10. **Unverified means hidden or labelled.** Silence must not look like a
    factual “none”.

---

# Part 10 — Verification backlog

- [ ] Page-level check of every classical citation against a fixed edition.
- [ ] Confirm the hadith numbers used in the seed against HadeethEnc/Fawaz
      numbering; store both where they differ.
- [ ] Licence and edition check for narrator data (Tahdhib, Mizan, etc.).
- [ ] Confirm the qira'ah/rasm source and state it in the UI.
- [ ] Build the 20-question evaluation set (including the two worked examples
      above) with expected citations and grades.
- [ ] Map each section to the T-004/T-005/T-006 tables and migrations.
- [ ] Have a qualified reviewer sign off before any content ships as
      “scholar-reviewed”.

Until a row is checked, the corresponding `docs/STATUS.md` entry stays **Demo**
or **Blocked**, never **Verified**.
