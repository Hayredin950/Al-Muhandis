import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, surahsTable, ayahsTable, ayahWordsTable, tafseerTable, hadithsTable, ayahHadithLinksTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  QURAN_TAFSIRS,
  QURAN_TRANSLATIONS,
  fetchQuranAyah,
  fetchQuranTafsirAyah,
} from "../services/islamic-content";
import {
  GetSurahParams,
  ListAyahsParams,
  ListAyahsQueryParams,
  GetAyahParams,
  GetAyahWordsParams,
  GetAyahTafseerParams,
  GetAyahTafseerQueryParams,
  GetAyahRelatedHadithsParams,
} from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/quran/summary", async (_req, res): Promise<void> => {
  const surahs = await db.select().from(surahsTable);
  const ayahs = await db.select().from(ayahsTable);
  const words = await db.select().from(ayahWordsTable);

  const makkiSurahs = surahs.filter((s) => s.revelation === "Meccan").length;
  const madaniSurahs = surahs.filter((s) => s.revelation === "Medinan").length;

  res.json({
    totalSurahs: surahs.length,
    totalAyahs: ayahs.length,
    totalWords: words.length,
    makkiSurahs,
    madaniSurahs,
    lastRead: null,
  });
});

router.get("/quran/daily-ayah", async (_req, res): Promise<void> => {
  const totalAyahs = await db.select().from(ayahsTable);
  if (totalAyahs.length === 0) {
    res.json({ id: 1, surahId: 1, surahName: "Al-Fatihah", ayahNumber: 1, arabicText: "", translation: "", transliteration: "", juzNumber: 1, pageNumber: 1, audioUrl: null });
    return;
  }
  const dayOfYear = Math.floor(Date.now() / 86400000) % totalAyahs.length;
  const ayah = totalAyahs[dayOfYear] ?? totalAyahs[0];
  const surah = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah!.surahId)).then((r) => r[0]);
  res.json({ ...ayah, surahName: surah?.nameTransliterated ?? "" });
});

router.get("/quran/surahs", async (_req, res): Promise<void> => {
  const surahs = await db.select().from(surahsTable).orderBy(surahsTable.number);
  res.json(surahs);
});

router.get("/quran/surahs/:surahId", async (req, res): Promise<void> => {
  const params = GetSurahParams.safeParse({ surahId: req.params.surahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [surah] = await db.select().from(surahsTable).where(eq(surahsTable.number, params.data.surahId));
  if (!surah) { res.status(404).json({ error: "Surah not found" }); return; }
  res.json(surah);
});

router.get("/quran/surahs/:surahId/ayahs", async (req, res): Promise<void> => {
  const params = ListAyahsParams.safeParse({ surahId: req.params.surahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const _query = ListAyahsQueryParams.safeParse(req.query);
  const surah = await db.select().from(surahsTable).where(eq(surahsTable.number, params.data.surahId)).then((r) => r[0]);
  if (!surah) { res.status(404).json({ error: "Surah not found" }); return; }
  const ayahs = await db.select().from(ayahsTable).where(eq(ayahsTable.surahId, surah.id)).orderBy(ayahsTable.ayahNumber);
  res.json(ayahs.map((a) => withTranslationMeta({ ...a, surahName: surah.nameTransliterated })));
});

router.get("/quran/ayahs/:ayahId", async (req, res): Promise<void> => {
  const params = GetAyahParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [ayah] = await db.select().from(ayahsTable).where(eq(ayahsTable.id, params.data.ayahId));
  if (!ayah) { res.status(404).json({ error: "Ayah not found" }); return; }
  const surah = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId)).then((r) => r[0]);
  res.json(withTranslationMeta({ ...ayah, surahName: surah?.nameTransliterated ?? "" }));
});

router.get("/quran/ayahs/:ayahId/words", async (req, res): Promise<void> => {
  const params = GetAyahWordsParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const words = await db.select().from(ayahWordsTable).where(eq(ayahWordsTable.ayahId, params.data.ayahId)).orderBy(ayahWordsTable.position);
  res.json(words);
});

const VALID_TAFSEER_SOURCES = new Set([
  "ai-generated",
  "ar.saadi",
  "en.saadi-ai",
  "am.sadiq",
]);

const AI_DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

function tafseerAttribution(source: string) {
  if (source === "ar.saadi") return QURAN_TAFSIRS.arabic_saadi;
  if (source === "am.sadiq") return QURAN_TRANSLATIONS.amharic_sadiq;
  if (source === "en.saadi-ai") {
    return {
      ...QURAN_TAFSIRS.arabic_saadi!,
      name: "As-Sa'di Tafsir — AI-assisted English rendering",
      note:
        "The Arabic tafsir is the official QuranEnc As-Sa'di text. The English rendering is AI-assisted and is not an official QuranEnc edition.",
    };
  }
  return {
    id: "al-muhandis-ai",
    name: "AI-assisted tafsir synthesis",
    publisher: "Al-Muhandis (OpenAI)",
    url: "/sources",
    note: AI_DISCLAIMER,
  };
}

function withTafseerMeta<T extends { source: string }>(row: T) {
  return { ...row, attribution: tafseerAttribution(row.source), aiDisclaimer: row.source === "ai-generated" || row.source === "en.saadi-ai" ? AI_DISCLAIMER : undefined };
}

function withTranslationMeta<T>(ayah: T) {
  return { ...ayah, translationSource: QURAN_TRANSLATIONS.english_saheeh };
}

router.get("/quran/ayahs/:ayahId/tafseer", async (req, res): Promise<void> => {
  const params = GetAyahTafseerParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const query = GetAyahTafseerQueryParams.safeParse(req.query);
  const requestedSource = query.success ? query.data.source : undefined;
  const source = requestedSource && VALID_TAFSEER_SOURCES.has(requestedSource)
    ? requestedSource
    : "ai-generated";

  // Check DB cache first
  const results = await db.select().from(tafseerTable).where(eq(tafseerTable.ayahId, params.data.ayahId));
  const cached = results.find((t) => t.source === source)
    ?? (!requestedSource ? results.find((t) => t.source === "ai-generated") : undefined);

  if (cached && (cached.arabicText || cached.englishText)) {
    res.json(withTafseerMeta(cached));
    return;
  }

  // Load ayah + surah for all paths
  const [ayah] = await db.select().from(ayahsTable).where(eq(ayahsTable.id, params.data.ayahId));
  if (!ayah) { res.status(404).json({ error: "Ayah not found" }); return; }
  const [surah] = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId));
  if (!surah) { res.status(404).json({ error: "Surah not found" }); return; }

  // Official QuranEnc tafsir — Arabic As-Sa'di
  if (source === "ar.saadi") {
    try {
      const passages = await fetchQuranTafsirAyah("arabic_saadi", surah.number, ayah.ayahNumber);
      const arabicText = passages.map((passage) => passage.text).join("\n\n").trim();
      if (!arabicText) { res.status(502).json({ error: "No tafsir data for this verse" }); return; }

      const [inserted] = await db.insert(tafseerTable).values({
        ayahId: params.data.ayahId,
        source,
        scholarName: "Imam Abd al-Rahman al-Sa'di",
        arabicText,
        englishText: "",
      }).returning();

      const row = inserted ?? { id: 0, ayahId: params.data.ayahId, source, scholarName: "Imam Abd al-Rahman al-Sa'di", arabicText, englishText: "" };
      res.json(withTafseerMeta(row));
      return;
    } catch (err) {
      req.log.error({ err }, "QuranEnc Arabic tafsir fetch failed");
      res.status(503).json({ error: "QuranEnc tafsir unavailable" });
      return;
    }
  }

  // Official QuranEnc tafsir — AI-assisted English rendering of As-Sa'di
  if (source === "en.saadi-ai") {
    try {
      const passages = await fetchQuranTafsirAyah("arabic_saadi", surah.number, ayah.ayahNumber);
      const arabicText = passages.map((passage) => passage.text).join("\n\n").trim();
      if (!arabicText) { res.status(502).json({ error: "No tafsir data for this verse" }); return; }

      const completion = await openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages: [
          {
            role: "system",
            content:
              "You are a precise translator of classical Arabic Quranic commentary. Translate the supplied tafsir into clear English. Do not add, omit, or reinterpret. Preserve Quranic references and scholarly qualifications. Output only the English translation.",
          },
          { role: "user", content: arabicText },
        ],
      });
      const englishText = (completion.choices[0]?.message?.content ?? "").trim();
      if (!englishText) { res.status(502).json({ error: "AI translation returned empty content" }); return; }

      const [inserted] = await db.insert(tafseerTable).values({
        ayahId: params.data.ayahId,
        source,
        scholarName: "As-Sa'di — AI-assisted English rendering",
        arabicText,
        englishText,
      }).returning();

      const row = inserted ?? { id: 0, ayahId: params.data.ayahId, source, scholarName: "As-Sa'di — AI-assisted English rendering", arabicText, englishText };
      res.json(withTafseerMeta(row));
      return;
    } catch (err) {
      req.log.error({ err }, "AI-assisted Sa'di rendering failed");
      res.status(503).json({ error: "AI-assisted tafsir unavailable" });
      return;
    }
  }

  // Official QuranEnc Amharic translation
  if (source === "am.sadiq") {
    try {
      const amharic = await fetchQuranAyah("amharic_sadiq", surah.number, ayah.ayahNumber);
      const amharicText = amharic?.translation?.trim() ?? "";
      if (!amharicText) { res.status(502).json({ error: "No Amharic translation for this verse" }); return; }

      const [inserted] = await db.insert(tafseerTable).values({
        ayahId: params.data.ayahId,
        source,
        scholarName: "Muhammad Sadiq (QuranEnc)",
        arabicText: "",
        englishText: amharicText,
      }).returning();

      const row = inserted ?? { id: 0, ayahId: params.data.ayahId, source, scholarName: "Muhammad Sadiq (QuranEnc)", arabicText: "", englishText: amharicText };
      res.json(withTafseerMeta(row));
      return;
    } catch (err) {
      req.log.error({ err }, "QuranEnc Amharic translation fetch failed");
      res.status(503).json({ error: "Amharic translation unavailable" });
      return;
    }
  }

  // Default AI synthesis (multi-scholar), clearly labelled as AI-assisted.
  try {
    const prompt = `Provide a scholarly Tafseer for Surah ${surah.number}:${ayah.ayahNumber} (${surah.nameTransliterated}):

Arabic: ${ayah.arabicText}
Translation: "${ayah.translation}"

Include: historical context, linguistic insights, main scholarly interpretation, and practical wisdom. 2-3 concise paragraphs.`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5-mini",
      messages: [
        { role: "system", content: "You are an expert Quranic scholar. Provide accurate, scholarly tafseer based on Ibn Kathir, al-Tabari, and al-Qurtubi. Always respond with 2-3 paragraphs of commentary." },
        { role: "user", content: prompt },
      ],
    });

    const aiText = (completion.choices[0]?.message?.content ?? "").trim();

    if (!aiText) {
      req.log.warn({ ayahId: params.data.ayahId }, "AI returned empty tafseer content");
      res.status(503).json({ error: "AI returned empty response" });
      return;
    }

    const [inserted] = await db.insert(tafseerTable).values({
      ayahId: params.data.ayahId,
      source: "ai-generated",
      scholarName: "AI Scholar (Al-Muhandis)",
      arabicText: "",
      englishText: aiText,
    }).returning();

    const row = inserted ?? { id: 0, ayahId: params.data.ayahId, source: "ai-generated", scholarName: "AI Scholar (Al-Muhandis)", arabicText: "", englishText: aiText };
    res.json(withTafseerMeta(row));
  } catch (err) {
    req.log.error({ err }, "Tafseer generation failed");
    res.status(503).json({ error: "Tafseer not available" });
  }
});

router.get("/quran/ayahs/:ayahId/related-hadiths", async (req, res): Promise<void> => {
  const params = GetAyahRelatedHadithsParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const links = await db.select().from(ayahHadithLinksTable).where(eq(ayahHadithLinksTable.ayahId, params.data.ayahId));
  const hadithIds = links.map((l) => l.hadithId);
  if (hadithIds.length === 0) { res.json([]); return; }
  const hadiths = await db.select().from(hadithsTable);
  const relevant = hadiths.filter((h) => hadithIds.includes(h.id));
  res.json(relevant.map((h) => ({ ...h, collectionName: h.collectionId, topics: h.topics ?? [] })));
});

router.get("/quran/translations", async (_req, res): Promise<void> => {
  res.json(
    Object.values(QURAN_TRANSLATIONS).map((translation) => ({
      id: translation.key,
      name: translation.editionTitle,
      language: translation.language,
      author: translation.publisher,
      version: translation.version,
      source: "QuranEnc",
      sourceUrl: translation.url,
      direction: translation.direction,
    })),
  );
});

router.get("/quran/reciters", async (_req, res): Promise<void> => {
  res.json([
    { id: "mishary-rashid", name: "Mishary Rashid Alafasy", style: "Murattal", language: "Arabic" },
    { id: "maher-al-muaiqly", name: "Maher Al-Muaiqly", style: "Murattal", language: "Arabic" },
    { id: "abdulbasit", name: "Abdul Basit Murattal", style: "Murattal", language: "Arabic" },
    { id: "saad-al-ghamdi", name: "Saad Al-Ghamdi", style: "Murattal", language: "Arabic" },
    { id: "minshawi", name: "Mohamed Siddiq El-Minshawi", style: "Murattal", language: "Arabic" },
    { id: "yasser-dosari", name: "Yasser Al-Dosari", style: "Murattal", language: "Arabic" },
    { id: "hani-rifai", name: "Hani Ar-Rifai", style: "Murattal", language: "Arabic" },
    { id: "ali-huthaify", name: "Ali Al-Huthaify", style: "Murattal", language: "Arabic" },
  ]);
});

export default router;
