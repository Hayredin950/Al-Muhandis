import { Router, type IRouter } from "express";
import {
  OFFICIAL_SOURCES,
  QURAN_TAFSIRS,
  QURAN_TRANSLATIONS,
  fetchIslamHouseBooks,
} from "../services/islamic-content";

const router: IRouter = Router();

router.get("/content/sources", async (_req, res): Promise<void> => {
  res.json({
    sources: OFFICIAL_SOURCES,
    quranTranslations: Object.values(QURAN_TRANSLATIONS),
    quranTafsirs: Object.values(QURAN_TAFSIRS),
    aiDisclaimer:
      "AI-assisted answer. Not a fatwa. Verify with the cited sources.",
  });
});

router.get("/content/islamhouse/books", async (req, res): Promise<void> => {
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(12, Math.max(1, parseInt(String(req.query.limit ?? "6"), 10) || 6));

  try {
    const books = await fetchIslamHouseBooks(page, limit);
    res.json({ books, page, limit });
  } catch (err) {
    req.log.error({ err }, "IslamHouse books fetch failed");
    res.status(503).json({ error: "IslamHouse books unavailable" });
  }
});

export default router;
