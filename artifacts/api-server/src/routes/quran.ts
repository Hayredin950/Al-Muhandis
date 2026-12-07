import { Router, type IRouter } from "express";
import { and, count, eq, ilike, ne, or } from "drizzle-orm";
import { db, surahsTable, ayahsTable, ayahWordsTable, tafseerTable, hadithsTable, ayahHadithLinksTable } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import {
  DEFAULT_QURAN_TRANSLATION,
  QURAN_TAFSIRS,
  QURAN_TRANSLATIONS,
  fetchQuranAyah,
  fetchQuranSurah,
  fetchQuranTafsirAyah,
} from "../services/islamic-content";
import {
  embedTextsWithFallback,
  embeddingConfigured,
} from "@workspace/integrations-openai-ai-server";
import { surahStartPage } from "../data/quran-pages.js";
import { loadMushafArtwork, MUSHAF_ARTWORK_SOURCE } from "../services/mushaf-artwork.js";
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

const QURAN_API = "https://api.quran.com/api/v4";

type ResolvedAyah = {
  ayah: typeof ayahsTable.$inferSelect;
  surah: typeof surahsTable.$inferSelect;
};

/**
 * Resolve an ayah by its database id, falling back to the 1-based global ayah
 * number. The seeded database assigned global ids that start after the 114
 * surah rows (surah 1's first ayah is id 115), so `/api/quran/ayahs/1` used to
 * 404 even though "ayah 1" is perfectly unambiguous. The fallback keeps old
 * links working without changing the schema.
 */
async function resolveAyah(rawId: string | number): Promise<ResolvedAyah | null> {
  const id = typeof rawId === "number" ? rawId : parseInt(rawId, 10);
  if (!Number.isFinite(id) || id < 1) return null;

  let [ayah] = await db.select().from(ayahsTable).where(eq(ayahsTable.id, id));
  if (!ayah && id <= 6236) {
    [ayah] = await db
      .select()
      .from(ayahsTable)
      .orderBy(ayahsTable.surahId, ayahsTable.ayahNumber)
      .limit(1)
      .offset(id - 1);
  }
  if (!ayah) return null;

  const [surah] = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId));
  if (!surah) return null;
  return { ayah, surah };
}

// The page reader needs the translation for every verse on the page. Joining
// once and caching for ten minutes avoids re-reading 6,236 rows on every turn.
let ayahMetaCache:
  | { at: number; map: Map<string, { id: number; translation: string; footnotes: string; surahNumber: number; surahName: string; surahNameArabic: string; surahAyahCount: number }> }
  | null = null;

async function ayahMeta() {
  if (ayahMetaCache && Date.now() - ayahMetaCache.at < 10 * 60 * 1000) {
    return ayahMetaCache.map;
  }
  const rows = await db
    .select({
      id: ayahsTable.id,
      ayahNumber: ayahsTable.ayahNumber,
      translation: ayahsTable.translation,
      footnotes: ayahsTable.footnotes,
      surahNumber: surahsTable.number,
      surahName: surahsTable.nameTransliterated,
      surahNameArabic: surahsTable.nameArabic,
      surahAyahCount: surahsTable.ayahCount,
    })
    .from(ayahsTable)
    .innerJoin(surahsTable, eq(ayahsTable.surahId, surahsTable.id));

  const map = new Map(
    rows.map((row) => [
      `${row.surahNumber}:${row.ayahNumber}`,
      {
        id: row.id,
        translation: row.translation,
        footnotes: row.footnotes,
        surahNumber: row.surahNumber,
        surahName: row.surahName,
        surahNameArabic: row.surahNameArabic,
        surahAyahCount: row.surahAyahCount,
      },
    ]),
  );
  ayahMetaCache = { at: Date.now(), map };
  return map;
}

const pageCache = new Map<number, { at: number; payload: unknown }>();
const PAGE_CACHE_MS = 6 * 60 * 60 * 1000;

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
  // Count + OFFSET keeps this endpoint fast. Selecting all 6,236 rows used to
  // take ~5 seconds and could trip the pool query timeout on a cold request.
  const [{ value: total }] = await db
    .select({ value: count() })
    .from(ayahsTable);
  if (!total) {
    res.json({ id: 1, surahId: 1, surahName: "Al-Fatihah", ayahNumber: 1, arabicText: "", translation: "", transliteration: "", juzNumber: 1, pageNumber: 1, audioUrl: null });
    return;
  }
  const dayOfYear = Math.floor(Date.now() / 86400000) % total;
  const [ayah] = await db
    .select()
    .from(ayahsTable)
    .orderBy(ayahsTable.id)
    .limit(1)
    .offset(dayOfYear);
  if (!ayah) {
    res.status(503).json({ error: "Daily ayah unavailable" });
    return;
  }
  const surah = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId)).then((r) => r[0]);
  res.json({ ...ayah, surahName: surah?.nameTransliterated ?? "" });
});

router.get("/quran/surahs", async (_req, res): Promise<void> => {
  const surahs = await db.select().from(surahsTable).orderBy(surahsTable.number);
  res.json(surahs.map((surah) => ({ ...surah, startPage: surahStartPage(surah.number) })));
});

router.get("/quran/surahs/:surahId", async (req, res): Promise<void> => {
  const params = GetSurahParams.safeParse({ surahId: req.params.surahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const [surah] = await db.select().from(surahsTable).where(eq(surahsTable.number, params.data.surahId));
  if (!surah) { res.status(404).json({ error: "Surah not found" }); return; }
  res.json({ ...surah, startPage: surahStartPage(surah.number) });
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

/**
 * Full-surah translation for an alternate edition. The English Saheeh text is
 * already stored on every ayah; this endpoint exists so the reader's
 * translation selector can show the official QuranEnc Amharic edition without
 * mixing it into the tafsir strip. Responses are cached in memory because a
 * surah can be a few hundred rows.
 */
const translationSurahCache = new Map<
  string,
  { at: number; payload: unknown }
>();
const TRANSLATION_SURAH_CACHE_MS = 12 * 60 * 60 * 1000;

router.get("/quran/surahs/:surahId/translation", async (req, res): Promise<void> => {
  const surahNumber = parseInt(String(req.params.surahId), 10);
  if (!Number.isFinite(surahNumber) || surahNumber < 1 || surahNumber > 114) {
    res.status(400).json({ error: "Surah must be between 1 and 114" });
    return;
  }
  const edition = String(req.query.edition ?? "amharic_sadiq");
  const meta = QURAN_TRANSLATIONS[edition];
  if (!meta) {
    res.status(400).json({ error: "Unknown translation edition" });
    return;
  }
  if (edition === DEFAULT_QURAN_TRANSLATION) {
    res.status(400).json({
      error: "The default English translation is already returned by /quran/surahs/:surahId/ayahs",
    });
    return;
  }

  const cacheKey = `${edition}:${surahNumber}`;
  const cached = translationSurahCache.get(cacheKey);
  if (cached && Date.now() - cached.at < TRANSLATION_SURAH_CACHE_MS) {
    res.setHeader("Cache-Control", "public, max-age=43200");
    res.json(cached.payload);
    return;
  }

  try {
    const rows = await fetchQuranSurah(edition, surahNumber);
    const translations: Record<
      string,
      { text: string; footnotes: string }
    > = {};
    for (const row of rows) {
      translations[String(row.aya)] = {
        text: row.translation,
        footnotes: row.footnotes,
      };
    }
    const payload = {
      edition: edition,
      surahNumber,
      name: meta.editionTitle,
      language: meta.language,
      direction: meta.direction,
      version: meta.version,
      source: "QuranEnc",
      sourceUrl: meta.url,
      translations,
    };
    translationSurahCache.set(cacheKey, { at: Date.now(), payload });
    res.setHeader("Cache-Control", "public, max-age=43200");
    res.json(payload);
  } catch (error) {
    req.log.warn({ error, edition, surahNumber }, "QuranEnc surah translation failed");
    res.status(503).json({ error: "Translation edition unavailable" });
  }
});

router.get("/quran/ayahs/:ayahId", async (req, res): Promise<void> => {
  const params = GetAyahParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const resolved = await resolveAyah(params.data.ayahId);
  if (!resolved) { res.status(404).json({ error: "Ayah not found" }); return; }
  res.json(
    withTranslationMeta({
      ...resolved.ayah,
      surahName: resolved.surah.nameTransliterated,
      surahNumber: resolved.surah.number,
    }),
  );
});

type QuranComWord = {
  position?: number;
  char_type_name?: string;
  text_uthmani?: string;
  text?: string;
  translation?: { text?: string };
  transliteration?: { text?: string };
  root?: string;
  grammar?: string;
};

/**
 * The seeded ayah_words table only contains a demonstration subset. Fall back
 * to the Quran.com word endpoint so word-by-word mode works for every ayah
 * while keeping the response shape the SPA already consumes.
 */
async function fetchQuranComWords(resolved: ResolvedAyah) {
  const verseKey = `${resolved.surah.number}:${resolved.ayah.ayahNumber}`;
  const url = `${QURAN_API}/verses/by_key/${verseKey}?words=true&word_fields=text_uthmani,transliteration,translation,root,grammar`;
  const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) return [];
  const data = (await response.json()) as {
    verse?: { words?: QuranComWord[] };
    verses?: Array<{ words?: QuranComWord[] }>;
  };
  const verses = data.verse?.words ?? data.verses?.[0]?.words ?? [];
  return verses
    .filter((w) => (w.char_type_name ?? "word") === "word")
    .map((w, index) => ({
      id: index + 1,
      ayahId: resolved.ayah.id,
      position: w.position ?? index + 1,
      arabicText: w.text_uthmani ?? w.text ?? "",
      transliteration: w.transliteration?.text ?? "",
      translation: w.translation?.text ?? "",
      rootWord: w.root ?? "",
      grammar: w.grammar ?? "",
      source: "quran.com",
    }));
}

router.get("/quran/ayahs/:ayahId/words", async (req, res): Promise<void> => {
  const params = GetAyahWordsParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }

  const resolved = await resolveAyah(params.data.ayahId);
  if (!resolved) { res.status(404).json({ error: "Ayah not found" }); return; }

  const words = await db
    .select()
    .from(ayahWordsTable)
    .where(eq(ayahWordsTable.ayahId, resolved.ayah.id))
    .orderBy(ayahWordsTable.position);
  if (words.length > 0) {
    res.json(words.map((w) => ({ ...w, source: "database" })));
    return;
  }

  try {
    res.json(await fetchQuranComWords(resolved));
  } catch (err) {
    req.log.warn({ err }, "Quran.com word fallback failed");
    res.json([]);
  }
});

type QuranComPageVerse = {
  verse_key?: string;
  verse_number?: number;
  juz_number?: number;
  page_number?: number;
  hizb_number?: number;
  ruku_number?: number;
  rub_el_hizb_number?: number;
  sajdah_number?: number | null;
  words?: QuranComWord[];
};

/**
 * Real 604-page mushaf layout. Quran.com supplies the Uthmani word text, the
 * printed line number, transliteration and word translation; we merge in the
 * local translation by verse key so the page mode is useful in both languages.
 */
router.get("/quran/pages/:page", async (req, res): Promise<void> => {
  const page = parseInt(String(req.params.page), 10);
  const mushaf = Math.min(20, Math.max(1, parseInt(String(req.query.mushaf ?? "1"), 10) || 1));
  if (!Number.isFinite(page) || page < 1 || page > 604) {
    res.status(400).json({ error: "Page must be between 1 and 604" });
    return;
  }

  const cacheKey = page * 100 + mushaf;
  const cached = pageCache.get(cacheKey);
  if (cached && Date.now() - cached.at < PAGE_CACHE_MS) {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json(cached.payload);
    return;
  }

  try {
    const url =
      `${QURAN_API}/verses/by_page/${page}?words=true&mushaf=${mushaf}` +
      `&word_fields=text_uthmani,transliteration,translation&per_page=50`;
    const response = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!response.ok) {
      res.status(502).json({ error: "Quran.com page request failed" });
      return;
    }
    const data = (await response.json()) as { verses?: QuranComPageVerse[] };
    const meta = await ayahMeta();

    const verses = (data.verses ?? []).map((verse) => {
      const verseKey = verse.verse_key ?? "";
      const [surahPart, ayahPart] = verseKey.split(":");
      const surahNumber = parseInt(surahPart ?? "", 10);
      const ayahNumber = parseInt(ayahPart ?? "", 10);
      const metaRow = meta.get(verseKey);
      return {
        id: metaRow?.id ?? 0,
        verseKey,
        surahNumber: Number.isFinite(surahNumber) ? surahNumber : 0,
        ayahNumber: Number.isFinite(ayahNumber) ? ayahNumber : verse.verse_number ?? 0,
        surahName: metaRow?.surahName ?? "",
        surahNameArabic: metaRow?.surahNameArabic ?? "",
        surahAyahCount: metaRow?.surahAyahCount ?? 0,
        translation: metaRow?.translation ?? "",
        footnotes: metaRow?.footnotes ?? "",
        juzNumber: verse.juz_number ?? 0,
        pageNumber: verse.page_number ?? page,
        hizbNumber: verse.hizb_number ?? 0,
        rukuNumber: verse.ruku_number ?? 0,
        rubElHizbNumber: verse.rub_el_hizb_number ?? 0,
        sajdahNumber: verse.sajdah_number ?? null,
        words: (verse.words ?? [])
          .filter((w) => (w.char_type_name ?? "word") === "word")
          .map((w, index) => ({
            position: w.position ?? index + 1,
            lineNumber: (w as { line_number?: number }).line_number ?? 0,
            arabicText: w.text_uthmani ?? w.text ?? "",
            textUthmani: w.text_uthmani ?? w.text ?? "",
            text: w.text ?? "",
            translation: w.translation?.text ?? "",
            transliteration: w.transliteration?.text ?? "",
            charType: w.char_type_name ?? "word",
          })),
      };
    });

    const payload = {
      page,
      totalPages: 604,
      mushaf,
      pageMeta: (() => {
        const first = verses[0];
        const last = verses[verses.length - 1];
        const lastMeta = last ? meta.get(last.verseKey) : undefined;
        return {
          firstVerseKey: first?.verseKey ?? "",
          lastVerseKey: last?.verseKey ?? "",
          surahNumber: first?.surahNumber ?? 0,
          surahName: first?.surahName ?? "",
          surahNameArabic: first?.surahNameArabic ?? "",
          juzNumber: first?.juzNumber ?? 0,
          hizbNumber: first?.hizbNumber ?? 0,
          startsSurah: first?.ayahNumber === 1,
          endsSurah: Boolean(last && lastMeta && last.ayahNumber === lastMeta.surahAyahCount),
        };
      })(),
      verses,
      source: {
        id: "quran.com-api-v4",
        name: "Quran.com API v4 — verses by page",
        url: "https://api.quran.com",
        note:
          "Page layout, Uthmani word text, transliteration and word translation come from Quran.com. The verse translation is the local QuranEnc English Saheeh edition.",
      },
    };
    pageCache.set(cacheKey, { at: Date.now(), payload });
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json(payload);
  } catch (err) {
    req.log.error({ err, page }, "Mushaf page fetch failed");
    res.status(503).json({ error: "Mushaf page unavailable" });
  }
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

/**
 * Classical tafsir tabs. Quran.com publishes these editions through its
 * `/tafsirs/{id}/by_ayah/{surah}:{ayah}` endpoint. The Arabic editions are the
 * original works; the English editions are the named translations. Nothing is
 * generated by Al-Muhandis here — the panel only presents and attributes.
 */
const QURAN_COM_TAFSIRS = [
  { id: 169, name: "Ibn Kathir (Abridged)", author: "Hafiz Ibn Kathir", language: "English", direction: "ltr" },
  { id: 168, name: "Ma'arif al-Qur'an", author: "Mufti Muhammad Shafi", language: "English", direction: "ltr" },
  { id: 16, name: "Tafsir Muyassar", author: "King Fahd Quran Printing Complex", language: "Arabic", direction: "rtl" },
  { id: 15, name: "Tafsir al-Tabari", author: "Imam al-Tabari", language: "Arabic", direction: "rtl" },
  { id: 90, name: "Al-Qurtubi", author: "Imam al-Qurtubi", language: "Arabic", direction: "rtl" },
  { id: 91, name: "Al-Sa'di", author: "Imam Abd al-Rahman al-Sa'di", language: "Arabic", direction: "rtl" },
] as const;

const TAfsirTextCache = new Map<string, { at: number; payload: unknown }>();
const TAFSIR_TEXT_CACHE_MS = 6 * 60 * 60 * 1000;

function decodeHtmlEntities(value: string): string {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#x27;/g, "'")
    .replace(/&#(\d+);/g, (_match, code: string) => String.fromCodePoint(Number(code)));
}

/**
 * The tafsir endpoints return HTML. Convert to safe plain text with paragraph
 * breaks so the SPA never injects third-party markup.
 */
function tafsirHtmlToText(html: string): string {
  return decodeHtmlEntities(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, " ")
      .replace(/<style[\s\S]*?<\/style>/gi, " ")
      .replace(/<\/(?:p|div|h[1-6]|li|blockquote|tr)>/gi, "\n\n")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<li[^>]*>/gi, "• ")
      .replace(/<[^>]+>/g, " "),
  )
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

/**
 * Printed-mushaf artwork. The page SVG and its ayah hit layer are proxied from
 * the pinned quran-svg release so the browser talks to our origin only.
 */
function parseArtworkPage(raw: string): number | null {
  const page = Number.parseInt(raw, 10);
  return Number.isInteger(page) && page >= 1 && page <= 604 ? page : null;
}

router.get("/quran/pages/:page/artwork.svg", async (req, res): Promise<void> => {
  const page = parseArtworkPage(String(req.params.page));
  if (page == null) {
    res.status(400).json({ error: "Page must be between 1 and 604" });
    return;
  }
  try {
    const artwork = await loadMushafArtwork(page);
    res.setHeader("Content-Type", "image/svg+xml; charset=utf-8");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.send(artwork.svg);
  } catch {
    res.status(502).json({ error: "artwork-unavailable", page });
  }
});

router.get("/quran/pages/:page/ayah-map", async (req, res): Promise<void> => {
  const page = parseArtworkPage(String(req.params.page));
  if (page == null) {
    res.status(400).json({ error: "Page must be between 1 and 604" });
    return;
  }
  try {
    const artwork = await loadMushafArtwork(page);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json({
      page: artwork.page,
      viewBox: artwork.viewBox,
      x: artwork.x,
      y: artwork.y,
      width: artwork.width,
      height: artwork.height,
      ink: artwork.ink,
      polygons: artwork.polygons,
      source: MUSHAF_ARTWORK_SOURCE,
    });
  } catch {
    res.status(502).json({ error: "artwork-unavailable", page });
  }
});

router.get("/quran/ayahs/:ayahId/tafsirs", async (req, res): Promise<void> => {
  const resolved = await resolveAyah(String(req.params.ayahId));
  if (!resolved) {
    res.status(404).json({ error: "Ayah not found" });
    return;
  }
  const verseKey = `${resolved.surah.number}:${resolved.ayah.ayahNumber}`;
  const cached = TAfsirTextCache.get(verseKey);
  if (cached && Date.now() - cached.at < TAFSIR_TEXT_CACHE_MS) {
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.json(cached.payload);
    return;
  }

  const results = await Promise.all(
    QURAN_COM_TAFSIRS.map(async (source) => {
      try {
        const response = await fetch(
          `${QURAN_API}/tafsirs/${source.id}/by_ayah/${verseKey}`,
          { signal: AbortSignal.timeout(10000) },
        );
        if (!response.ok) return null;
        const data = (await response.json()) as { tafsir?: { text?: string } };
        const text = tafsirHtmlToText(data.tafsir?.text ?? "");
        if (!text) return null;
        return {
          id: source.id,
          name: source.name,
          author: source.author,
          language: source.language,
          direction: source.direction,
          text,
          source: {
            id: "quran.com-api-v4",
            name: "Quran.com API v4 — tafsir resource",
            url: `https://quran.com/${verseKey}`,
          },
        };
      } catch {
        return null;
      }
    }),
  );

  const available = results.filter((item): item is NonNullable<typeof item> => item !== null);
  if (available.length === 0) {
    res.status(503).json({ error: "Classical tafsir sources are unavailable right now" });
    return;
  }

  const payload = {
    verseKey,
    tafsirs: available,
    note:
      "Classical tafsir text is published by Quran.com. Arabic editions are the original works; English editions are the named translations. Al-Muhandis does not generate or edit these passages.",
  };
  TAfsirTextCache.set(verseKey, { at: Date.now(), payload });
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.json(payload);
});

const RELATED_STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "these", "those",
  "you", "your", "they", "them", "their", "who", "whom", "which", "what",
  "when", "where", "why", "how", "not", "but", "are", "was", "were", "been",
  "have", "has", "had", "will", "would", "shall", "should", "can", "could",
  "may", "might", "must", "all", "any", "some", "such", "into", "over",
  "under", "after", "before", "between", "during", "also", "very", "just",
  "more", "most", "other", "same", "own", "only", "then", "than", "there",
  "here", "upon", "unto", "indeed", "verily", "surely", "those", "him",
  "his", "her", "she", "he", "it", "its", "we", "our", "us", "me", "my",
  "o", "oh", "ye", "thee", "thou", "thy", "lo", "behold",
]);

const RELATED_SIMILARITY_THRESHOLD = 0.5;
const RELATED_CACHE_MS = 6 * 60 * 60 * 1000;
const relatedCache = new Map<string, { at: number; payload: unknown }>();

type RelatedAyahRow = {
  id: number;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  score: number | null;
  signals: Array<"tafsir-cross-reference" | "embedding">;
};

/** Pull the published tafsir texts we already cache, or fetch two editions. */
async function relatedTafsirTexts(verseKey: string): Promise<string[]> {
  const cached = TAfsirTextCache.get(verseKey);
  if (cached) {
    const payload = cached.payload as { tafsirs?: Array<{ text?: string }> };
    const texts = (payload.tafsirs ?? [])
      .map((tafsir) => tafsir.text ?? "")
      .filter(Boolean);
    if (texts.length > 0) return texts;
  }

  const editions = [169, 91];
  const texts = await Promise.all(
    editions.map(async (edition) => {
      try {
        const response = await fetch(
          `${QURAN_API}/tafsirs/${edition}/by_ayah/${verseKey}`,
          { signal: AbortSignal.timeout(6000) },
        );
        if (!response.ok) return "";
        const data = (await response.json()) as { tafsir?: { text?: string } };
        return tafsirHtmlToText(data.tafsir?.text ?? "");
      } catch {
        return "";
      }
    }),
  );
  return texts.filter(Boolean);
}

/**
 * Tafsir passages cite other verses as "2:255", "Quran 2:255" or "٢:٢٥٥".
 * Extract only well-formed surah:ayah pairs and validate them against the
 * imported surah table before resolving.
 */
function extractVerseReferences(
  texts: string[],
): Array<{ surah: number; ayah: number }> {
  const found = new Map<string, { surah: number; ayah: number }>();
  const reference = /(?:^|[^\d])(\d{1,3})\s*[:：]\s*(\d{1,3})(?!\d)/g;
  for (const text of texts) {
    reference.lastIndex = 0;
    let match: RegExpExecArray | null;
    while ((match = reference.exec(text)) !== null) {
      const surah = Number(match[1]);
      const ayah = Number(match[2]);
      if (surah >= 1 && surah <= 114 && ayah >= 1) {
        found.set(`${surah}:${ayah}`, { surah, ayah });
      }
    }
  }
  return [...found.values()];
}

function cosineSimilarity(a: number[], b: number[]): number {
  let dot = 0;
  let normA = 0;
  let normB = 0;
  const length = Math.min(a.length, b.length);
  for (let i = 0; i < length; i += 1) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  if (normA === 0 || normB === 0) return 0;
  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

/**
 * Related verses are now drawn from two named signals:
 *  1. cross-references extracted from the published tafsir editions, and
 *  2. embedding similarity over a lexical candidate pool.
 * The lexical overlap itself is no longer a display signal: it only builds the
 * candidate pool, and anything below the cosine threshold is hidden.
 */
router.get("/quran/ayahs/:ayahId/related", async (req, res): Promise<void> => {
  const resolved = await resolveAyah(String(req.params.ayahId));
  if (!resolved) {
    res.status(404).json({ error: "Ayah not found" });
    return;
  }

  const cacheKey = `${resolved.surah.number}:${resolved.ayah.ayahNumber}`;
  const cached = relatedCache.get(cacheKey);
  if (cached && Date.now() - cached.at < RELATED_CACHE_MS) {
    res.setHeader("Cache-Control", "public, max-age=21600");
    res.json(cached.payload);
    return;
  }

  const tokens = [
    ...new Set(
      resolved.ayah.translation
        .toLowerCase()
        .split(/[^a-z]+/)
        .filter((token) => token.length >= 4 && !RELATED_STOPWORDS.has(token)),
    ),
  ].slice(0, 12);

  try {
    const candidates =
      tokens.length > 0
        ? await db
            .select()
            .from(ayahsTable)
            .where(
              and(
                ne(ayahsTable.id, resolved.ayah.id),
                or(...tokens.map((token) => ilike(ayahsTable.translation, `%${token}%`))),
              ),
            )
            .limit(120)
        : await db
            .select()
            .from(ayahsTable)
            .where(and(eq(ayahsTable.surahId, resolved.ayah.surahId), ne(ayahsTable.id, resolved.ayah.id)))
            .limit(24);

    const surahRows = await db.select().from(surahsTable);
    const surahByDbId = new Map(surahRows.map((surah) => [surah.id, surah]));
    const surahByNumber = new Map(surahRows.map((surah) => [surah.number, surah]));

    // Signal 1 — cross-references cited by the published tafsir.
    const crossReferences: RelatedAyahRow[] = [];
    try {
      const tafsirTexts = await relatedTafsirTexts(cacheKey);
      const references = extractVerseReferences(tafsirTexts).slice(0, 12);
      for (const reference of references) {
        // A tafsir often restates the verse key it is commenting on; that is
        // not a cross-reference.
        if (
          reference.surah === resolved.surah.number &&
          reference.ayah === resolved.ayah.ayahNumber
        ) {
          continue;
        }
        const surah = surahByNumber.get(reference.surah);
        if (!surah || reference.ayah > surah.ayahCount) continue;
        const [ayah] = await db
          .select()
          .from(ayahsTable)
          .where(
            and(
              eq(ayahsTable.surahId, surah.id),
              eq(ayahsTable.ayahNumber, reference.ayah),
            ),
          );
        if (!ayah) continue;
        crossReferences.push({
          id: ayah.id,
          surahId: surah.number,
          surahName: surah.nameTransliterated,
          ayahNumber: ayah.ayahNumber,
          arabicText: ayah.arabicText,
          translation: ayah.translation,
          score: null,
          signals: ["tafsir-cross-reference"],
        });
        if (crossReferences.length >= 4) break;
      }
    } catch (error) {
      req.log.warn({ error }, "Tafsir cross-reference extraction failed");
    }

    // Signal 2 — semantic similarity over the candidate pool.
    const embeddingMatches: RelatedAyahRow[] = [];
    let embeddingModel: string | null = null;
    let embeddingUnavailable = !embeddingConfigured();
    if (!embeddingUnavailable && candidates.length > 0) {
      try {
        const result = await embedTextsWithFallback([
          resolved.ayah.translation,
          ...candidates.map((candidate) => candidate.translation),
        ]);
        embeddingModel = `${result.provider}/${result.model}`;
        const target = result.vectors[0];
        candidates.forEach((ayah, index) => {
          const vector = result.vectors[index + 1];
          if (!target || !vector) return;
          const similarity = cosineSimilarity(target, vector);
          if (similarity < RELATED_SIMILARITY_THRESHOLD) return;
          const surah = surahByDbId.get(ayah.surahId);
          embeddingMatches.push({
            id: ayah.id,
            surahId: surah?.number ?? ayah.surahId,
            surahName: surah?.nameTransliterated ?? "",
            ayahNumber: ayah.ayahNumber,
            arabicText: ayah.arabicText,
            translation: ayah.translation,
            score: Number(similarity.toFixed(3)),
            signals: ["embedding"],
          });
        });
      } catch (error) {
        embeddingUnavailable = true;
        req.log.warn({ error }, "Related-ayah embedding failed");
      }
    }

    embeddingMatches.sort((a, b) => (b.score ?? 0) - (a.score ?? 0));

    // Merge, keeping the tafsir reference first when a verse appears in both.
    const byId = new Map<number, RelatedAyahRow>();
    for (const row of crossReferences) byId.set(row.id, { ...row, signals: [...row.signals] });
    for (const row of embeddingMatches) {
      const existing = byId.get(row.id);
      if (existing) {
        existing.signals.push("embedding");
        existing.score = row.score;
      } else {
        byId.set(row.id, row);
      }
    }

    const related = [...byId.values()]
      .sort((a, b) => {
        const aCross = a.signals.includes("tafsir-cross-reference") ? 1 : 0;
        const bCross = b.signals.includes("tafsir-cross-reference") ? 1 : 0;
        return bCross - aCross || (b.score ?? 0) - (a.score ?? 0);
      })
      .slice(0, 6);

    const methods: string[] = [];
    if (crossReferences.length > 0) methods.push("tafsir-cross-reference");
    if (embeddingMatches.length > 0) methods.push("embedding");
    const note =
      related.length === 0
        ? "No tafsir cross-reference or embedding above the similarity threshold was found, so this panel is hidden."
        : embeddingUnavailable
          ? "Verses cited in the published tafsir editions for this ayah. Embedding similarity is unavailable in this environment, so no semantic matches are shown."
          : `Verses cited in the published tafsir editions, plus verses ranked by embedding similarity (cosine ≥ ${RELATED_SIMILARITY_THRESHOLD.toFixed(2)}, ${embeddingModel ?? "unconfigured"}). Lexical overlap only builds the candidate pool; weak matches are hidden.`;

    const payload = {
      ayahId: resolved.ayah.id,
      verseKey: cacheKey,
      related,
      method: methods.length > 0 ? methods.join("+") : "none",
      embeddingModel,
      similarityThreshold: RELATED_SIMILARITY_THRESHOLD,
      note,
    };

    relatedCache.set(cacheKey, { at: Date.now(), payload });
    res.setHeader("Cache-Control", "public, max-age=21600");
    res.json(payload);
  } catch (error) {
    req.log.warn({ error }, "Related-ayah query failed");
    res.status(503).json({ error: "Related verses unavailable" });
  }
});

router.get("/quran/ayahs/:ayahId/tafseer", async (req, res): Promise<void> => {
  const params = GetAyahTafseerParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const query = GetAyahTafseerQueryParams.safeParse(req.query);
  const requestedSource = query.success ? query.data.source : undefined;
  const source = requestedSource && VALID_TAFSEER_SOURCES.has(requestedSource)
    ? requestedSource
    : "ai-generated";

  const resolved = await resolveAyah(params.data.ayahId);
  if (!resolved) { res.status(404).json({ error: "Ayah not found" }); return; }
  const { ayah, surah } = resolved;
  const ayahDbId = ayah.id;

  // Check DB cache first. Use the resolved database id so old links such as
  // /ayahs/1 read the same cache row as /ayahs/115.
  const results = await db.select().from(tafseerTable).where(eq(tafseerTable.ayahId, ayahDbId));
  const cached = results.find((t) => t.source === source)
    ?? (!requestedSource ? results.find((t) => t.source === "ai-generated") : undefined);

  if (cached && (cached.arabicText || cached.englishText)) {
    res.json(withTafseerMeta(cached));
    return;
  }

  // Official QuranEnc tafsir — Arabic As-Sa'di
  if (source === "ar.saadi") {
    try {
      const passages = await fetchQuranTafsirAyah("arabic_saadi", surah.number, ayah.ayahNumber);
      const arabicText = passages.map((passage) => passage.text).join("\n\n").trim();
      if (!arabicText) { res.status(502).json({ error: "No tafsir data for this verse" }); return; }

      const [inserted] = await db.insert(tafseerTable).values({
        ayahId: ayahDbId,
        source,
        scholarName: "Imam Abd al-Rahman al-Sa'di",
        arabicText,
        englishText: "",
      }).returning();

      const row = inserted ?? { id: 0, ayahId: ayahDbId, source, scholarName: "Imam Abd al-Rahman al-Sa'di", arabicText, englishText: "" };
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
        ayahId: ayahDbId,
        source,
        scholarName: "As-Sa'di — AI-assisted English rendering",
        arabicText,
        englishText,
      }).returning();

      const row = inserted ?? { id: 0, ayahId: ayahDbId, source, scholarName: "As-Sa'di — AI-assisted English rendering", arabicText, englishText };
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
        ayahId: ayahDbId,
        source,
        scholarName: "Muhammad Sadiq (QuranEnc)",
        arabicText: "",
        englishText: amharicText,
      }).returning();

      const row = inserted ?? { id: 0, ayahId: ayahDbId, source, scholarName: "Muhammad Sadiq (QuranEnc)", arabicText: "", englishText: amharicText };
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
      req.log.warn({ ayahId: ayahDbId }, "AI returned empty tafseer content");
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

    const row = inserted ?? { id: 0, ayahId: ayahDbId, source: "ai-generated", scholarName: "AI Scholar (Al-Muhandis)", arabicText: "", englishText: aiText };
    res.json(withTafseerMeta(row));
  } catch (err) {
    req.log.error({ err }, "Tafseer generation failed");
    res.status(503).json({ error: "Tafseer not available" });
  }
});

router.get("/quran/ayahs/:ayahId/related-hadiths", async (req, res): Promise<void> => {
  const params = GetAyahRelatedHadithsParams.safeParse({ ayahId: req.params.ayahId });
  if (!params.success) { res.status(400).json({ error: params.error.message }); return; }
  const resolved = await resolveAyah(params.data.ayahId);
  if (!resolved) { res.status(404).json({ error: "Ayah not found" }); return; }
  const links = await db.select().from(ayahHadithLinksTable).where(eq(ayahHadithLinksTable.ayahId, resolved.ayah.id));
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
