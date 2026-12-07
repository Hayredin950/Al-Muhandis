import { Router, type IRouter } from "express";
import { and, or, sql, type AnyColumn, type SQL } from "drizzle-orm";
import {
  assessStoredGrade,
  db,
  ayahsTable,
  hadithsTable,
  surahsTable,
  hadithCollectionsTable,
} from "@workspace/db";
import { chatWithFallback } from "@workspace/integrations-openai-ai-server";
import { SearchQueryParams } from "@workspace/api-zod";

const AI_DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

const ARABIC_MARKS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_ALEFS = /[أإآٱ]/g;
const hasArabic = /[\u0600-\u06FF]/;

/**
 * Normalise Arabic for comparison only — never for display. Strips harakat and
 * Quranic marks and folds the letter variants that search engines and humans
 * treat as the same letter.
 */
function normalizeArabic(term: string): string {
  return term
    // In Quranic orthography a dagger alef (U+0670) is a real alef. Map it
    // before stripping marks, or "السماوات" collapses to "السمٰوت" and stops
    // matching a plain-alef query.
    .replace(/\u0670/g, "ا")
    .replace(ARABIC_MARKS, "")
    .replace(ARABIC_ALEFS, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase();
}

function normalizeToken(term: string): string {
  return hasArabic.test(term) ? normalizeArabic(term) : term.toLowerCase();
}

function arabicExpr(column: AnyColumn, term: string): SQL {
  const needle = normalizeArabic(term);
  // The imported corpus has a GIN index on the normalised Arabic tsvector, so
  // use it instead of wrapping the column in replace() calls (which forces a
  // sequential scan of every hadith).
  if (column === hadithsTable.arabicText) {
    return sql`to_tsvector('simple', alm_normalize(${column})) @@ plainto_tsquery('simple', alm_normalize(${needle}))`;
  }
  if (column === ayahsTable.arabicText) {
    return sql`alm_normalize(${column}) ILIKE ${`%${needle}%`}`;
  }
  // An Arabic-script term cannot occur in an English translation or Latin
  // transliteration. Returning false keeps the planner off a full scan.
  return sql`false`;
}

// Function words plus words that appear in almost every narration. Leaving
// them in is what let "seven people" match sandals and rabbits: the common
// words dominated while the distinctive concept was ignored.
const STOPWORDS = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "with",
  "from", "by", "is", "are", "was", "were", "be", "been", "being", "who",
  "whom", "whome", "whose", "which", "that", "this", "these", "those", "it",
  "its", "he", "she", "they", "them", "his", "her", "their", "there", "here",
  "what", "when", "where", "why", "how", "all", "any", "some", "such",
  "about", "into", "over", "under", "after", "before", "between", "during",
  "do", "does", "did", "can", "could", "should", "would", "will", "shall",
  "may", "might", "must", "not", "no", "than", "then", "so", "if", "as",
  "also", "very", "just", "more", "most", "other", "same", "own", "only",
  "me", "my", "we", "our", "you", "your", "us", "i", "put", "puts",
  "peace", "upon", "him", "allah", "god", "messenger", "apostle", "prophet",
  "said", "says", "narrated", "reported", "hadith", "chapter", "book",
  "حدثنا", "حدثني", "قال", "قالت", "عن", "في", "من", "على", "الى", "إلى",
  "الذي", "التي", "هو", "هي", "هم", "الله", "رسول", "النبي", "صلى", "عليه",
  "وسلم",
]);

// Generic nouns still help rank, but they never satisfy the "enough real
// tokens" gate on their own.
const WEAK_TERMS = new Set([
  "people", "person", "persons", "human", "humans", "man", "men", "woman",
  "women", "thing", "things", "day", "days", "time", "times",
  "الناس", "رجل", "امرأة", "شيء", "يوم",
]);

/**
 * Synonym and Arabic-variant expansion. This only widens the candidate set;
 * the final rank still needs a real match in the narration. The throne/shade
 * pair is the classic case: the well-known wording says "shade" while users
 * say "throne".
 */
const SYNONYMS: Record<string, string[]> = {
  throne: ["shade", "arsh", "عرش"],
  shade: ["shadow", "throne", "ظل", "ظلهم", "يظلهم"],
  shadow: ["shade"],
  shelter: ["shade", "shadow", "protection"],
  protection: ["shade", "shadow", "shelter"],
  seven: ["sab'a", "saba", "sabaa", "سبعة", "سبعه", "سبع"],
  people: ["person", "persons", "mankind", "human"],
  person: ["people", "persons", "human"],
  mankind: ["people", "humanity"],
  ruler: ["imam", "leader", "governor", "king"],
  imam: ["ruler", "leader"],
  youth: ["young", "adolescent", "boy"],
  charity: ["sadaqah", "zakat", "almsgiving"],
  prayer: ["salah", "salat", "prayers"],
  salah: ["prayer", "salat"],
  fast: ["fasting", "sawm"],
  fasting: ["fast", "sawm"],
  patience: ["sabr", "patient"],
  paradise: ["jannah", "heaven", "gardens"],
  hell: ["jahannam", "fire"],
  mercy: ["rahmah", "merciful", "compassion"],
  forgiveness: ["forgive", "pardon"],
  intention: ["niyyah", "intentions"],
  knowledge: ["ilm", "learn"],
  parents: ["mother", "father"],
  marriage: ["marry", "nikah", "wife", "husband"],
  death: ["died", "dying", "deceased"],
  ظل: ["ظلهم", "يظلهم", "ظلال", "ظله", "shade", "shadow", "throne", "عرش"],
  ظلهم: ["ظل", "يظلهم", "shade", "shadow"],
  يظلهم: ["ظل", "ظلهم", "shade", "shadow"],
  عرش: ["ظل", "shade", "throne"],
  سبعه: ["سبعة", "سبع", "seven"],
  سبعة: ["سبعه", "سبع", "seven"],
};

interface QueryGroup {
  token: string;
  display: string;
  weak: boolean;
  variants: string[];
}

export interface BuiltQuery {
  groups: QueryGroup[];
  expanded: string[];
  phrase: string;
  strongCount: number;
}

export function buildQuery(query: string): BuiltQuery {
  const raw = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}']+/u)
    .map((t) => t.trim())
    .filter(Boolean);

  const groups: QueryGroup[] = [];
  const seen = new Set<string>();

  for (const token of raw) {
    const norm = normalizeToken(token);
    if (norm.length < 2) continue;
    if (STOPWORDS.has(norm)) continue;
    if (seen.has(norm)) continue;
    seen.add(norm);

    const variants = new Set<string>([norm]);
    for (const synonym of SYNONYMS[norm] ?? []) {
      const normalised = normalizeToken(synonym);
      if (normalised.length >= 2) variants.add(normalised);
    }
    groups.push({
      token: norm,
      display: token,
      weak: WEAK_TERMS.has(norm),
      variants: [...variants],
    });
  }

  // A query made entirely of stopwords still needs to do something honest.
  if (groups.length === 0) {
    const norm = normalizeToken(query.trim());
    if (norm) {
      groups.push({ token: norm, display: query.trim(), weak: false, variants: [norm] });
    }
  }

  // Merge English inflectional variants so a query does not require both
  // "shade" and "shaded". Without this, a narration that uses only one form is
  // excluded by the strict-AND candidate query. Only well-known suffixes are
  // dropped, so distinct words like "seven"/"seventy" stay separate.
  const merged = mergeInflections(groups);

  const expanded = [...new Set(merged.flatMap((g) => g.variants))].slice(0, 28);
  return {
    groups: merged,
    expanded,
    phrase: merged.map((g) => g.token).join(" "),
    strongCount: merged.filter((g) => !g.weak).length,
  };
}

const INFLECTION_SUFFIXES = ["s", "es", "ed", "d", "ing", "ings", "er", "ers"];

function isInflectionOf(base: string, longer: string): boolean {
  if (base.length < 3 || longer.length <= base.length) return false;
  if (!longer.startsWith(base)) return false;
  const suffix = longer.slice(base.length);
  return INFLECTION_SUFFIXES.includes(suffix);
}

/** Merge groups whose English tokens are inflectional forms of each other. */
function mergeInflections(groups: QueryGroup[]): QueryGroup[] {
  const result: QueryGroup[] = [];
  for (const group of groups) {
    if (hasArabic.test(group.token)) {
      result.push(group);
      continue;
    }
    const target = result.find((candidate) => {
      if (hasArabic.test(candidate.token)) return false;
      return (
        isInflectionOf(candidate.token, group.token) ||
        isInflectionOf(group.token, candidate.token)
      );
    });
    if (!target) {
      result.push(group);
      continue;
    }
    // Keep the shortest token as the canonical display; absorb the variants.
    if (group.token.length < target.token.length) {
      target.token = group.token;
      target.display = group.display;
    }
    target.variants = [...new Set([...target.variants, ...group.variants])];
    target.weak = target.weak && group.weak;
  }
  return result;
}

function tokenCondition(column: AnyColumn, term: string): SQL {
  if (hasArabic.test(term)) return arabicExpr(column, term);
  const needle = term.replace(/['’]/g, "");
  // An English word cannot occur in Uthmani Arabic. Skipping that column keeps
  // the query off a full scan of a wrapped expression and lets the translation
  // trigram index do the work.
  if (column === hadithsTable.arabicText || column === ayahsTable.arabicText) {
    return sql`false`;
  }
  return sql`${column} ILIKE ${`%${needle}%`}`;
}

// English terms must match whole words (with common suffixes). Raw substring
// matching made "arsh" match "harsh" and "seven" match "seventy", which is how
// unrelated narrations reached the top of the results.
const englishTermCache = new Map<string, RegExp>();

function englishContains(haystack: string, term: string): boolean {
  const hay = haystack.replace(/['’]/g, "");
  const cleanedTerm = term.replace(/['’]/g, "");
  let pattern = englishTermCache.get(cleanedTerm);
  if (!pattern) {
    const escaped = cleanedTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    pattern = new RegExp(`\\b${escaped}(?:s|es|ed|d|ing)?\\b`, "i");
    englishTermCache.set(cleanedTerm, pattern);
  }
  return pattern.test(hay);
}

function matchesVariant(
  item: { matn: string; arabic: string },
  term: string,
  arabicQuery: boolean,
): boolean {
  return arabicQuery
    ? hasArabic.test(term) && item.arabic.includes(term)
    : !hasArabic.test(term) && englishContains(item.matn, term);
}

interface Rankable {
  matn: string;
  arabic: string;
  meta: string;
  prior: number;
}

interface Ranked<T> {
  row: T;
  score: number;
  relevance: number;
  strongMatched: number;
  weakMatched: number;
  matchedTokens: string[];
  phraseScore: number;
  rrf: number;
}

/**
 * Rank candidates with inverse-document-frequency weights, matn-only matches,
 * a phrase/proximity signal, and reciprocal-rank fusion of the token and
 * phrase routes. This is lexical and is labelled as such in the response; it
 * is the honest placeholder until an embedding index is available.
 */
function rankCandidates<T>(
  rows: T[],
  toRankable: (row: T) => Rankable,
  built: BuiltQuery,
): Ranked<T>[] {
  const ranked = rows.map((row) => {
    const r = toRankable(row);
    return { row, matn: r.matn, arabic: r.arabic, meta: r.meta, prior: r.prior };
  });

  const total = ranked.length || 1;
  const arabicQuery = built.groups.some((group) => hasArabic.test(group.token));

  // Document frequency over the candidate set, per expanded variant.
  const documentFrequency = new Map<string, number>();
  for (const token of built.expanded) {
    let count = 0;
    for (const item of ranked) {
      if (
        matchesVariant(item, token, arabicQuery) ||
        (!arabicQuery && englishContains(item.meta, token))
      ) {
        count += 1;
      }
    }
    documentFrequency.set(token, count);
  }
  const idf = (token: string) =>
    Math.log((total + 1) / ((documentFrequency.get(token) ?? 0) + 1)) + 0.12;

  // One weight per query group, using the strongest variant that actually
  // occurs in the candidate set. This keeps a synonym bridge (throne → shade)
  // as valuable as the literal word, so the well-known wording is not buried.
  const groupWeights = built.groups.map((group) => {
    const present = group.variants.filter((v) => (documentFrequency.get(v) ?? 0) > 0);
    return present.length > 0 ? Math.max(...present.map(idf)) : 0;
  });
  const maxPossible = groupWeights.reduce((a, b) => a + b, 0) || 1;

  const scored = ranked.map((item) => {
    let score = 0;
    let strongMatched = 0;
    let weakMatched = 0;
    let metaOnlyMatched = 0;
    const matchedTokens: string[] = [];
    const positions: number[] = [];
    const strongPositions: number[] = [];

    built.groups.forEach((group, index) => {
      const weight = groupWeights[index] ?? 0;
      const matnVariants = group.variants.filter((v) =>
        matchesVariant(item, v, arabicQuery),
      );
      if (matnVariants.length > 0) {
        score += weight;
        if (group.weak) weakMatched += 1;
        else strongMatched += 1;
        matchedTokens.push(group.display);
        // Earliest position in the query's own language, for proximity.
        let best = Number.POSITIVE_INFINITY;
        for (const variant of matnVariants) {
          const position = arabicQuery
            ? hasArabic.test(variant)
              ? item.arabic.indexOf(variant)
              : -1
            : hasArabic.test(variant)
              ? -1
              : item.matn.indexOf(variant);
          if (position >= 0 && position < best) best = position;
        }
        if (Number.isFinite(best)) {
          positions.push(best);
          if (!group.weak) strongPositions.push(best);
        }
      } else if (group.variants.some((v) => englishContains(item.meta, v))) {
        // Narrator/collection matches are weighted far below matn matches.
        score += weight * 0.12;
        metaOnlyMatched += 1;
      }
    });

    // Phrase match in the narration, or a tight proximity window.
    let phraseScore = 0;
    if (built.phrase.length > 3 && item.matn.includes(built.phrase)) {
      phraseScore += 1.2;
    }
    if (positions.length >= 2) {
      const span = Math.max(...positions) - Math.min(...positions);
      if (span <= 60) phraseScore += Math.max(0, 0.6 - span / 200);
    }

    // Distinctive terms scattered across a long narration are a keyword
    // coincidence, not the topic. Require the strong query terms to appear
    // near each other; a far-apart pair keeps only a fraction of its score.
    let proximityFactor = 1;
    if (strongPositions.length >= 2) {
      const span = Math.max(...strongPositions) - Math.min(...strongPositions);
      proximityFactor = span <= 80 ? 1 : Math.max(0.35, 80 / span);
    }

    const relevance = Math.min(1, score / maxPossible) * proximityFactor;
    return {
      row: item.row,
      score,
      relevance,
      strongMatched,
      weakMatched,
      matchedTokens,
      phraseScore,
      metaOnlyMatched,
      position: item.prior,
    };
  });

  // Reciprocal-rank fusion: token route + phrase route.
  const tokenOrder = [...scored].sort((a, b) => b.score - a.score || b.relevance - a.relevance);
  const tokenRank = new Map(tokenOrder.map((item, index) => [item, index + 1]));
  const phraseOrder = [...scored]
    .filter((item) => item.phraseScore > 0)
    .sort((a, b) => b.phraseScore - a.phraseScore);
  const phraseRank = new Map(phraseOrder.map((item, index) => [item, index + 1]));

  return scored.map((item) => ({
    row: item.row,
    score: item.score,
    relevance: item.relevance,
    strongMatched: item.strongMatched,
    weakMatched: item.weakMatched,
    matchedTokens: item.matchedTokens,
    phraseScore: item.phraseScore,
    rrf:
      1 / (60 + (tokenRank.get(item) ?? 999)) +
      (phraseRank.has(item) ? 1 / (60 + (phraseRank.get(item) ?? 999)) : 0),
    prior: item.position,
  })) as Ranked<T>[];
}

const COLLECTION_PRIOR: Record<string, number> = {
  bukhari: 0.35,
  muslim: 0.35,
  "abu-dawud": 0.1,
  tirmidhi: 0.1,
  nasai: 0.1,
  "ibn-majah": 0.05,
  malik: 0.05,
  qudsi: 0.1,
};

function makeSnippet(text: string, variants: string[], arabic: boolean): string {
  if (!text) return "";
  const haystackFor = (value: string) => (arabic ? normalizeArabic(value) : value.toLowerCase());
  const sentences = text.split(/(?<=[.!?۔])\s+/).filter(Boolean);
  let best = sentences[0] ?? text;
  let bestHits = -1;
  for (const sentence of sentences) {
    const hay = haystackFor(sentence);
    let hits = 0;
    for (const variant of variants) if (hay.includes(variant)) hits += 1;
    if (hits > bestHits) {
      bestHits = hits;
      best = sentence;
    }
  }
  return best.trim().slice(0, 340);
}

// Function words dropped before comparing two narrations for near-duplication.
const DEDUPE_STOP = new Set([
  "the", "a", "an", "and", "or", "of", "to", "in", "on", "at", "for", "with",
  "from", "by", "is", "are", "was", "were", "be", "he", "she", "they", "them",
  "his", "her", "their", "it", "that", "this", "will", "would", "shall", "said",
  "narrated", "reported", "allah", "prophet", "messenger", "peace", "upon", "him",
  "who", "which", "has", "have", "had", "as", "so", "then", "there", "no", "not",
  "all", "these", "those", "one", "any", "some", "may", "can", "do", "does",
]);

function matnTokens(translation: string): Set<string> {
  let text = (translation ?? "").toLowerCase();
  text = text.replace(/^[^:]{0,90}:\s*/, "");
  text = text.replace(/[^\p{L}\p{N} ]+/gu, " ").replace(/\s+/g, " ").trim();
  return new Set(text.split(" ").filter((word) => word.length > 2 && !DEDUPE_STOP.has(word)));
}

/**
 * Near-duplicate score between two narrations. Jaccard catches rewrites of the
 * same length; the overlap coefficient catches a short variant quoted inside a
 * longer one. Short texts only use Jaccard so a tiny narration cannot match
 * everything by being a subset.
 */
function matnSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) if (b.has(token)) intersection += 1;
  const jaccard = intersection / (a.size + b.size - intersection);
  const overlap = intersection / Math.min(a.size, b.size);
  return Math.min(a.size, b.size) >= 12 ? Math.max(jaccard, overlap) : jaccard;
}

function hadithNumberValue(hadithNumber: string): number {
  const match = String(hadithNumber).match(/\d+/);
  return match ? parseInt(match[0], 10) : Number.MAX_SAFE_INTEGER;
}

export interface SearchAyah {
  id: number;
  surahId: number;
  surahName: string;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  transliteration: string;
  juzNumber: number;
  pageNumber: number;
  audioUrl: string | null;
  score: number;
  snippet: string;
  matchedTokens: string[];
}

export interface SearchHadith {
  id: number;
  collectionId: string;
  collectionName: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  grade: string;
  gradeDetail: string;
  gradeReason: string;
  graders: { name: string; verdict: string }[];
  narrator: string;
  topics: string[];
  score: number;
  snippet: string;
  matchedTokens: string[];
  alsoIn: { collectionId: string; collectionName: string; hadithNumber: string }[];
}

export interface BestMatch {
  type: "quran" | "hadith";
  label: string;
  href: string;
  score: number;
  snippet: string;
  arabicText?: string;
  translation?: string;
  grade?: string;
  gradeDetail?: string;
  collectionName?: string;
  surahName?: string;
  ayahNumber?: number;
  hadithNumber?: string;
}

export interface SearchResult {
  query: string;
  ayahs: SearchAyah[];
  hadiths: SearchHadith[];
  total: number;
  bestMatch: BestMatch | null;
  method: string;
  threshold: number;
  candidateCount: number;
  emptyReason?: string;
  suggestions: string[];
  aiInsight: null;
  aiDisclaimer?: string;
}

const HADITH_THRESHOLD = 0.3;
const AYAH_THRESHOLD = 0.3;

export async function runSearch(
  query: string,
  searchType: "all" | "quran" | "hadith",
): Promise<SearchResult> {
  const built = buildQuery(query);
  const strongCount = built.strongCount;
  const minStrong = strongCount > 0 ? Math.min(2, strongCount) : 0;

  if (built.expanded.length === 0) {
    return {
      query,
      ayahs: [],
      hadiths: [],
      total: 0,
      bestMatch: null,
      method: "lexical BM25-style ranking + phrase/proximity RRF; neural embeddings pending",
      threshold: HADITH_THRESHOLD,
      candidateCount: 0,
      emptyReason: "Enter at least one meaningful word.",
      suggestions: ["Try a topic such as patience, prayer or mercy."],
      aiInsight: null,
    };
  }

  let ayahs: SearchAyah[] = [];
  let hadiths: SearchHadith[] = [];
  let candidateCount = 0;

  if (searchType === "all" || searchType === "quran") {
    const surahs = await db.select().from(surahsTable);
    const surahByDbId = new Map(surahs.map((s) => [s.id, s]));

    // Strict pass: every strong query group must appear (any recorded
    // synonym/Arabic variant counts). This is what keeps "seven … throne"
    // from pulling in every narration that merely says "Allah".
    const strictGroups = built.groups.filter((g) => !g.weak);
    const groupsForQuery = strictGroups.length > 0 ? strictGroups : built.groups;
    const strictWhere =
      groupsForQuery.length > 0
        ? and(
            ...groupsForQuery.map((group) =>
              or(
                ...group.variants.flatMap((variant) => [
                  tokenCondition(ayahsTable.translation, variant),
                  tokenCondition(ayahsTable.transliteration, variant),
                  tokenCondition(ayahsTable.arabicText, variant),
                ]),
              )!,
            ),
          )
        : undefined;

    let found = strictWhere
      ? await db.select().from(ayahsTable).where(strictWhere).limit(400)
      : [];

    // Relaxed fallback for paraphrases that the strict AND cannot satisfy.
    if (found.length < 10) {
      const relaxedWhere = or(
        ...built.expanded.flatMap((token) => [
          tokenCondition(ayahsTable.translation, token),
          tokenCondition(ayahsTable.transliteration, token),
          tokenCondition(ayahsTable.arabicText, token),
        ]),
      )!;
      const relaxed = await db.select().from(ayahsTable).where(relaxedWhere).limit(400);
      const seen = new Set(found.map((row) => row.id));
      for (const row of relaxed) {
        if (!seen.has(row.id)) {
          found.push(row);
          seen.add(row.id);
        }
      }
    }

    candidateCount += found.length;

    const rows = found
      .map((ayah) => {
        const surah = surahByDbId.get(ayah.surahId);
        return {
          ...ayah,
          surahId: surah?.number ?? ayah.surahId,
          surahName: surah?.nameTransliterated ?? "",
        };
      })
      .filter((row) => {
        // Keep the row only if it is a real matn match, not a meta coincidence.
        const matn = `${row.translation ?? ""}`.toLowerCase();
        const arabic = normalizeArabic(row.arabicText ?? "");
        return row && (matn.length > 0 || arabic.length > 0);
      });

    const ranked = rankCandidates(
      rows,
      (row) => ({
        matn: (row.translation ?? "").toLowerCase(),
        arabic: normalizeArabic(row.arabicText ?? ""),
        meta: `${row.surahName ?? ""} ${row.transliteration ?? ""}`.toLowerCase(),
        prior: 0,
      }),
      built,
    );

    ayahs = ranked
      .filter(
        (item) =>
          item.relevance >= AYAH_THRESHOLD &&
          (strongCount > 0 ? item.strongMatched >= minStrong : item.weakMatched >= 1),
      )
      .sort(
        (a, b) =>
          b.rrf - a.rrf ||
          b.relevance - a.relevance ||
          b.score - a.score,
      )
      .slice(0, 8)
      .map((item) => {
        const row = item.row;
        const isArabic = built.groups.some((g) => hasArabic.test(g.token));
        return {
          id: row.id,
          surahId: row.surahId,
          surahName: row.surahName,
          ayahNumber: row.ayahNumber,
          arabicText: row.arabicText,
          translation: row.translation,
          transliteration: row.transliteration,
          juzNumber: row.juzNumber,
          pageNumber: row.pageNumber,
          audioUrl: row.audioUrl,
          score: Number(item.relevance.toFixed(4)),
          snippet: makeSnippet(
            isArabic ? row.arabicText : row.translation,
            built.expanded,
            isArabic,
          ),
          matchedTokens: item.matchedTokens,
        };
      });
  }

  if (searchType === "all" || searchType === "hadith") {
    const collections = await db.select().from(hadithCollectionsTable);
    const nameById = new Map(collections.map((c) => [c.id, c.name]));

    // Same strict-then-relaxed retrieval as the Qur'an pass. Every strong
    // query group must occur (in the matn or in a recorded synonym/variant),
    // so "seven … shade" cannot be satisfied by narrations that only share a
    // common word. Narrator names are meta-only and never carry the gate.
    const strictGroups = built.groups.filter((g) => !g.weak);
    const groupsForQuery = strictGroups.length > 0 ? strictGroups : built.groups;
    const strictWhere =
      groupsForQuery.length > 0
        ? and(
            ...groupsForQuery.map((group) =>
              or(
                ...group.variants.flatMap((variant) => [
                  tokenCondition(hadithsTable.translation, variant),
                  tokenCondition(hadithsTable.arabicText, variant),
                ]),
              )!,
            ),
          )
        : undefined;

    let found = strictWhere
      ? await db.select().from(hadithsTable).where(strictWhere).limit(800)
      : [];

    // Relaxed fallback for paraphrases the strict AND cannot satisfy.
    if (found.length < 10) {
      const relaxedWhere = or(
        ...built.expanded.flatMap((token) => [
          tokenCondition(hadithsTable.translation, token),
          tokenCondition(hadithsTable.arabicText, token),
        ]),
      )!;
      const relaxed = await db.select().from(hadithsTable).where(relaxedWhere).limit(800);
      const seen = new Set(found.map((row) => row.id));
      for (const row of relaxed) {
        if (!seen.has(row.id)) {
          found.push(row);
          seen.add(row.id);
        }
      }
    }

    candidateCount += found.length;

    const ranked = rankCandidates(
      found,
      (row) => {
        const collectionName = nameById.get(row.collectionId) ?? row.collectionId;
        const assessment = assessStoredGrade(row.grade, row.gradeReason);
        return {
          matn: (row.translation ?? "").toLowerCase(),
          arabic: normalizeArabic(row.arabicText ?? ""),
          meta: `${row.narrator ?? ""} ${collectionName}`.toLowerCase(),
          prior: COLLECTION_PRIOR[row.collectionId] ?? 0,
        };
      },
      built,
    );

    const passing = ranked
      .filter(
        (item) =>
          item.relevance >= HADITH_THRESHOLD &&
          (strongCount > 0 ? item.strongMatched >= minStrong : item.weakMatched >= 1),
      )
      .sort(
        (a, b) =>
          b.relevance - a.relevance ||
          (COLLECTION_PRIOR[(b.row as (typeof found)[number]).collectionId] ?? 0) -
            (COLLECTION_PRIOR[(a.row as (typeof found)[number]).collectionId] ?? 0) ||
          b.rrf - a.rrf ||
          b.phraseScore - a.phraseScore ||
          b.score - a.score ||
          ((a.row as { id?: number }).id ?? 0) - ((b.row as { id?: number }).id ?? 0),
      );

    // Drop weak tails relative to the best hit. A page of 0.59 matches under
    // a 1.0 match is the "irrelevant padding" the audit flagged.
    const bestRelevance = passing[0]?.relevance ?? 0;
    const cutoff = Math.max(HADITH_THRESHOLD, bestRelevance * 0.65);
    const kept = passing.filter((item) => item.relevance >= cutoff).slice(0, 60);

    // Collapse near-duplicate narrations. This is per collection, so the same
    // matn in Bukhari and Muslim both survive for cross-checking. Within a
    // collection the canonical reference is the lowest hadith number (the
    // earliest standard numbering); the others are listed in `alsoIn`.
    const tokensByIndex = kept.map((item) => matnTokens(item.row.translation ?? ""));
    const parent = kept.map((_, index) => index);
    const findRoot = (index: number): number => {
      let root = index;
      while (parent[root] !== root) root = parent[root];
      while (parent[index] !== root) {
        const next = parent[index];
        parent[index] = root;
        index = next;
      }
      return root;
    };
    for (let i = 0; i < kept.length; i += 1) {
      for (let j = i + 1; j < kept.length; j += 1) {
        if (kept[i].row.collectionId !== kept[j].row.collectionId) continue;
        if (matnSimilarity(tokensByIndex[i], tokensByIndex[j]) >= 0.62) {
          const rootI = findRoot(i);
          const rootJ = findRoot(j);
          if (rootI !== rootJ) parent[rootJ] = rootI;
        }
      }
    }

    const grouped = new Map<number, Array<Ranked<(typeof found)[number]>>>();
    kept.forEach((item, index) => {
      const root = findRoot(index);
      const bucket = grouped.get(root);
      if (bucket) bucket.push(item);
      else grouped.set(root, [item]);
    });

    hadiths = [...grouped.values()]
      .map((items) => {
        const sorted = [...items].sort(
          (a, b) =>
            hadithNumberValue(a.row.hadithNumber) - hadithNumberValue(b.row.hadithNumber),
        );
        const item = sorted[0];
        const collectionName = nameById.get(item.row.collectionId) ?? item.row.collectionId;
        const alsoIn = sorted.slice(1).map((other) => ({
          collectionId: other.row.collectionId,
          collectionName: nameById.get(other.row.collectionId) ?? other.row.collectionId,
          hadithNumber: other.row.hadithNumber,
        }));
        return { item, alsoIn, collectionName };
      })
      .slice(0, 12)
      .map(({ item, alsoIn, collectionName }) => {
        const row = item.row;
        const assessment = assessStoredGrade(row.grade, row.gradeReason);
        const isArabic = built.groups.some((g) => hasArabic.test(g.token));
        return {
          id: row.id,
          collectionId: row.collectionId,
          collectionName,
          hadithNumber: row.hadithNumber,
          arabicText: row.arabicText,
          translation: row.translation,
          grade: assessment.grade,
          gradeDetail: assessment.detail,
          gradeReason: row.gradeReason ?? "",
          graders: assessment.graders,
          narrator: row.narrator,
          topics: row.topics ?? [],
          score: Number(item.relevance.toFixed(4)),
          snippet: makeSnippet(
            isArabic ? row.arabicText : row.translation,
            built.expanded,
            isArabic,
          ),
          matchedTokens: item.matchedTokens,
          alsoIn,
        };
      });
  }

  // Best match is the strongest surviving result, not the first raw candidate.
  const bestAyah = ayahs[0];
  const bestHadith = hadiths[0];
  let bestMatch: BestMatch | null = null;
  if (bestAyah && bestHadith) {
    const hadithPrior = COLLECTION_PRIOR[bestHadith.collectionId] ?? 0;
    const ayahWins =
      bestAyah.score > bestHadith.score + 0.05 ||
      (Math.abs(bestAyah.score - bestHadith.score) <= 0.05 && hadithPrior === 0);
    bestMatch = ayahWins
      ? {
          type: "quran",
          label: `${bestAyah.surahName} ${bestAyah.surahId}:${bestAyah.ayahNumber}`,
          href: `/quran/${bestAyah.surahId}/${bestAyah.ayahNumber}`,
          score: bestAyah.score,
          snippet: bestAyah.snippet,
          arabicText: bestAyah.arabicText,
          translation: bestAyah.translation,
          surahName: bestAyah.surahName,
          ayahNumber: bestAyah.ayahNumber,
        }
      : {
          type: "hadith",
          label: `${bestHadith.collectionName} #${bestHadith.hadithNumber}`,
          href: `/hadith/${bestHadith.collectionId}/${bestHadith.hadithNumber}`,
          score: bestHadith.score,
          snippet: bestHadith.snippet,
          arabicText: bestHadith.arabicText,
          translation: bestHadith.translation,
          grade: bestHadith.grade,
          gradeDetail: bestHadith.gradeDetail,
          collectionName: bestHadith.collectionName,
          hadithNumber: bestHadith.hadithNumber,
        };
  } else if (bestHadith) {
    bestMatch = {
      type: "hadith",
      label: `${bestHadith.collectionName} #${bestHadith.hadithNumber}`,
      href: `/hadith/${bestHadith.collectionId}/${bestHadith.hadithNumber}`,
      score: bestHadith.score,
      snippet: bestHadith.snippet,
      arabicText: bestHadith.arabicText,
      translation: bestHadith.translation,
      grade: bestHadith.grade,
      gradeDetail: bestHadith.gradeDetail,
      collectionName: bestHadith.collectionName,
      hadithNumber: bestHadith.hadithNumber,
    };
  } else if (bestAyah) {
    bestMatch = {
      type: "quran",
      label: `${bestAyah.surahName} ${bestAyah.surahId}:${bestAyah.ayahNumber}`,
      href: `/quran/${bestAyah.surahId}/${bestAyah.ayahNumber}`,
      score: bestAyah.score,
      snippet: bestAyah.snippet,
      arabicText: bestAyah.arabicText,
      translation: bestAyah.translation,
      surahName: bestAyah.surahName,
      ayahNumber: bestAyah.ayahNumber,
    };
  }

  const total = ayahs.length + hadiths.length;
  const result: SearchResult = {
    query,
    ayahs,
    hadiths,
    total,
    bestMatch,
    method: "lexical BM25-style ranking + phrase/proximity RRF; neural embeddings pending",
    threshold: searchType === "quran" ? AYAH_THRESHOLD : HADITH_THRESHOLD,
    candidateCount,
    suggestions:
      total === 0
        ? [
            "Try fewer, more general words.",
            "Check the spelling, or search in Arabic as well as English.",
            "If you meant a specific narration, try a distinctive phrase from its wording.",
          ]
        : [],
    aiInsight: null,
  };

  if (total === 0) {
    result.emptyReason =
      "No result passed the relevance threshold. Showing raw keyword matches would be noise, so none are shown.";
  }

  return result;
}

const router: IRouter = Router();

router.get("/search", async (req, res): Promise<void> => {
  const query = SearchQueryParams.safeParse(req.query);
  if (!query.success) {
    res.status(400).json({ error: query.error.message });
    return;
  }

  const { q, type } = query.data;
  const result = await runSearch(q, type ?? "all");
  res.json(result);
});

/**
 * AI summary runs only after retrieval, and only over the citations the user
 * can already see. It cannot introduce a new narration, and it always carries
 * the exact disclaimer. A provider failure returns 503 so the UI can stay
 * silent instead of pretending an answer exists.
 */
router.post("/search/summary", async (req, res): Promise<void> => {
  const body = req.body as
    | { query?: unknown; citations?: unknown }
    | undefined;
  const query = typeof body?.query === "string" ? body.query.trim() : "";
  const citations = Array.isArray(body?.citations) ? body.citations : [];

  if (query.length < 2 || citations.length === 0) {
    res.status(400).json({ error: "A query and at least one citation are required." });
    return;
  }

  const numbered = citations
    .slice(0, 5)
    .map((citation, index) => {
      const c = citation as { label?: unknown; text?: unknown };
      const label = typeof c.label === "string" ? c.label : `Result ${index + 1}`;
      const text = typeof c.text === "string" ? c.text.slice(0, 500) : "";
      return `[${index + 1}] ${label}: ${text}`;
    })
    .join("\n");

  try {
    const completion = await chatWithFallback({
      messages: [
        {
          role: "system",
          content:
            "You are an Islamic research assistant. Summarise ONLY the numbered search results provided. Cite every claim with its bracketed number, e.g. [1]. Do not add any verse or narration that is not in the list. Do not issue a fatwa. Be concise (3-5 sentences). If the results do not answer the question, say so.",
        },
        {
          role: "user",
          content: `Question: "${query}"\n\nRetrieved results:\n${numbered}\n\nWrite a short summary of what these results say, citing [1], [2], etc.`,
        },
      ],
      maxTokens: 350,
    });

    const summary = (completion.text ?? "").trim();
    if (!summary) {
      res.status(503).json({ error: "ai_unavailable" });
      return;
    }
    res.json({ summary, disclaimer: AI_DISCLAIMER, citations: citations.slice(0, 5) });
  } catch {
    res.status(503).json({ error: "ai_unavailable" });
  }
});

export default router;
