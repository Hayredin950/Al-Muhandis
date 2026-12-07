import { Router, type IRouter } from "express";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import {
  db,
  pool,
  graphPool,
  hasGraphDatabase,
  hadithsTable,
  hadithCollectionsTable,
  hadithKgMapTable,
  narratorsTable,
  narratorAliasesTable,
  narratorRelationsTable,
  narratorStatementsTable,
} from "@workspace/db";
import {
  NARRATOR_DB,
  findNarratorById,
  findNarratorByName,
  normalizeNarratorName,
  type NarratorEntry,
  type NarratorGeneration,
  type NarratorReliability,
} from "../data/narrators.js";

const router: IRouter = Router();

const NARRATOR_SOURCE = {
  id: "al-muhandis-curated-rijal",
  name: "Al-Muhandis curated narrator database",
  description: `${NARRATOR_DB.length} narrators with biographies, generation, death year, reliability, jarh wa ta'dil statements, teachers and students. Entries name the critic who gave each verdict. This is a curated study set, not the full 49,819-entry rijāl corpus; the larger graph is on the roadmap.`,
  url: "/sources",
  count: NARRATOR_DB.length,
};

function norm(value: string): string {
  return normalizeNarratorName(value);
}

function aliasesFor(entry: NarratorEntry): string[] {
  const aliases = new Set<string>();
  for (const value of [
    entry.name,
    entry.kunya,
    entry.laqab,
    entry.nameArabic,
    ...entry.nameNormalized,
  ]) {
    const normalized = norm(value ?? "");
    if (normalized) aliases.add(normalized);
  }
  return [...aliases];
}

/**
 * Arabic aliases used for chain-text matching. The kunya is deliberately left
 * out: kunyas repeat across people ("Abu Bakr", "Abu Muhammad") and dragging
 * one into a text search attributed 4,000+ unrelated hadiths to a minor
 * narrator. The full name and recorded aliases already cover his chains.
 */
function arabicAliasesFor(entry: NarratorEntry): string[] {
  const aliases = new Set<string>();
  for (const value of [entry.name, entry.nameArabic, ...entry.nameNormalized]) {
    const normalized = norm(value ?? "");
    if (normalized) aliases.add(normalized);
  }
  return [...aliases];
}

function stubIdFor(name: string): string {
  return `stub-${Buffer.from(name, "utf8").toString("base64url")}`;
}

function isStubId(id: string): boolean {
  return id.startsWith("stub-");
}

function nameFromStubId(id: string): string {
  try {
    return Buffer.from(id.slice(5), "base64url").toString("utf8");
  } catch {
    return id;
  }
}

const NARRATOR_CORPUS_SOURCE = {
  id: "hadith-kg",
  name: "hadith-kg (emadjumaah), CC-BY-4.0",
  description:
    "49,844 narrator records with 134,522 aliases, 298,700 teacher/student links and 127,863 critic statements. Rank wording is the source's, not a new verdict. Critic statements are counted but not shown as sourced verdicts because this dataset does not carry book and page fields.",
  url: "https://github.com/emadjumaah/hadith-kg",
  count: 49844,
};

function generationFromTabaqa(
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

/**
 * Common short forms of an Arabic name, for matching the name as it appears
 * inside diacritised chain text. Long nasab chains ("X bin Y bin Z bin ...")
 * almost never appear in full, so take the part before the second "bin".
 */
function shortArabicForms(name: string): string[] {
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
      // Never leave a dangling connector: "ابن ابي" and "ابو بكر بن ابي"
      // match thousands of chains that name somebody else.
      !/^(?:ابن|بن|بنت)\s/.test(form) &&
      !/\s(?:ابن|بن|بنت|ابي|ابو)$/.test(form),
  );
}

interface CorpusEntry extends NarratorEntry {
  curatedId?: string;
  statementsRecorded: number;
}

/** Build a profile from the imported 49,844-row corpus. */
async function loadCorpusEntry(id: number): Promise<CorpusEntry | null> {
  const [row] = await db
    .select()
    .from(narratorsTable)
    .where(eq(narratorsTable.id, id))
    .limit(1);
  if (!row) return null;

  const aliasRows = await db
    .select({ alias: narratorAliasesTable.alias })
    .from(narratorAliasesTable)
    .where(eq(narratorAliasesTable.narratorId, id));

  const aliasNames = aliasRows.map((alias) => alias.alias).filter(Boolean);
  const nameNormalized = [
    ...new Set(
      [row.name, row.nameArabic, row.nickname, row.laqab, ...aliasNames]
        .map((value) => norm(value ?? ""))
        .filter(Boolean),
    ),
  ];

  const rank = (row.rank || row.reliability || "").trim();
  // A curated counterpart gives the reader a familiar English name; the corpus
  // Arabic name is kept beneath it as the Arabic line. Without one, the corpus
  // nickname/name is all we have.
  const curated = row.curatedId ? findNarratorById(row.curatedId) : undefined;
  const displayName = curated?.name || row.nickname || row.name;
  const displayArabic = curated?.nameArabic || row.name || row.nameArabic;
  const generation = generationFromTabaqa(row.tabaqa, row.isCompanion);
  const weak = /ضعف|ضعيف|متروك|منكر|كذاب|وضاع|لين|مضطرب|مدلس/.test(rank);

  const bio = [
    "Corpus record from hadith-kg (CC-BY-4.0).",
    row.isCompanion ? "Recorded as a Companion of the Prophet ﷺ." : "",
    row.tabaqa != null ? `Tabaqa ${row.tabaqa} as recorded.` : "",
    row.deathYear != null ? `Died ${row.deathYear} AH.` : "",
    row.location ? `Recorded location: ${row.location}.` : "",
    `Appears in ${row.chainCount.toLocaleString()} chains in this corpus.`,
    "The rank below is the source's wording, not a new verdict. No independent biography has been written for this entry yet.",
  ]
    .filter(Boolean)
    .join(" ");

  return {
    id: String(row.id),
    name: displayName,
    nameArabic: displayArabic,
    nameNormalized,
    kunya: row.nickname && row.nickname !== row.name ? row.nickname : undefined,
    laqab: row.laqab || undefined,
    generation,
    bornAH: row.birthYear ?? undefined,
    diedAH: row.deathYear ?? undefined,
    region: row.location || "Unknown",
    reliability: (rank || "Unknown") as NarratorReliability,
    reliabilityArabic: row.reliability || rank,
    bio,
    weaknessReason: weak ? `Recorded rank: ${rank}` : undefined,
    scholarsOpinions: [],
    teachers: [],
    students: [],
    isStub: row.isStub,
    curatedId: row.curatedId ?? undefined,
    statementsRecorded: row.statementCount,
  };
}

type RelationRow = {
  id: number;
  name: string;
  nickname: string;
  tabaqa: number | null;
  isCompanion: boolean;
  rank: string;
  reliability: string;
  deathYear: number | null;
  isStub: boolean;
  chainCount: number;
};

function relationPerson(row: RelationRow, relation: string) {
  return {
    name: row.nickname || row.name,
    requestedName: row.name,
    id: String(row.id),
    generation: generationFromTabaqa(row.tabaqa, row.isCompanion),
    reliability: row.rank || row.reliability || null,
    diedAH: row.deathYear ?? null,
    isStub: row.isStub,
    chainCount: row.chainCount,
    relation,
  };
}

/** Teachers and students from the imported relation table, with link counts. */
async function corpusRelations(id: number) {
  const columns = {
    id: narratorsTable.id,
    name: narratorsTable.name,
    nickname: narratorsTable.nickname,
    tabaqa: narratorsTable.tabaqa,
    isCompanion: narratorsTable.isCompanion,
    rank: narratorsTable.rank,
    reliability: narratorsTable.reliability,
    deathYear: narratorsTable.deathYear,
    isStub: narratorsTable.isStub,
    chainCount: narratorRelationsTable.chainCount,
  };

  const [teacherRows, studentRows] = await Promise.all([
    db
      .select(columns)
      .from(narratorRelationsTable)
      .innerJoin(narratorsTable, eq(narratorsTable.id, narratorRelationsTable.teacherId))
      .where(eq(narratorRelationsTable.studentId, id))
      .orderBy(desc(narratorRelationsTable.chainCount))
      .limit(60),
    db
      .select(columns)
      .from(narratorRelationsTable)
      .innerJoin(narratorsTable, eq(narratorsTable.id, narratorRelationsTable.studentId))
      .where(eq(narratorRelationsTable.teacherId, id))
      .orderBy(desc(narratorRelationsTable.chainCount))
      .limit(60),
  ]);

  return {
    teachers: teacherRows.map((row) => relationPerson(row, "teacher")),
    students: studentRows.map((row) => relationPerson(row, "student")),
  };
}

async function loadCorpusByCuratedId(curatedId: string): Promise<CorpusEntry | null> {
  const [row] = await db
    .select({ id: narratorsTable.id })
    .from(narratorsTable)
    .where(eq(narratorsTable.curatedId, curatedId))
    .limit(1);
  return row ? loadCorpusEntry(row.id) : null;
}

async function resolveEntry(narratorId: string): Promise<{
  entry: NarratorEntry | null;
  corpus: CorpusEntry | null;
}> {
  const curated = findNarratorById(narratorId);
  if (curated) {
    // A transient graph/database failure must not take the curated profile
    // down: the stored count and the biography still answer the page.
    let corpus: CorpusEntry | null = null;
    try {
      corpus = await loadCorpusByCuratedId(curated.id);
    } catch (error) {
      console.error(
        "[narrators] corpus lookup failed; serving curated profile",
        curated.id,
        error instanceof Error ? error.message : error,
      );
    }
    return { entry: curated, corpus };
  }
  if (!/^\d+$/.test(narratorId)) return { entry: null, corpus: null };
  const corpus = await loadCorpusEntry(Number(narratorId));
  return { entry: corpus, corpus };
}

/**
 * Short English forms of a curated name. The `narrator` and `translation`
 * columns use many transliterations ("Abu Huraira", "Abu Hurayrah",
 * "AbuHurayrah"), so generate the common variants rather than matching one
 * spelling. Bare first names are only emitted for distinctive names; a bare
 * "Abdullah" would otherwise match every Abdullah in the corpus.
 */
const DISTINCTIVE_SINGLE = new Set([
  "aisha", "aishah", "anas", "jabir", "salman", "thawban", "hudhayfa",
  "huraira", "hurayra", "muadh", "muawiya", "ubayy", "ubadah", "buraydah",
  "samurah", "ammar", "hafsah", "asma", "maymunah", "safiyyah", "juwayriyyah",
  "zaynab", "fatimah", "usamah", "tamim", "khabbab", "talhah", "miqdad",
  "ikrima", "mujahid", "nafi", "qatada", "alqama",
]);

function tokenVariants(token: string): string[] {
  const base = token.replace(/[’']/g, "");
  const variants = new Set<string>([base]);
  if (/i/.test(base)) variants.add(base.replace(/i/g, "y"));
  if (/y/.test(base)) variants.add(base.replace(/y/g, "i"));
  if (!/h$/i.test(base)) variants.add(base + "h");
  return [...variants];
}

function englishForms(name: string): string[] {
  const forms = new Set<string>();
  const add = (value: string) => {
    const trimmed = value.replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
    if (trimmed.length >= 4 && /[A-Za-z]/.test(trimmed)) forms.add(trimmed);
  };
  const base = name.replace(/[’']/g, "'").replace(/\s+/g, " ").trim();
  if (!base) return [];

  add(base);
  add(base.replace(/\bal-/gi, ""));
  add(base.replace(/\s*\([^)]*\)\s*/g, " ").trim());

  const words = base.split(" ");
  if (/^(Abu|Abi|Umm)\b/i.test(base)) {
    const rest = words.slice(1).join(" ");
    if (rest.length >= 4) add(rest);
    const restWords = rest.split(" ");
    if (restWords.length > 1) {
      add(restWords.join(" "));
      const last = restWords[restWords.length - 1];
      if (/^al-/i.test(last)) add(last);
    }
    // The kunya without its nisba ("Abu Bakr", "Abu Sa'id"). Only when the
    // name carries no nasab: "Abu Bakr ibn Abi Maryam" must not be reduced to
    // the caliph's kunya.
    if (words.length > 2 && !/\b(?:ibn|bin|bint)\b/i.test(base)) {
      add(words.slice(0, 2).join(" "));
    }
  }

  const parts = base.match(/^(.*?)\s+(ibn|bin|bint)\s+(.*)$/i);
  if (parts) {
    const first = parts[1];
    const connector = parts[2].toLowerCase();
    const rest = parts[3];
    const second = rest.split(" ")[0];
    add(`${first} ${connector} ${rest}`);
    if (connector !== "bint") {
      add(`${first} ibn ${rest}`);
      add(`${first} bin ${rest}`);
      add(`Ibn ${rest}`);
      add(`Bin ${rest}`);
      // "Ibn Abi" / "Ibn Abu" identify nobody; only add a short patronymic
      // when it carries a real name ("Ibn Malik", "Ibn al-Khattab").
      if (!/^(abi|abu|umm)$/i.test(second)) {
        add(`Ibn ${second}`);
        add(`Bin ${second}`);
      }
    }
    if (DISTINCTIVE_SINGLE.has(first.toLowerCase())) add(first);
  }

  // Spelling variants on the final word of every form so far.
  for (const form of [...forms]) {
    const tokens = form.split(" ");
    const last = tokens[tokens.length - 1];
    for (const variant of tokenVariants(last)) {
      add([...tokens.slice(0, -1), variant].join(" "));
    }
  }

  // ʿAyn transliterations are written with a leading apostrophe ("'Aisha").
  for (const form of [...forms]) {
    const first = form.split(" ")[0];
    if (/^A/i.test(first) && !/^(Abu|Abi|Umm)$/i.test(first)) {
      add("'" + form);
    }
  }
  return [...forms];
}

const GRAPH_CACHE_TTL = 5 * 60 * 1000;
const graphCache = new Map<string, { at: number; ids: number[] }>();
let kgMapCache: { at: number; map: Map<number, number> } | null = null;

async function kgHadithMap(): Promise<Map<number, number>> {
  if (kgMapCache && Date.now() - kgMapCache.at < GRAPH_CACHE_TTL) return kgMapCache.map;
  const rows = await db
    .select({ kg: hadithKgMapTable.kgHadithId, ours: hadithKgMapTable.ourHadithId })
    .from(hadithKgMapTable);
  const map = new Map(rows.map((row) => [row.kg, row.ours]));
  kgMapCache = { at: Date.now(), map };
  return map;
}

/**
 * Our hadith ids linked to a narrator through the imported chain graph.
 * Companions are matched at the root of the route (the last position, i.e. the
 * Companion who heard it from the Prophet ﷺ); other narrators are matched
 * anywhere in the chain.
 */
async function graphHadithIds(narratorId: number, rootOnly: boolean): Promise<number[]> {
  if (!hasGraphDatabase) return [];
  const key = `${narratorId}:${rootOnly ? "root" : "any"}`;
  const cached = graphCache.get(key);
  if (cached && Date.now() - cached.at < GRAPH_CACHE_TTL) return cached.ids;
  try {
    const result = rootOnly
      ? await graphPool.query(
          "select distinct s.hadith_id as id from kg_sanads s join kg_route_paths p on p.sanad_id = s.id where p.path = $1 or p.path like $2",
          [String(narratorId), `%,${narratorId}`],
        )
      : await graphPool.query(
          "select distinct s.hadith_id as id from kg_sanads s join kg_route_paths p on p.sanad_id = s.id where string_to_array(p.path, ',') @> ARRAY[$1]::text[]",
          [String(narratorId)],
        );
    const mapping = await kgHadithMap();
    const ids = [
      ...new Set(
        result.rows
          .map((row) => mapping.get(Number(row.id)))
          .filter((id): id is number => typeof id === "number"),
      ),
    ];
    graphCache.set(key, { at: Date.now(), ids });
    return ids;
  } catch (error) {
    console.error(
      "[narrators] graph query failed",
      narratorId,
      rootOnly,
      error instanceof Error ? error.message : error,
    );
    return [];
  }
}

/**
 * Task M: the canonical record count is the set of hadiths whose imported chain
 * contains this narrator's ID. Name/kunya text matches are attribution hints,
 * not verified edges, so they never inflate the headline count.
 */
async function idOnlyHadithIds(
  entry: NarratorEntry | null,
  corpus: CorpusEntry | null,
): Promise<number[]> {
  if (!corpus) return [];
  const rootOnly =
    entry?.generation === "Companion" || corpus.generation === "Companion";
  return graphHadithIds(Number(corpus.id), rootOnly);
}

interface NarratorMatch {
  field: SQL[];
  translation: SQL[];
  arabic: SQL[];
  graph: SQL[];
  graphIds: number[];
  all: SQL[];
  /** All text signals as one condition (for the graph-dedupe query). */
  textCondition: SQL | null;
}

/**
 * Every defensible signal that a hadith belongs to this narrator:
 *  1. the English `narrator` field names them (attribution),
 *  2. the English `translation` names them (attribution used by the source),
 *  3. the imported chain graph routes through them,
 *  4. the normalised Arabic chain text contains them (when the isnad is present).
 * Validation: this rule recovers 4,231 of the 4,232 hadiths listed for Abu
 * Hurayra by Islamic Vault (sunnah.com data), 99.98%.
 */
async function buildNarratorMatch(
  entry: NarratorEntry | null,
  corpus: CorpusEntry | null,
  stubName: string | null,
): Promise<NarratorMatch> {
  // A corpus row that has a curated counterpart must use the curated English
  // name: the English `narrator`/`translation` columns use those spellings,
  // while the corpus row itself only has Arabic.
  const curated =
    entry && !/^\d+$/.test(entry.id)
      ? entry
      : corpus?.curatedId
        ? findNarratorById(corpus.curatedId)
        : null;
  const englishName =
    curated?.name ?? (entry && /[A-Za-z]/.test(entry.name) ? entry.name : null);
  const english = englishName ? englishForms(englishName) : [];
  const field = english.slice(0, 32).map((form) => ilike(hadithsTable.narrator, `%${form}%`));
  const translation = english
    .slice(0, 32)
    .map((form) => ilike(hadithsTable.translation, `%${form}%`));

  const arabicSet = new Set<string>();
  const specific: string[] = [];
  const shorts: string[] = [];
  const keep = (value?: string, minTokens = 1) => {
    const normalized = norm(value ?? "");
    if (!normalized || !/[\u0600-\u06FF]/.test(normalized) || normalized.length < 4) {
      return "";
    }
    if (normalized.split(/\s+/).filter(Boolean).length < minTokens) return "";
    // Liturgical phrases ("رسول الله") appear in almost every matn and identify
    // no narrator; they must never become a text-match pattern.
    if (/رسول|النبي|صلى الله/.test(normalized)) return "";
    return normalized;
  };
  const isProphet = curated?.id === "prophet" || entry?.id === "prophet";
  for (const source of [corpus, entry, curated]) {
    if (!source || isProphet) continue;
    for (const alias of arabicAliasesFor(source)) {
      if (!/[\u0600-\u06FF]/.test(alias)) continue;
      // A bare given name ("إبراهيم", "سفيان") is too common to attribute a
      // hadith on its own; require at least two tokens for text matching.
      const full = keep(alias, 2);
      if (full) specific.push(full);
      for (const short of shortArabicForms(alias)) {
        const value = keep(short, 2);
        if (value) shorts.push(value);
      }
    }
  }
  // Short forms first: they are what actually appears inside isand text. Cap at
  // six patterns so the trigram scan stays inside the query timeout.
  for (const form of [...shorts, ...specific]) {
    if (arabicSet.has(form)) continue;
    arabicSet.add(form);
    if (arabicSet.size >= 6) break;
  }
  if (stubName) {
    const cleaned = norm(stubName);
    if (cleaned && /[\u0600-\u06FF]/.test(cleaned)) {
      arabicSet.add(cleaned);
    } else if (cleaned) {
      // Stub resolved from an English chain name: match the attribution columns.
      field.push(ilike(hadithsTable.narrator, `%${cleaned}%`));
      translation.push(ilike(hadithsTable.translation, `%${cleaned}%`));
    }
  }
  // One tsquery with OR'd phrases makes the GIN index do a single scan; six
  // separate `LIKE` conditions on a common name took several seconds.
  const arabicForms = [...arabicSet].filter((form) => form.length >= 4).slice(0, 6);
  const arabic: SQL[] =
    arabicForms.length > 0
      ? [
          sql`to_tsvector('simple', alm_normalize(${hadithsTable.arabicText})) @@ (${sql.join(
            arabicForms.map(
              (form) => sql`phraseto_tsquery('simple', ${form})`,
            ),
            sql` || `,
          )})`,
        ]
      : [];

  let graph: SQL[] = [];
  let graphIds: number[] = [];
  const corpusId = corpus ? Number(corpus.id) : null;
  if (corpusId) {
    const rootOnly =
      entry?.generation === "Companion" || corpus?.generation === "Companion";
    graphIds = await graphHadithIds(corpusId, rootOnly);
    if (graphIds.length > 0) {
      graph = [
        sql`${hadithsTable.id} = any(${sql.raw(`ARRAY[${graphIds.join(",")}]::int[]`)})`,
      ];
    }
  }

  const textConds = [...field, ...translation, ...arabic];
  const textCondition = textConds.length > 0 ? or(...textConds)! : null;

  return {
    field,
    translation,
    arabic,
    graph,
    graphIds,
    all: [...textConds, ...graph],
    textCondition,
  };
}

async function countWhere(conditions: SQL[]): Promise<number> {
  if (conditions.length === 0) return 0;
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(hadithsTable)
    .where(or(...conditions));
  return row?.count ?? 0;
}

/**
 * Count the union of all signals without an OR across every column (which the
 * planner answers with a 7-second sequential scan). Each signal becomes its own
 * index-backed branch, `union` removes duplicates, and the chain ids are added
 * as one more branch.
 */
function unionIdQuery(match: NarratorMatch): SQL | null {
  const branches: SQL[] = [];
  for (const group of [match.field, match.translation, match.arabic]) {
    if (group.length > 0) {
      branches.push(
        sql`select ${hadithsTable.id} as id from ${hadithsTable} where ${or(...group)}`,
      );
    }
  }
  if (match.graphIds.length > 0) {
    branches.push(
      sql`select unnest(${sql.raw(`ARRAY[${match.graphIds.join(",")}]::int[]`)}) as id`,
    );
  }
  return branches.length > 0 ? sql.join(branches, sql` union `) : null;
}

async function runCount(query: SQL): Promise<number> {
  const result: unknown = await db.execute(query);
  const rows = Array.isArray(result)
    ? (result as Array<Record<string, unknown>>)
    : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
  return Number(rows[0]?.count ?? 0);
}

async function countNarratorTotal(match: NarratorMatch): Promise<number> {
  const union = unionIdQuery(match);
  if (!union) return 0;
  return runCount(sql`select cast(count(*) as int) as count from (${union}) s`);
}

/** A subquery of every hadith id that belongs to this narrator (for lists). */
export function narratorIdSubquery(match: NarratorMatch): SQL | null {
  return unionIdQuery(match);
}

/**
 * Precomputed counts + links for curated narrators. Building the union for all
 * 100 curated entries on every request is too slow; a one-off refresh stores the
 * result so every page reads the same number from one place.
 */
async function getStoredCounts(
  keys: string[],
): Promise<Map<string, NarratorCount>> {
  const map = new Map<string, NarratorCount>();
  if (keys.length === 0) return map;
  try {
    const result = await pool.query(
      `select narrator_key, total, field_count, translation_count,
              arabic_count, graph_count
         from narrator_stats
        where narrator_key = any($1::text[])`,
      [keys],
    );
    for (const row of result.rows) {
      map.set(row.narrator_key, {
        total: Number(row.total),
        field: Number(row.field_count),
        translation: Number(row.translation_count),
        arabic: Number(row.arabic_count),
        graph: Number(row.graph_count),
      });
    }
  } catch {
    // Table missing (fresh database): fall back to live counting.
  }
  return map;
}

async function getStoredLinks(narratorKey: string): Promise<number[] | null> {
  try {
    const [stats, links] = await Promise.all([
      pool.query("select 1 from narrator_stats where narrator_key = $1", [narratorKey]),
      pool.query(
        "select hadith_id from narrator_hadith_links where narrator_key = $1",
        [narratorKey],
      ),
    ]);
    if (stats.rows.length === 0) return null;
    return links.rows.map((row) => Number(row.hadith_id));
  } catch {
    return null;
  }
}

async function storeNarratorLinks(
  narratorKey: string,
  match: NarratorMatch,
  counts: NarratorCount,
): Promise<void> {
  const union = unionIdQuery(match);
  if (!union) return;
  const result: unknown = await db.execute(sql`select id from (${union}) s`);
  const rows = Array.isArray(result)
    ? (result as Array<Record<string, unknown>>)
    : ((result as { rows?: Array<Record<string, unknown>> }).rows ?? []);
  const ids = rows
    .map((row) => Number(row.id))
    .filter((id) => Number.isInteger(id));

  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query("delete from narrator_hadith_links where narrator_key = $1", [
      narratorKey,
    ]);
    for (let index = 0; index < ids.length; index += 1000) {
      await client.query(
        `insert into narrator_hadith_links (narrator_key, hadith_id)
         select $1, unnest($2::int[])
         on conflict do nothing`,
        [narratorKey, ids.slice(index, index + 1000)],
      );
    }
    await client.query(
      `insert into narrator_stats
         (narrator_key, total, field_count, translation_count, arabic_count, graph_count, updated_at)
       values ($1,$2,$3,$4,$5,$6, now())
       on conflict (narrator_key) do update set
         total = excluded.total,
         field_count = excluded.field_count,
         translation_count = excluded.translation_count,
         arabic_count = excluded.arabic_count,
         graph_count = excluded.graph_count,
         updated_at = now()`,
      [
        narratorKey,
        counts.total,
        counts.field,
        counts.translation,
        counts.arabic,
        counts.graph,
      ],
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

/**
 * Rebuild the stored counts and hadith links for curated narrators. Guarded by
 * `NARRATOR_REFRESH_TOKEN` and run in small batches so it works on a serverless
 * function; the result is shared by every page.
 */
router.post("/narrators/refresh", async (req, res): Promise<void> => {
  const token = process.env.NARRATOR_REFRESH_TOKEN;
  if (!token || req.header("x-refresh-token") !== token) {
    res.status(403).json({ error: "Not allowed" });
    return;
  }
  const offset = Math.max(0, parseInt(String(req.query.offset ?? "0"), 10) || 0);
  const limit = Math.min(25, Math.max(1, parseInt(String(req.query.limit ?? "10"), 10) || 10));
  const batch = NARRATOR_DB.slice(offset, offset + limit);
  const done: string[] = [];
  for (const entry of batch) {
    try {
      const corpus = await loadCorpusByCuratedId(entry.id);
      const match = await buildNarratorMatch(entry, corpus, null);
      const [total, field, translation, arabic, graph] = await Promise.all([
        countNarratorTotal(match),
        countWhere(match.field),
        countWhere(match.translation),
        countWhere(match.arabic),
        countWhere(match.graph),
      ]);
      const counts = { total, field, translation, arabic, graph };
      await storeNarratorLinks(entry.id, match, counts);
      countByNarrator.set(`id:${entry.id}`, { at: Date.now(), value: counts });
      totalByNarrator.set(`id:${entry.id}`, { at: Date.now(), value: total });
      done.push(entry.id);
    } catch (error) {
      req.log?.error?.({ err: error, narrator: entry.id }, "refresh failed");
    }
  }
  res.json({ offset, limit, done, next: offset + batch.length < NARRATOR_DB.length ? offset + batch.length : null });
});

export interface NarratorCount {
  total: number;
  field: number;
  translation: number;
  arabic: number;
  graph: number;
}

const countByNarrator = new Map<string, { at: number; value: NarratorCount }>();

async function narratorCount(
  entry: NarratorEntry | null,
  corpus: CorpusEntry | null,
  cacheKey: string,
  stubName: string | null = null,
): Promise<NarratorCount> {
  const cached = countByNarrator.get(cacheKey);
  if (cached && Date.now() - cached.at < GRAPH_CACHE_TTL) return cached.value;
  const match = await buildNarratorMatch(entry, corpus, stubName);
  const [total, field, translation, arabic, graph] = await Promise.all([
    countNarratorTotal(match),
    countWhere(match.field),
    countWhere(match.translation),
    countWhere(match.arabic),
    countWhere(match.graph),
  ]);
  const value = { total, field, translation, arabic, graph };
  countByNarrator.set(cacheKey, { at: Date.now(), value });
  totalByNarrator.set(cacheKey, { at: Date.now(), value: total });
  return value;
}

const totalByNarrator = new Map<string, { at: number; value: number }>();

/** Count with the same match rule the hadith list uses, so both agree. */
async function countNarratorHadiths(
  entry: NarratorEntry | null,
  corpus: CorpusEntry | null,
  stubName: string | null = null,
): Promise<number> {
  const key = entry ? `id:${entry.id}` : stubName ? `stub:${stubName}` : "";
  const cached = totalByNarrator.get(key);
  if (cached && Date.now() - cached.at < GRAPH_CACHE_TTL) return cached.value;
  const match = await buildNarratorMatch(entry, corpus, stubName);
  const total = await countNarratorTotal(match);
  totalByNarrator.set(key, { at: Date.now(), value: total });
  return total;
}

/** Run async work over a list with bounded concurrency (list-page counts). */
async function mapLimit<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const workers = Array.from(
    { length: Math.min(limit, Math.max(1, items.length)) },
    async () => {
      while (cursor < items.length) {
        const index = cursor++;
        results[index] = await fn(items[index]);
      }
    },
  );
  await Promise.all(workers);
  return results;
}

/**
 * A kunya is a nickname ("Abu Musa"), not an identifier. Two different men in
 * this study set share it, so the UI must say which one the page is about and
 * link to the other. Without this the explorer invites a false merge.
 */
function sharedKunyaWith(entry: NarratorEntry) {
  const key = norm(entry.kunya ?? "");
  if (!key) return [];
  return NARRATOR_DB.filter(
    (other) => other.id !== entry.id && norm(other.kunya ?? "") === key,
  ).map((other) => ({
    id: other.id,
    name: other.name,
    generation: other.generation,
    diedAH: other.diedAH ?? null,
    region: other.region,
  }));
}

function publicEntry(
  entry: NarratorEntry,
  hadithCount: number,
  countBasis: "chain-id" | "attribution" = "chain-id",
) {
  return {
    countBasis,
    id: entry.id,
    name: entry.name,
    nameArabic: entry.nameArabic,
    kunya: entry.kunya,
    kunyaSharedWith: sharedKunyaWith(entry),
    laqab: entry.laqab,
    generation: entry.generation,
    bornAH: entry.bornAH,
    diedAH: entry.diedAH,
    region: entry.region,
    reliability: entry.reliability,
    reliabilityArabic: entry.reliabilityArabic,
    bio: entry.bio,
    weaknessReason: entry.weaknessReason,
    notableFor: entry.notableFor,
    transmissionMethod: entry.transmissionMethod,
    teachers: entry.teachers,
    students: entry.students,
    scholarsOpinions: entry.scholarsOpinions,
    // Task K: the people model. The UI uses these to show a tier badge and
    // honorific instead of a jarh/ta'dil grade for Companions.
    tier: entry.tier ?? null,
    roles: entry.roles ?? null,
    honorific: entry.honorific ?? null,
    groups: entry.groups ?? [],
    hadithCount,
  };
}

function resolvePeople(names: string[]) {
  return names.map((name) => {
    const entry = findNarratorByName(name);
    return {
      name: entry?.name ?? name,
      requestedName: name,
      id: entry?.id ?? stubIdFor(name),
      generation: entry?.generation ?? null,
      reliability: entry?.reliability ?? null,
      diedAH: entry?.diedAH ?? null,
      isStub: !entry,
    };
  });
}

/** List the curated narrator web, newest corpus counts attached. */
router.get("/narrators", async (req, res): Promise<void> => {
  const query = String(req.query.q ?? "").trim().toLowerCase();
  const generation = String(req.query.generation ?? "").trim();
  const reliability = String(req.query.reliability ?? "").trim();

  // Same match rule as the profile/text list so a narrator's count is identical
  // in the index, the profile header and the hadith list. Precomputed counts are
  // read in one query; a fresh database falls back to live counting.
  const stored = await getStoredCounts(NARRATOR_DB.map((entry) => entry.id));
  let entries = await mapLimit(NARRATOR_DB, 6, async (entry) => {
    const known = stored.get(entry.id);
    if (known) {
      const chainLinked = known.graph > 0;
      return publicEntry(entry, chainLinked ? known.graph : known.total, chainLinked ? "chain-id" : "attribution");
    }
    const corpus = await loadCorpusByCuratedId(entry.id);
    const counts = await narratorCount(entry, corpus, `id:${entry.id}`);
    const chainLinked = counts.graph > 0;
    return publicEntry(entry, chainLinked ? counts.graph : counts.total, chainLinked ? "chain-id" : "attribution");
  });

  if (query) {
    const needle = norm(query);
    const direct = findNarratorByName(query);
    entries = entries.filter((entry) => {
      if (direct?.id === entry.id) return true;
      const haystack = norm(
        [
          entry.name,
          entry.nameArabic,
          entry.kunya,
          entry.laqab,
          entry.region,
          entry.notableFor,
          entry.bio,
        ]
          .filter(Boolean)
          .join(" "),
      );
      return haystack.includes(needle);
    });
  }
  if (generation) {
    entries = entries.filter((entry) => entry.generation === generation);
  }
  if (reliability) {
    entries = entries.filter((entry) => entry.reliability === reliability);
  }

  entries.sort((a, b) => {
    if (b.hadithCount !== a.hadithCount) return b.hadithCount - a.hadithCount;
    return (a.diedAH ?? 9999) - (b.diedAH ?? 9999);
  });

  const generations = [...new Set(NARRATOR_DB.map((entry) => entry.generation))];
  const reliabilities = [...new Set(NARRATOR_DB.map((entry) => entry.reliability))];

  res.json({
    total: entries.length,
    narrators: entries,
    generations,
    reliabilities,
    source: NARRATOR_SOURCE,
  });
});

/** Full narrator profile with resolved teachers and students. */
router.get("/narrators/:narratorId", async (req, res): Promise<void> => {
  const narratorId = String(req.params.narratorId);
  // Task K: the Messenger ﷺ is a separate entity, never a narrator row.
  if (narratorId === "prophet") {
    res.status(404).json({
      error: "The Messenger ﷺ is not a narrator. See the Seerah page.",
      code: "prophet",
      seerahUrl: "/seerah",
    });
    return;
  }
  const { entry, corpus } = await resolveEntry(narratorId);

  if (!entry && isStubId(narratorId)) {
    const requestedName = nameFromStubId(narratorId);
    const breakdown = await narratorCount(null, null, `stub:${requestedName}`, requestedName);
    res.json({
      id: narratorId,
      name: requestedName,
      nameArabic: /[\u0600-\u06FF]/.test(requestedName) ? requestedName : "",
      generation: "Unknown",
      reliability: "Unknown",
      reliabilityArabic: "",
      region: "Unknown",
      bio: "No biography yet. This profile is built from chain data only. A sourced biography will appear here after the rijāl corpus is imported and reviewed.",
      weaknessReason: "",
      notableFor: "",
      transmissionMethod: "",
      teachers: [],
      students: [],
      scholarsOpinions: [],
      hadithCount: breakdown.total,
      hadithCountBreakdown: breakdown,
      teachersResolved: [],
      studentsResolved: [],
      verifiedChainLinks: 0,
      isStub: true,
      source: NARRATOR_SOURCE,
    });
    return;
  }

  if (!entry) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }

  const statKey = corpus?.curatedId ?? entry.id;
  const stored = statKey ? (await getStoredCounts([statKey])).get(statKey) : undefined;
  const breakdown = stored ?? (await narratorCount(entry, corpus, `id:${statKey}`));
  const chainLinked = breakdown.graph > 0;
  const hadithCount = chainLinked ? breakdown.graph : breakdown.total;
  const teachers = corpus
    ? (await corpusRelations(Number(corpus.id))).teachers
    : resolvePeople(entry.teachers ?? []);
  const students = corpus
    ? (await corpusRelations(Number(corpus.id))).students
    : resolvePeople(entry.students ?? []);

  // Verified links come from the imported chain graph only. The graph count is
  // keyed by narrator ID; a name string is never treated as a link.
  const verifiedChainLinks = breakdown.graph;

  res.json({
    ...publicEntry(entry, hadithCount, chainLinked ? "chain-id" : "attribution"),
    hadithCountBreakdown: breakdown,
    teachersResolved: teachers,
    studentsResolved: students,
    verifiedChainLinks,
    statementsRecorded: corpus?.statementsRecorded ?? 0,
    statementsNote: corpus
      ? "Critic statements are counted but not shown as sourced verdicts: the hadith-kg dataset carries no book or page fields."
      : undefined,
    isStub: false,
    source: corpus ? NARRATOR_CORPUS_SOURCE : NARRATOR_SOURCE,
  });
});

/**
 * Hadith associated with one narrator.
 *
 * Match method A: the record's `narrator` column names this person (usually a
 * Companion). Match method B: the Arabic chain text contains the narrator's
 * Arabic name. B is a text match, not yet a verified graph edge; the response
 * says which method produced each row.
 */
router.get("/narrators/:narratorId/hadiths", async (req, res): Promise<void> => {
  const narratorId = String(req.params.narratorId);
  const { entry, corpus } = await resolveEntry(narratorId);
  const stubName = !entry && isStubId(narratorId) ? nameFromStubId(narratorId) : null;
  if (!entry && !stubName) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }

  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const offset = (page - 1) * limit;

  const collectionFilter = String(req.query.collection ?? "").trim();
  const gradeFilter = String(req.query.grade ?? "").trim();

  const statKey = corpus?.curatedId ?? entry?.id ?? null;
  const storedCounts = statKey ? await getStoredCounts([statKey]) : new Map();
  const knownTotal = statKey ? storedCounts.get(statKey)?.total : undefined;
  const graphIds = await idOnlyHadithIds(entry, corpus);
  const chainLinked = graphIds.length > 0;
  const storedLinks =
    !chainLinked && statKey ? await getStoredLinks(statKey) : null;
  const match =
    chainLinked || storedLinks ? null : await buildNarratorMatch(entry, corpus, stubName);

  try {
    const collections = await db.select().from(hadithCollectionsTable);
    const nameById = new Map(collections.map((collection) => [collection.id, collection.name]));

    let baseWhere: SQL = sql`false`;
    if (chainLinked) {
      baseWhere = sql`${hadithsTable.id} = any(${sql.raw(`ARRAY[${graphIds.join(",")}]::int[]`)})`;
    } else if (storedLinks) {
      baseWhere = storedLinks.length
        ? sql`${hadithsTable.id} = any(${sql.raw(`ARRAY[${storedLinks.join(",")}]::int[]`)})`
        : sql`false`;
    } else if (match) {
      const union = unionIdQuery(match);
      baseWhere = union ? sql`${hadithsTable.id} in (${union})` : sql`false`;
    }
    const where = and(
      baseWhere,
      collectionFilter ? eq(hadithsTable.collectionId, collectionFilter) : undefined,
      gradeFilter ? eq(hadithsTable.grade, gradeFilter) : undefined,
    );

    const [countRow, rows] = await Promise.all([
      db
        .select({ count: sql<number>`cast(count(*) as int)` })
        .from(hadithsTable)
        .where(where),
      db
        .select()
        .from(hadithsTable)
        .where(where)
        .orderBy(sql`${hadithsTable.id} asc`)
        .limit(limit)
        .offset(offset),
    ]);

    const total = countRow[0]?.count ?? 0;

    res.json({
      narratorId: entry?.id ?? narratorId,
      narratorName: entry?.name ?? stubName ?? narratorId,
      matchMethod: chainLinked ? "chain_id" : "attribution_fallback",
      matchNote: chainLinked
        ? "Every record here contains this narrator's ID in the imported chain graph. The profile header uses the same ID-only set, so the two numbers agree; kunya and name-text matches are shown only as hints and never inflate this count."
        : "No chain-ID link was found for this narrator, so the list falls back to attribution matches (narrator field, translation or Arabic text). This is labelled as attribution, not a verified narrator-to-hadith edge.",
      totalAll: chainLinked
        ? graphIds.length
        : knownTotal ?? (await countNarratorHadiths(entry, corpus, stubName)),
      total,
      page,
      limit,
      hadiths: rows.map((hadith) => ({
        ...hadith,
        id: String(hadith.id),
        collectionName: nameById.get(hadith.collectionId) ?? hadith.collectionId,
        topics: hadith.topics ?? [],
      })),
      source: corpus ? NARRATOR_CORPUS_SOURCE : NARRATOR_SOURCE,
    });
  } catch {
    res.json({
      narratorId: entry?.id ?? narratorId,
      narratorName: entry?.name ?? stubName ?? narratorId,
      matchMethod: "unavailable",
      matchNote:
        "The corpus is not reachable in this data mode, so no hadith list can be shown. The biography is still the curated source record.",
      total: 0,
      page,
      limit,
      hadiths: [],
      source: corpus ? NARRATOR_CORPUS_SOURCE : NARRATOR_SOURCE,
    });
  }
});

/** Teacher/student graph for the narrator page and tree branches. */
router.get("/narrators/:narratorId/network", async (req, res): Promise<void> => {
  const narratorId = String(req.params.narratorId);
  const { entry, corpus } = await resolveEntry(narratorId);
  if (!entry && !isStubId(narratorId)) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }
  if (!entry) {
    const name = nameFromStubId(narratorId);
    res.json({
      narratorId,
      nodes: [{ id: narratorId, name, generation: "Unknown", reliability: "Unknown", role: "focus" }],
      edges: [],
      source: NARRATOR_SOURCE,
    });
    return;
  }
  const teachers = corpus
    ? (await corpusRelations(Number(corpus.id))).teachers
    : resolvePeople(entry.teachers ?? []);
  const students = corpus
    ? (await corpusRelations(Number(corpus.id))).students
    : resolvePeople(entry.students ?? []);
  const nodes = [
    { id: entry.id, name: entry.name, generation: entry.generation, reliability: entry.reliability, role: "focus" },
    ...teachers.map((person) => ({ ...person, role: "teacher" })),
    ...students.map((person) => ({ ...person, role: "student" })),
  ];
  const edges = [
    ...teachers.map((person) => ({
      from: person.id ?? person.name,
      to: entry.id,
      relation: "teacher_of",
    })),
    ...students.map((person) => ({
      from: entry.id,
      to: person.id ?? person.name,
      relation: "teacher_of",
    })),
  ];

  res.json({
    narratorId: entry.id,
    nodes,
    edges,
    source: corpus ? NARRATOR_CORPUS_SOURCE : NARRATOR_SOURCE,
  });
});

export default router;
