import { inArray } from "drizzle-orm";
import { db, narratorsTable, narratorAliasesTable, pool } from "@workspace/db";
import {
  findNarratorById,
  normalizeNarratorName,
  type NarratorEntry,
  type NarratorGeneration,
  type NarratorReliability,
} from "./narrators.js";
import { transliterateArabicName } from "./narrator-transliteration.js";

/**
 * Access layer for the imported hadith-kg rijāl corpus (49,844 narrators).
 *
 * The hand-written study set in `narrators.ts` covers about a hundred people.
 * Chain text names thousands, so a chain link without a curated biography used
 * to be shown as a stub. This module resolves those links against the corpus
 * by every recorded name and alias, giving dates, rank and generation.
 *
 * Matching is deliberately conservative:
 *  - a name/alias owned by exactly one person resolves;
 *  - several owners produce a candidate list, never an automatic guess;
 *  - a sourced kg route path (compiler → Companion) settles the position.
 *
 * Queries are targeted (indexed alias lookups) rather than loading the whole
 * corpus into memory: production runs on a serverless database where a full
 * 134k-alias scan exceeds the query budget.
 */

const CACHE_TTL_MS = 10 * 60 * 1000;
const MAX_CANDIDATES = 8;
const MAX_PREFIX_RESULTS = 60;

type NarratorRow = typeof narratorsTable.$inferSelect;

export interface CorpusEntry extends NarratorEntry {
  curatedId?: string;
  statementsRecorded: number;
  /** Rank wording exactly as the corpus records it. */
  corpusRank: string;
  chainCount: number;
  /**
   * True when `name` is a display transliteration derived from the recorded
   * Arabic, not an English name supplied by a curated biography.
   */
  nameTransliterated?: boolean;
  /** The corpus record's own name/nickname/laqab, shown in the detail panel. */
  recordedName?: string;
  recordedNickname?: string;
  recordedLaqab?: string;
  /** True for a row imported from hadith-kg (vs. a hand-written entry). */
  isCorpusRecord?: boolean;
}

export interface CorpusMatch {
  entry: CorpusEntry;
  score: number;
  matchedAlias: string;
  exact: boolean;
}

const ARABIC_PARTICLES = new Set([
  "بن", "بنت", "ابن", "ابنه", "ابو", "ابي", "ابا", "ام", "عبد", "الله",
  "ال", "و", "في", "عن", "من", "علي", "الى", "ibn", "bint", "abu", "abi",
  "al", "of", "the", "bin",
]);

/** Words that follow a name in chain text but are not part of it. */
const CHAIN_HONORIFICS = new Set([
  "مولي", "مولى", "رسول", "الله", "النبي", "نبي", "صلي", "صلى", "عليه",
  "وسلم", "وآله", "رضي", "عنه", "عنها", "عنهم", "رحمه", "تعالي", "تعالى",
  "السلام", "الامام", "الحافظ", "الشيخ",
]);

function meaningfulTokens(normalized: string): string[] {
  return normalized
    .split(/\s+/)
    .filter((word) => word.length >= 3 && !ARABIC_PARTICLES.has(word));
}

/**
 * Chain text often appends "مولى رسول الله" / "رضي الله عنه" to a single
 * name. Strip those trailing words before matching, otherwise "ثوبان مولى
 * رسول الله" never reaches the recorded name "ثوبان بن بجدد".
 */
export function normalizeChainName(value: string): string {
  const tokens = normalizeNarratorName(value).split(/\s+/).filter(Boolean);
  while (tokens.length > 1 && CHAIN_HONORIFICS.has(tokens[tokens.length - 1]!)) {
    tokens.pop();
  }
  return tokens.join(" ");
}

/** Prefix patterns used for indexed alias lookups. */
function namePrefixes(normalized: string): string[] {
  const tokens = normalized.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];
  const patterns = new Set<string>();
  // Prefer multi-token prefixes; a bare first name such as "أحمد" matches
  // thousands of records, so only use a single token when it is all we have.
  for (let end = 2; end <= tokens.length; end += 1) {
    const prefix = tokens.slice(0, end).join(" ");
    if (prefix.length >= 6 && !ARABIC_PARTICLES.has(tokens[end - 1]!)) {
      patterns.add(`${prefix} %`);
    }
  }
  if (patterns.size === 0 && tokens[0]!.length >= 3) {
    patterns.add(`${tokens[0]} %`);
  }
  return [...patterns];
}

export function generationFromTabaqa(
  tabaqa: number | null,
  isCompanion: boolean,
): NarratorGeneration {
  if (isCompanion || tabaqa === 1) return "Companion";
  if (tabaqa === 2) return "Tabi'i";
  if (tabaqa === 3) return "Tabi' al-Tabi'in";
  if (tabaqa === 4) return "3rd Generation";
  if (tabaqa === 5) return "4th Generation";
  if (tabaqa != null && tabaqa >= 6) return "5th Generation";
  return "Unknown";
}

/** Map the corpus's Arabic rank wording onto the app's reliability enum. */
export function reliabilityFromRank(rank: string, isCompanion: boolean): NarratorReliability {
  if (isCompanion || /صحاب/.test(rank)) return "Companion";
  const text = rank.replace(/\s+/g, " ").trim();
  if (!text) return "Unknown";
  if (/كذاب|وضاع|دجال/.test(text)) return "Kadhdhab";
  if (/متروك/.test(text)) return "Matruk";
  if (/ضعيف\s*جدا|ضعيف جدا/.test(text)) return "Da'if Jiddan";
  if (/ضعيف|ضعف/.test(text)) return "Da'if";
  if (/لين/.test(text)) return "Layyin";
  if (/يخطئ|سيئ الحفظ|سيء الحفظ/.test(text)) return "Saduq Yahim";
  if (/صدوق/.test(text)) return "Saduq";
  if (/حافظ|حفظ/.test(text)) return "Thiqa Hafiz";
  if (/ثبت|متقن|مأمون|امام/.test(text)) return "Thiqa Thabt";
  if (/ثقة|ثقه/.test(text)) return "Thiqa";
  return "Unknown";
}

/**
 * Common short forms of an Arabic name, for matching the name as it appears
 * inside diacritised chain text. Long nasab chains ("X bin Y bin Z bin ...")
 * almost never appear in full, so take the part before the second "bin".
 */
export function shortArabicForms(name: string): string[] {
  const tokens = name.split(/\s+/).filter(Boolean);
  if (tokens.length < 2) return [];
  const forms = new Set<string>();
  const binPositions = tokens
    .map((token, index) => (token === "بن" || token === "ابن" ? index : -1))
    .filter((index) => index > 0);

  if (binPositions.length >= 2) {
    forms.add(tokens.slice(0, binPositions[1]).join(" "));
  } else if (binPositions.length === 1) {
    forms.add(tokens.slice(0, Math.min(tokens.length, binPositions[0] + 2)).join(" "));
  } else if (tokens.length >= 3) {
    forms.add(tokens.slice(0, 2).join(" "));
  }

  forms.delete(name);
  return [...forms].filter(
    (form) =>
      form.length >= 6 &&
      !/^(?:ابن|بن|بنت)\s/.test(form) &&
      !/\s(?:ابن|بن|بنت|ابي|ابو)$/.test(form),
  );
}

export function corpusRowToEntry(row: NarratorRow, aliases?: string[]): CorpusEntry {
  const rank = (row.rank || row.reliability || "").trim();
  const curated = row.curatedId ? findNarratorById(row.curatedId) : undefined;
  // The corpus `nickname` is often the fuller recorded form ("وهيب بن خالد
  // الباهلي") while `name` is the short chain form ("وهيب"). Prefer the fuller
  // form for display so the reader has enough of the name to recognize it.
  const recordedArabic =
    row.nickname && row.nickname.trim().length > row.name.trim().length
      ? row.nickname
      : row.name;
  const displayArabic = curated?.nameArabic || recordedArabic || row.nameArabic;
  const displayName =
    curated?.name || transliterateArabicName(displayArabic) || row.name;
  const generation = generationFromTabaqa(row.tabaqa, row.isCompanion);
  const reliability = reliabilityFromRank(rank, row.isCompanion);
  const weak = /ضعف|ضعيف|متروك|منكر|كذاب|وضاع|لين|مضطرب|مدلس/.test(rank);

  const nameNormalized = [
    ...new Set(
      [row.name, row.nameArabic, row.nickname, row.laqab, ...(aliases ?? [])]
        .map((value) => normalizeNarratorName(value ?? ""))
        .filter(Boolean),
    ),
  ];

  const bio = [
    row.isCompanion
      ? "Recorded in the hadith-kg rijāl corpus as a Companion of the Prophet ﷺ (CC-BY-4.0)."
      : "Recorded in the hadith-kg rijāl corpus (CC-BY-4.0).",
    row.tabaqa != null ? `Tabaqa ${row.tabaqa}.` : "",
    row.deathYear != null ? `Died ${row.deathYear} AH.` : "",
    row.location ? `Recorded place(s): ${row.location}.` : "",
    `Appears in ${row.chainCount.toLocaleString()} chains.`,
    "The rank shown is the corpus's wording, not a new verdict.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    id: String(row.id),
    name: displayName,
    nameArabic: displayArabic,
    nameNormalized,
    kunya:
      row.nickname && row.nickname !== row.name && /^(?:أبو|ابو|أم|ام)\b/.test(row.nickname)
        ? row.nickname
        : undefined,
    laqab: row.laqab || undefined,
    generation,
    bornAH: row.birthYear ?? undefined,
    diedAH: row.deathYear ?? undefined,
    region: row.location || "Unknown",
    reliability,
    reliabilityArabic: rank,
    bio,
    weaknessReason: weak ? `Recorded rank: ${rank}` : undefined,
    scholarsOpinions: [],
    teachers: [],
    students: [],
    isStub: row.isStub,
    curatedId: row.curatedId ?? undefined,
    tier: row.isCompanion ? "companion" : undefined,
    roles: row.isCompanion ? ["companion"] : undefined,
    honorific: row.isCompanion ? "رضي الله عنه" : undefined,
    statementsRecorded: row.statementCount,
    corpusRank: rank,
    chainCount: row.chainCount,
    nameTransliterated: !curated,
    recordedName: row.name,
    recordedNickname: row.nickname || undefined,
    recordedLaqab: row.laqab || undefined,
    isCorpusRecord: true,
  };
}

interface AliasHit {
  narratorId: number;
  alias: string;
  normalized: string;
}

const nameCache = new Map<string, { at: number; matches: CorpusMatch[] }>();

function cacheGet(name: string): CorpusMatch[] | undefined {
  const normalized = normalizeChainName(name);
  const hit = nameCache.get(normalized);
  if (!hit) return undefined;
  if (Date.now() - hit.at > CACHE_TTL_MS) {
    nameCache.delete(normalized);
    return undefined;
  }
  return hit.matches;
}

function cacheSet(name: string, matches: CorpusMatch[]) {
  const normalized = normalizeChainName(name);
  if (!normalized) return;
  if (nameCache.size > 2000) nameCache.clear();
  nameCache.set(normalized, { at: Date.now(), matches });
}

/** Load corpus profiles for known rawi ids, preserving the requested order. */
export async function loadCorpusEntries(ids: number[]): Promise<CorpusEntry[]> {
  const unique = [...new Set(ids.filter((id) => Number.isFinite(id)))];
  if (unique.length === 0) return [];
  const [rows, aliasRows] = await Promise.all([
    db.select().from(narratorsTable).where(inArray(narratorsTable.id, unique)),
    db
      .select({
        narratorId: narratorAliasesTable.narratorId,
        alias: narratorAliasesTable.alias,
        normalized: narratorAliasesTable.normalized,
      })
      .from(narratorAliasesTable)
      .where(inArray(narratorAliasesTable.narratorId, unique)),
  ]);
  const byId = new Map<number, NarratorRow>();
  for (const row of rows) byId.set(row.id, row);
  const aliasesById = new Map<number, string[]>();
  for (const alias of aliasRows) {
    const list = aliasesById.get(alias.narratorId);
    if (list) list.push(alias.alias || alias.normalized);
    else aliasesById.set(alias.narratorId, [alias.alias || alias.normalized]);
  }
  return unique
    .map((id) => {
      const row = byId.get(id);
      return row ? corpusRowToEntry(row, aliasesById.get(id)) : null;
    })
    .filter((entry): entry is CorpusEntry => entry !== null);
}

export function scoreAgainst(normalized: string, alias: string): { score: number; exact: boolean } {
  if (!normalized || !alias) return { score: 0, exact: false };
  if (alias === normalized) return { score: 100, exact: true };
  if (alias.startsWith(`${normalized} `) || normalized.startsWith(`${alias} `)) {
    const gap = Math.abs(alias.length - normalized.length);
    return { score: 82 + Math.max(0, 8 - Math.min(8, gap)), exact: false };
  }
  const words = new Set(meaningfulTokens(normalized));
  const aliasWords = meaningfulTokens(alias);
  const shared = aliasWords.filter((word) => words.has(word)).length;
  if (shared >= 2) return { score: 50 + shared * 4, exact: false };
  return { score: 0, exact: false };
}

async function aliasHitsForName(name: string): Promise<AliasHit[]> {
  const normalized = normalizeChainName(name);
  if (!normalized) return [];
  const prefixes = namePrefixes(normalized);

  const exactRows = await db
    .select({
      narratorId: narratorAliasesTable.narratorId,
      alias: narratorAliasesTable.alias,
      normalized: narratorAliasesTable.normalized,
    })
    .from(narratorAliasesTable)
    .where(inArray(narratorAliasesTable.normalized, [normalized]))
    .limit(MAX_PREFIX_RESULTS);

  const hits: AliasHit[] = exactRows.map((row) => ({
    narratorId: row.narratorId,
    alias: row.alias,
    normalized: row.normalized,
  }));
  if (prefixes.length === 0) return hits;

  // `LIKE 'prefix %'` can use the normalised-alias index. Short aliases sort
  // first so a long chain name still finds the common recorded form.
  const prefixRows = await pool.query<{
    narrator_id: number;
    alias: string;
    normalized: string;
  }>(
    `SELECT narrator_id, alias, normalized
       FROM narrator_aliases
      WHERE normalized LIKE ANY($1::text[])
      ORDER BY length(normalized), narrator_id
      LIMIT $2`,
    [prefixes, MAX_PREFIX_RESULTS],
  );
  for (const row of prefixRows.rows) {
    hits.push({
      narratorId: row.narrator_id,
      alias: row.alias,
      normalized: row.normalized,
    });
  }
  return hits;
}

/**
 * Resolve several chain names in one pass. Returns one ranked candidate list per
 * input; callers resolve only when a list has a single strong owner.
 */
export async function findCorpusMatchesBatch(names: string[]): Promise<CorpusMatch[][]> {
  const results: CorpusMatch[][] = names.map(() => []);
  const pending: Array<{ index: number; name: string; normalized: string }> = [];

  names.forEach((name, index) => {
    const cached = cacheGet(name);
    if (cached) {
      results[index] = cached;
      return;
    }
    const normalized = normalizeChainName(name);
    if (normalized) pending.push({ index, name, normalized });
  });
  if (pending.length === 0) return results;

  const hitsPerName = await Promise.all(
    pending.map((item) => aliasHitsForName(item.name).catch(() => [] as AliasHit[])),
  );

  const ids = new Set<number>();
  for (const hits of hitsPerName) for (const hit of hits) ids.add(hit.narratorId);
  const idList = [...ids];
  if (idList.length === 0) return results;

  const [rows, aliasRows] = await Promise.all([
    db.select().from(narratorsTable).where(inArray(narratorsTable.id, idList)),
    db
      .select({
        narratorId: narratorAliasesTable.narratorId,
        alias: narratorAliasesTable.alias,
        normalized: narratorAliasesTable.normalized,
      })
      .from(narratorAliasesTable)
      .where(inArray(narratorAliasesTable.narratorId, idList)),
  ]);
  const rowsById = new Map<number, NarratorRow>();
  for (const row of rows) rowsById.set(row.id, row);
  const aliasesById = new Map<number, string[]>();
  for (const alias of aliasRows) {
    const list = aliasesById.get(alias.narratorId);
    if (list) list.push(alias.alias || alias.normalized);
    else aliasesById.set(alias.narratorId, [alias.alias || alias.normalized]);
  }

  pending.forEach((item, pendingIndex) => {
    const candidateIds = new Set(hitsPerName[pendingIndex]!.map((hit) => hit.narratorId));
    const scored: CorpusMatch[] = [];
    for (const id of candidateIds) {
      const row = rowsById.get(id);
      if (!row) continue;
      let best = 0;
      let bestAlias = "";
      for (const alias of aliasesById.get(id) ?? []) {
        const result = scoreAgainst(item.normalized, normalizeNarratorName(alias));
        if (result.score > best) {
          best = result.score;
          bestAlias = alias;
        }
      }
      if (best > 0) {
        scored.push({
          entry: corpusRowToEntry(row, aliasesById.get(id)),
          score: best,
          matchedAlias: bestAlias,
          exact: best === 100,
        });
      }
    }
    scored.sort(
      (a, b) =>
        b.score - a.score ||
        (a.entry.diedAH ?? 9999) - (b.entry.diedAH ?? 9999) ||
        b.entry.chainCount - a.entry.chainCount,
    );
    const top = scored[0];
    const matches = top
      ? scored
          .filter((match) => match.score >= Math.max(50, top.score - 25))
          .slice(0, MAX_CANDIDATES)
      : [];
    results[item.index] = matches;
    cacheSet(item.name, matches);
  });

  return results;
}

/** Resolve one chain name. */
export async function findCorpusMatches(name: string, _limit = MAX_CANDIDATES): Promise<CorpusMatch[]> {
  const [matches] = await findCorpusMatchesBatch([name]);
  return matches ?? [];
}

/**
 * Sourced route path for one of our hadiths: compiler → Companion, as imported
 * from hadith-kg. Returns an empty array when there is no mapping or the graph
 * tables are unavailable (the page must still render from chain text).
 */
export async function loadKgPathForHadith(ourHadithId: number): Promise<number[]> {
  try {
    let rows = (
      await pool.query<{ path: string }>(
        `SELECT p.path
           FROM hadith_kg_map m
           JOIN kg_sanads s ON s.hadith_id = m.kg_hadith_id
           JOIN kg_route_paths p ON p.sanad_id = s.id
          WHERE m.our_hadith_id = $1
          ORDER BY s.id
          LIMIT 5`,
        [ourHadithId],
      )
    ).rows;
    if (rows.length === 0) {
      rows = (
        await pool.query<{ path: string }>(
          `SELECT p.path
             FROM hadith_kg_map m
             JOIN kg_sanads s ON s.group_id = m.kg_group_id
             JOIN kg_route_paths p ON p.sanad_id = s.id
            WHERE m.our_hadith_id = $1
            ORDER BY s.id
            LIMIT 5`,
          [ourHadithId],
        )
      ).rows;
    }
    const paths = rows
      .map((row) =>
        row.path
          .split(",")
          .map((value) => Number.parseInt(value, 10))
          .filter((value) => Number.isFinite(value)),
      )
      .filter((path) => path.length > 0);
    if (paths.length === 0) return [];

    // Prefer the longest route that shares the last (Companion) link; a group
    // can contain routes from several books.
    const byCompanion = new Map<number, number[]>();
    for (const path of paths) {
      const companion = path[path.length - 1]!;
      const existing = byCompanion.get(companion);
      if (!existing || path.length > existing.length) byCompanion.set(companion, path);
    }
    return [...byCompanion.values()].sort((a, b) => b.length - a.length)[0] ?? paths[0]!;
  } catch (error) {
    console.error(
      "[narrator-corpus] kg path lookup failed",
      ourHadithId,
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}
