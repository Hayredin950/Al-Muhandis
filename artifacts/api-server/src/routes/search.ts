import { Router, type IRouter } from "express";
import { ilike, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import { db, ayahsTable, hadithsTable, surahsTable, hadithCollectionsTable } from "@workspace/db";
import { chatWithFallback } from "@workspace/integrations-openai-ai-server";
import { SearchQueryParams } from "@workspace/api-zod";

const hasArabic = /[\u0600-\u06FF]/;
const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_ALEFS = /[أإآٱ]/g;

const AI_DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

/**
 * Normalise Arabic for search: strip harakat and Quranic annotation marks,
 * and fold alef variants to a bare alef. This lets a plain query like
 * "الرحمة" match the vowelised Quranic text "ٱلرَّحۡمَة".
 */
function bareArabic(term: string): string {
  return term
    .replace(ARABIC_MARKS, "")
    .replace(ARABIC_ALEFS, "ا")
    .replace(/اة/g, "وة");
}

function arabicExpr(column: AnyColumn, term: string): SQL {
  return sql`replace(regexp_replace(regexp_replace(${column}, '[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]', '', 'g'), '[أإآٱ]', 'ا', 'g'), 'اة', 'وة') ILIKE ${`%${bareArabic(term)}%`}`;
}

// Words that carry no retrieval value in natural-language questions.
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "with",
  "from", "by", "is", "are", "was", "were", "be", "been", "being", "who",
  "whom", "whose", "which", "that", "this", "these", "those", "it", "its",
  "he", "she", "they", "them", "his", "her", "their", "there", "here",
  "what", "when", "where", "why", "how", "all", "any", "some", "such",
  "about", "into", "over", "under", "after", "before", "between", "during",
  "do", "does", "did", "can", "could", "should", "would", "will", "shall",
  "may", "might", "must", "not", "no", "than", "then", "so", "if", "as",
  "also", "very", "just", "more", "most", "other", "same", "own", "only",
  "me", "my", "we", "our", "you", "your", "us", "i",
]);

/**
 * Small synonym map for the natural-language questions users actually type.
 * Synonyms only widen retrieval; the final ranking still requires a real
 * token overlap with the source text, so this cannot invent a result.
 */
const SYNONYMS: Record<string, string[]> = {
  people: ["person", "persons", "man", "men", "human"],
  person: ["people", "persons", "man", "men"],
  shade: ["shadow", "shadows"],
  shadow: ["shade", "shadows"],
  throne: ["arsh"],
  prayer: ["salah", "salat", "prayers"],
  salah: ["prayer", "salat"],
  fast: ["fasting", "sawm"],
  fasting: ["fast", "sawm"],
  charity: ["sadaqah", "zakat", "almsgiving"],
  patience: ["sabr", "patient"],
  paradise: ["jannah", "heaven"],
  hell: ["jahannam", "fire"],
  mercy: ["rahmah", "merciful"],
  forgiveness: ["forgive", "pardon"],
  intention: ["niyyah", "intentions"],
  knowledge: ["ilm", "learn"],
  parents: ["mother", "father"],
  marriage: ["marry", "nikah", "wife", "husband"],
  death: ["died", "dying", "deceased"],
};

function tokenize(query: string): string[] {
  const raw = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOPWORDS.has(t));

  const expanded: string[] = [];
  for (const token of raw) {
    expanded.push(token);
    for (const synonym of SYNONYMS[token] ?? []) expanded.push(synonym);
  }
  // Keep the original token order, de-duplicate, and cap the query size.
  return [...new Set(expanded)].slice(0, 16);
}

function tokenCondition(column: AnyColumn, term: string): SQL {
  return hasArabic.test(term)
    ? arabicExpr(column, term)
    : ilike(column, `%${term}%`);
}

function rowTokens(row: Record<string, unknown>): string {
  return [
    row.translation,
    row.arabicText,
    row.transliteration,
    row.narrator,
    row.collectionName,
  ]
    .filter((v): v is string => typeof v === "string")
    .join(" ")
    .toLowerCase();
}

function scoreMatch(haystack: string, tokens: string[]): number {
  let hits = 0;
  for (const token of tokens) {
    const needle = hasArabic.test(token) ? bareArabic(token) : token;
    if (haystack.includes(needle)) hits += 1;
  }
  return hits;
}

/**
 * Weighted ranking. A plain hit count lets ubiquitous words such as "Allah"
 * outvote the distinctive word that actually identifies the verse. Computing
 * document frequency over the candidate set and weighting by inverse document
 * frequency favours the rare, specific term. Tie-break on the shorter text so a
 * concise verse beats a long one that merely repeats a common word.
 */
function rankByWeight(rows: Record<string, unknown>[], tokens: string[]) {
  const haystacks = rows.map(rowTokens);
  const total = haystacks.length || 1;
  const weights = new Map<string, number>();
  for (const token of tokens) {
    const needle = hasArabic.test(token) ? bareArabic(token) : token;
    let df = 0;
    for (const haystack of haystacks) if (haystack.includes(needle)) df += 1;
    weights.set(token, Math.log((total + 1) / (df + 1)) + 0.1);
  }
  return rows
    .map((row, index) => {
      const haystack = haystacks[index]!;
      let score = 0;
      let hits = 0;
      for (const token of tokens) {
        const needle = hasArabic.test(token) ? bareArabic(token) : token;
        if (haystack.includes(needle)) {
          score += weights.get(token) ?? 0;
          hits += 1;
        }
      }
      return { row, score, hits, length: haystack.length };
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.hits - a.hits ||
        a.length - b.length,
    );
}

const router: IRouter = Router();

router.get("/search", async (req, res): Promise<void> => {
  const query = SearchQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { q, type } = query.data;
  const searchType = type ?? "all";
  const tokens = tokenize(q);
  const effectiveTokens = tokens.length > 0 ? tokens : [q.toLowerCase()];
  const minimumHits = Math.max(
    1,
    Math.ceil(Math.min(effectiveTokens.length, 8) * 0.25),
  );

  type AyahResult = {
    id: number; surahId: number; surahName: string; ayahNumber: number;
    arabicText: string; translation: string; transliteration: string;
    juzNumber: number; pageNumber: number; audioUrl: string | null;
  };
  type HadithResult = {
    id: number; collectionId: string; collectionName: string; hadithNumber: string;
    arabicText: string; translation: string; grade: string; gradeReason: string;
    narrator: string; topics: string[];
  };

  let ayahs: AyahResult[] = [];
  let hadiths: HadithResult[] = [];
  let aiInsight: string | null = null;

  if (searchType === "all" || searchType === "quran") {
    const surahs = await db.select().from(surahsTable);
    const surahByDbId = new Map(surahs.map((s) => [s.id, s]));

    // Broad OR retrieval, then rank in application code. Requiring every word
    // to appear verbatim made natural questions return zero even when the
    // narration used "persons" instead of "people" and "shade" for "shadow".
    // The Quran table is small (6,236 rows), so pull every matching ayah
    // instead of a physical-order slice. The old `.limit(120)` silently
    // excluded every later surah from ranking, which made natural questions
    // about al-Ikhlas or al-Kawthar impossible to answer.
    const foundAyahs = await db
      .select()
      .from(ayahsTable)
      .where(
        or(
          ...effectiveTokens.flatMap((token) => [
            tokenCondition(ayahsTable.translation, token),
            tokenCondition(ayahsTable.transliteration, token),
            tokenCondition(ayahsTable.arabicText, token),
          ]),
        ),
      );

    const mappedAyahs = foundAyahs.map((ayah) => {
      const surah = surahByDbId.get(ayah.surahId);
      return {
        ...ayah,
        // The Quran reader routes by surah *number*; exposing the DB's
        // internal id here sent every search result to /quran/115.
        surahId: surah?.number ?? ayah.surahId,
        surahName: surah?.nameTransliterated ?? "",
      };
    });

    ayahs = rankByWeight(mappedAyahs, effectiveTokens)
      .filter(({ hits }) => hits >= minimumHits)
      .slice(0, 15)
      .map(({ row }) => row as AyahResult);
  }

  if (searchType === "all" || searchType === "hadith") {
    const collections = await db.select().from(hadithCollectionsTable);
    const nameById = new Map(collections.map((c) => [c.id, c.name]));

    const foundHadiths = await db
      .select()
      .from(hadithsTable)
      .where(
        or(
          ...effectiveTokens.flatMap((token) => [
            tokenCondition(hadithsTable.translation, token),
            tokenCondition(hadithsTable.arabicText, token),
            tokenCondition(hadithsTable.narrator, token),
          ]),
        ),
      )
      .limit(200);

    const phrase = q.toLowerCase().trim();
    hadiths = foundHadiths
      .map((h) => {
        const row = {
          ...h,
          collectionName: nameById.get(h.collectionId) ?? h.collectionId,
          topics: h.topics ?? [],
        };
        const haystack = rowTokens(row);
        const phraseBonus = phrase.length > 4 && haystack.includes(phrase) ? 3 : 0;
        return { row, score: scoreMatch(haystack, effectiveTokens) + phraseBonus };
      })
      .filter(({ score }) => score >= minimumHits)
      .sort((a, b) => b.score - a.score)
      .slice(0, 30)
      .map(({ row }) => row);
  }

  // AI insight when keyword results are sparse — uses the NVIDIA → Gemini →
  // OpenAI fallback chain, never a hard-coded single provider. The response
  // carries the exact required disclaimer; the UI must show it beside the text.
  if (ayahs.length + hadiths.length < 3 && q.length > 4) {
    try {
      const completion = await chatWithFallback({
        messages: [
          {
            role: "system",
            content:
              "You are an Islamic research assistant. When given a search query, provide 3-5 directly relevant Quranic verses (with surah:ayah) and 2-3 relevant hadiths that address the topic. Only cite narrations you are confident exist; say when you are unsure. Be concise and scholarly.",
          },
          {
            role: "user",
            content: `Islamic knowledge search: "${q}"\n\nProvide relevant Quran verses and hadiths addressing this topic, with brief explanations.`,
          },
        ],
        maxTokens: 600,
      });

      aiInsight = completion.text || null;
    } catch {
      aiInsight = null;
    }
  }

  res.json({
    query: q,
    ayahs,
    hadiths,
    total: ayahs.length + hadiths.length,
    aiInsight,
    aiDisclaimer: aiInsight ? AI_DISCLAIMER : undefined,
  });
});

export default router;
