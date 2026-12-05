import { Router, type IRouter } from "express";
import {
  QURAN_TRANSLATIONS,
} from "../services/islamic-content";
import { DEMO_SURAHS } from "./data/surahs";
import { DEMO_AYAHS } from "./data/quran";
import { DEMO_HADITHS } from "./data/hadith";
import { DEMO_META } from "./data/meta";
import type { DemoAyah, DemoHadith, DemoSurah } from "./types";

/**
 * Demo data router.
 *
 * Mounted before the database-backed routers only when `DATABASE_URL` is not
 * configured. It serves a bounded, fully attributed snapshot from QuranEnc and
 * HadeethEnc. Anything outside the snapshot falls through to the normal router
 * (which may still work via official live proxies) or returns an honest
 * `demo_subset_limited` error — never invented content.
 */
export const demoInfo = DEMO_META;

const DEMO_COLLECTION = {
  id: "hadeethenc",
  name: "HadeethEnc — Curated Authentic Hadith (Demo Subset)",
  nameArabic: "حديث إنك — أحاديث مختارة",
  author: "HadeethEnc (hadeethenc.com)",
  totalHadiths: DEMO_HADITHS.length,
  description:
    "A bounded demo subset of the editorially reviewed HadeethEnc collection. Grades and explanations are the publisher's English edition.",
  era: "Contemporary curation",
};

const DEMO_GRADE_TO_BREAKDOWN: Record<string, string> = {
  "Authentic hadith": "sahih",
  "Sahih": "sahih",
  "Hasan hadith": "hasan",
  "Hasan": "hasan",
  "Hasan Sahih": "hasanSahih",
  "Da'if": "daif",
  "Da'if Jiddan": "daifJiddan",
  "Munkar": "munkar",
  "Matruk": "matruk",
  "Mawdu'": "mawdu",
};

const demoAyahById = new Map(DEMO_AYAHS.map((ayah) => [ayah.id, ayah]));
const demoSurahById = new Map(DEMO_SURAHS.map((surah) => [surah.id, surah]));
const demoAyahsBySurah = new Map<number, DemoAyah[]>();
for (const ayah of DEMO_AYAHS) {
  const list = demoAyahsBySurah.get(ayah.surahId) ?? [];
  list.push(ayah);
  demoAyahsBySurah.set(ayah.surahId, list);
}
for (const list of demoAyahsBySurah.values()) {
  list.sort((a, b) => a.ayahNumber - b.ayahNumber);
}
const demoHadithById = new Map(DEMO_HADITHS.map((hadith) => [hadith.id, hadith]));
const demoHadithByNumber = new Map(
  DEMO_HADITHS.map((hadith) => [hadith.hadithNumber, hadith]),
);

function surahName(surahId: number): string {
  return demoSurahById.get(surahId)?.nameTransliterated ?? "";
}

function withAyahMeta(ayah: DemoAyah) {
  return {
    ...ayah,
    surahName: surahName(ayah.surahId),
    translationSource: QURAN_TRANSLATIONS.english_saheeh,
  };
}

function withHadithMeta(hadith: DemoHadith) {
  return {
    ...hadith,
    id: hadith.id,
    collectionName: DEMO_COLLECTION.name,
    topics: hadith.topics ?? [],
    gradeScholars: hadith.narrator
      ? [{ name: hadith.narrator, grade: hadith.grade }]
      : [],
  };
}

function markDemo(res: import("express").Response): void {
  res.setHeader("X-Al-Muhandis-Data-Mode", "demo");
  res.setHeader("X-Al-Muhandis-Demo-Sources", "QuranEnc; HadeethEnc");
  res.setHeader("X-Al-Muhandis-Demo-Generated", DEMO_META.generatedAt);
  res.setHeader("Cache-Control", "public, max-age=300, s-maxage=3600");
}

function limited(res: import("express").Response, detail: string): void {
  markDemo(res);
  res.status(404).json({
    error: detail,
    code: "demo_subset_limited",
    demo: true,
    coverage: DEMO_META.coverage,
    sources: DEMO_META.sources,
    hint: "Configure DATABASE_URL for the complete corpus. The demo snapshot is intentionally bounded.",
  });
}

function parseId(value: string | undefined): number {
  const parsed = Number.parseInt(String(value ?? ""), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
}

function findDemoHadith(rawId: string): DemoHadith | undefined {
  // Numeric demo ID.
  const numeric = parseId(rawId);
  if (numeric && demoHadithById.has(numeric)) return demoHadithById.get(numeric);

  // collectionId:number / collectionId-number forms.
  const colon = rawId.lastIndexOf(":");
  if (colon !== -1 && rawId.slice(0, colon) === DEMO_COLLECTION.id) {
    const key = rawId.slice(colon + 1);
    return (
      demoHadithByNumber.get(key) ??
      demoHadithById.get(parseId(key))
    );
  }
  const dash = rawId.match(/^(.+)-(\d+)$/);
  if (dash && dash[1] === DEMO_COLLECTION.id) {
    const key = dash[2] ?? "";
    return demoHadithByNumber.get(key) ?? demoHadithById.get(parseId(key));
  }

  // Raw HadeethEnc numeric id.
  return demoHadithByNumber.get(rawId);
}

export const demoRouter: IRouter = Router();

/* ------------------------------- Quran ---------------------------------- */

demoRouter.get("/quran/summary", (_req, res) => {
  markDemo(res);
  const makkiSurahs = DEMO_SURAHS.filter((s) => s.revelation === "Meccan").length;
  res.json({
    totalSurahs: DEMO_SURAHS.length,
    totalAyahs: DEMO_AYAHS.length,
    totalWords: 0,
    makkiSurahs,
    madaniSurahs: DEMO_SURAHS.length - makkiSurahs,
    lastRead: null,
    demo: true,
    coverage: DEMO_META.coverage,
    sources: DEMO_META.sources,
  });
});

demoRouter.get("/quran/daily-ayah", (_req, res) => {
  markDemo(res);
  const dayOfYear = Math.floor(Date.now() / 86_400_000) % DEMO_AYAHS.length;
  const ayah = DEMO_AYAHS[dayOfYear] ?? DEMO_AYAHS[0]!;
  res.json({ ...withAyahMeta(ayah), demo: true });
});

demoRouter.get("/quran/surahs", (_req, res) => {
  markDemo(res);
  res.json(
    DEMO_SURAHS.map((surah) => ({
      ...surah,
      availableAyahs: demoAyahsBySurah.get(surah.id)?.length ?? 0,
    })),
  );
});

demoRouter.get("/quran/surahs/:surahId", (req, res) => {
  const surahId = parseId(req.params.surahId);
  const surah = demoSurahById.get(surahId);
  if (!surah) {
    limited(res, "This surah is not part of the demo metadata.");
    return;
  }
  markDemo(res);
  res.json({
    ...surah,
    availableAyahs: demoAyahsBySurah.get(surah.id)?.length ?? 0,
    demo: true,
  });
});

demoRouter.get("/quran/surahs/:surahId/ayahs", (req, res) => {
  const surahId = parseId(req.params.surahId);
  const surah = demoSurahById.get(surahId);
  if (!surah) {
    limited(res, "This surah is not part of the demo metadata.");
    return;
  }
  const ayahs = demoAyahsBySurah.get(surah.id);
  if (!ayahs || ayahs.length === 0) {
    limited(
      res,
      `${surah.nameTransliterated} is not included in the demo text snapshot.`,
    );
    return;
  }
  markDemo(res);
  res.json(ayahs.map(withAyahMeta));
});

demoRouter.get("/quran/ayahs/:ayahId", (req, res) => {
  const ayah = demoAyahById.get(parseId(req.params.ayahId));
  if (!ayah) {
    limited(res, "This ayah is outside the demo snapshot.");
    return;
  }
  markDemo(res);
  res.json(withAyahMeta(ayah));
});

demoRouter.get("/quran/ayahs/:ayahId/words", (req, res) => {
  const ayah = demoAyahById.get(parseId(req.params.ayahId));
  if (!ayah) {
    limited(res, "This ayah is outside the demo snapshot.");
    return;
  }
  markDemo(res);
  res.json([]);
});

demoRouter.get("/quran/ayahs/:ayahId/tafseer", (req, res) => {
  void req;
  limited(
    res,
    "Tafsir is not included in the offline demo snapshot. Configure DATABASE_URL and an AI key to enable it.",
  );
});

demoRouter.get("/quran/ayahs/:ayahId/related-hadiths", (req, res) => {
  const ayah = demoAyahById.get(parseId(req.params.ayahId));
  if (!ayah) {
    limited(res, "This ayah is outside the demo snapshot.");
    return;
  }
  markDemo(res);
  res.json([]);
});

demoRouter.get("/quran/translations", (_req, res) => {
  markDemo(res);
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

demoRouter.get("/quran/reciters", (_req, res) => {
  markDemo(res);
  res.json([
    { id: "mishary-rashid", name: "Mishary Rashid Alafasy", style: "Murattal", language: "Arabic" },
    { id: "maher-al-muaiqly", name: "Maher Al-Muaiqly", style: "Murattal", language: "Arabic" },
    { id: "abdulbasit", name: "Abdul Basit Murattal", style: "Murattal", language: "Arabic" },
    { id: "saad-al-ghamdi", name: "Saad Al-Ghamdi", style: "Murattal", language: "Arabic" },
  ]);
});

/* ------------------------------- Hadith --------------------------------- */

demoRouter.get("/hadith/summary", (_req, res) => {
  markDemo(res);
  const gradeBreakdown: Record<string, number> = {
    sahih: 0,
    hasan: 0,
    hasanSahih: 0,
    daif: 0,
    daifJiddan: 0,
    munkar: 0,
    matruk: 0,
    mawdu: 0,
    mursal: 0,
    munqati: 0,
    shadh: 0,
    unknown: 0,
  };
  for (const hadith of DEMO_HADITHS) {
    const key = DEMO_GRADE_TO_BREAKDOWN[hadith.grade] ?? "unknown";
    gradeBreakdown[key] = (gradeBreakdown[key] ?? 0) + 1;
  }

  res.json({
    totalCollections: 1,
    totalHadiths: DEMO_HADITHS.length,
    totalNarrators: new Set(DEMO_HADITHS.map((h) => h.narrator)).size,
    gradeBreakdown,
    gradeNote:
      "Demo subset only. Grades are the HadeethEnc publisher's English edition, not an independent re-grading by Al-Muhandis.",
    demo: true,
    coverage: DEMO_META.coverage,
  });
});

demoRouter.get("/hadith/collections", (_req, res) => {
  markDemo(res);
  res.json([DEMO_COLLECTION]);
});

demoRouter.get("/hadith/collections/:collectionId/hadiths", (req, res) => {
  if (req.params.collectionId !== DEMO_COLLECTION.id) {
    limited(res, "This hadith collection is not in the demo subset.");
    return;
  }
  const page = Math.max(1, parseId(String(req.query.page ?? "1")) || 1);
  const limit = Math.min(50, Math.max(1, parseId(String(req.query.limit ?? "20")) || 20));
  const offset = (page - 1) * limit;
  markDemo(res);
  res.json({
    hadiths: DEMO_HADITHS.slice(offset, offset + limit).map(withHadithMeta),
    total: DEMO_HADITHS.length,
    page,
    limit,
    demo: true,
  });
});

demoRouter.get("/hadith/collections/:collectionId/chapter-hadiths", (req, res) => {
  if (req.params.collectionId !== DEMO_COLLECTION.id) {
    limited(res, "This hadith collection is not in the demo subset.");
    return;
  }
  const from = parseId(String(req.query.from ?? "")) || 1;
  const to = parseId(String(req.query.to ?? "")) || DEMO_HADITHS.length;
  const ranged = DEMO_HADITHS.filter((h) => h.id >= from && h.id <= to);
  markDemo(res);
  res.json({ hadiths: ranged.map(withHadithMeta), total: ranged.length, demo: true });
});

demoRouter.get("/hadith/daily", (_req, res) => {
  markDemo(res);
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000,
  );
  const hadith = DEMO_HADITHS[dayOfYear % DEMO_HADITHS.length] ?? DEMO_HADITHS[0]!;
  res.json({ ...withHadithMeta(hadith), id: String(hadith.id), demo: true });
});

demoRouter.get("/hadith/:hadithId", (req, res, next) => {
  const rawId = String(req.params.hadithId ?? "");
  const hadith = findDemoHadith(rawId);
  if (!hadith) {
    // Let the normal router try live proxies for collections that are not
    // part of the snapshot (Bukhari, Muslim, HadeethEnc categories, ...).
    next();
    return;
  }
  markDemo(res);
  res.json({ ...withHadithMeta(hadith), id: String(hadith.id), demo: true });
});

/* ------------------------------- Search --------------------------------- */

demoRouter.get("/search", (req, res) => {
  const rawQuery = typeof req.query.q === "string" ? req.query.q : "";
  const query = rawQuery.trim();
  if (!query) {
    res.status(400).json({ error: "Search query is required", code: "bad_request" });
    return;
  }
  const type = typeof req.query.type === "string" ? req.query.type : "all";
  const needle = query.toLowerCase();

  const ayahs =
    type === "all" || type === "quran"
      ? DEMO_AYAHS.filter(
          (ayah) =>
            ayah.translation.toLowerCase().includes(needle) ||
            ayah.arabicText.includes(query) ||
            surahName(ayah.surahId).toLowerCase().includes(needle),
        )
          .slice(0, 15)
          .map(withAyahMeta)
      : [];

  const hadiths =
    type === "all" || type === "hadith"
      ? DEMO_HADITHS.filter(
          (hadith) =>
            hadith.translation.toLowerCase().includes(needle) ||
            hadith.arabicText.includes(query) ||
            hadith.narrator.toLowerCase().includes(needle) ||
            hadith.grade.toLowerCase().includes(needle),
        )
          .slice(0, 20)
          .map(withHadithMeta)
      : [];

  markDemo(res);
  res.json({
    query,
    ayahs,
    hadiths,
    total: ayahs.length + hadiths.length,
    aiInsight: null,
    demo: true,
    note: "Results are limited to the offline demo subset.",
  });
});

export type { DemoSurah, DemoAyah, DemoHadith };
