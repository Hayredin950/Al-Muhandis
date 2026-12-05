import { Router, type IRouter } from "express";
import { ilike, or, sql, type SQL } from "drizzle-orm";
import {
  db,
  hadithsTable,
  hadithCollectionsTable,
  narratorsTable,
  hadithIsnadTable,
} from "@workspace/db";
import {
  NARRATOR_DB,
  findNarratorById,
  stripTashkeel,
  type NarratorEntry,
} from "../data/narrators.js";

const router: IRouter = Router();

const NARRATOR_SOURCE = {
  id: "al-muhandis-curated-rijal",
  name: "Al-Muhandis curated narrator database",
  description:
    "100 narrators with biographies, generation, death year, reliability, jarh wa ta'dil statements, teachers and students. Entries name the critic who gave each verdict. This is a curated study set, not the full 49,819-entry rijāl corpus; the larger graph is on the roadmap.",
  url: "/sources",
  count: NARRATOR_DB.length,
};

function norm(value: string): string {
  return stripTashkeel(value)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/\s+/g, " ")
    .trim();
}

function aliasesFor(entry: NarratorEntry): string[] {
  return [entry.name, entry.kunya, entry.laqab, ...entry.nameNormalized]
    .filter((value): value is string => Boolean(value && value.trim()))
    .map(norm);
}

let countCache: { at: number; map: Map<string, number> } | null = null;

/**
 * One grouped query gives the real number of records whose `narrator` column
 * names each person. The column normally holds the Companion, so later
 * narrators legitimately show zero here; their chain appearances are reported
 * separately by the hadith search route.
 */
async function narratorRecordCounts(): Promise<Map<string, number>> {
  if (countCache && Date.now() - countCache.at < 5 * 60 * 1000) {
    return countCache.map;
  }
  try {
    const rows = await db
      .select({
        narrator: hadithsTable.narrator,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(hadithsTable)
      .groupBy(hadithsTable.narrator);
    const map = new Map<string, number>();
    for (const row of rows) {
      if (!row.narrator) continue;
      const key = norm(row.narrator);
      map.set(key, (map.get(key) ?? 0) + row.count);
    }
    countCache = { at: Date.now(), map };
    return map;
  } catch {
    return new Map();
  }
}

function countFor(entry: NarratorEntry, counts: Map<string, number>): number {
  let total = 0;
  for (const alias of aliasesFor(entry)) {
    total += counts.get(alias) ?? 0;
  }
  return total;
}

function publicEntry(entry: NarratorEntry, hadithCount: number) {
  return {
    id: entry.id,
    name: entry.name,
    nameArabic: entry.nameArabic,
    kunya: entry.kunya,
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
    hadithCount,
  };
}

function resolvePeople(names: string[]) {
  return names.map((name) => {
    const entry = NARRATOR_DB.find(
      (candidate) =>
        norm(candidate.name) === norm(name) ||
        candidate.nameNormalized.some((alias) => norm(alias) === norm(name)),
    );
    return {
      name,
      id: entry?.id ?? null,
      generation: entry?.generation ?? null,
      reliability: entry?.reliability ?? null,
      diedAH: entry?.diedAH ?? null,
    };
  });
}

/** List the curated narrator web, newest corpus counts attached. */
router.get("/narrators", async (req, res): Promise<void> => {
  const query = String(req.query.q ?? "").trim().toLowerCase();
  const generation = String(req.query.generation ?? "").trim();
  const reliability = String(req.query.reliability ?? "").trim();
  const counts = await narratorRecordCounts();

  let entries = NARRATOR_DB.map((entry) =>
    publicEntry(entry, countFor(entry, counts)),
  );

  if (query) {
    entries = entries.filter((entry) => {
      const haystack = [
        entry.name,
        entry.nameArabic,
        entry.kunya,
        entry.laqab,
        entry.region,
        entry.notableFor,
        entry.bio,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return haystack.includes(query);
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
  const entry = findNarratorById(String(req.params.narratorId));
  if (!entry) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }
  const counts = await narratorRecordCounts();
  const teachers = resolvePeople(entry.teachers ?? []);
  const students = resolvePeople(entry.students ?? []);

  // Narrators imported into the relational table can also expose verified
  // hadith_isnad links. The curated entries mostly predate that table, so this
  // is an additional source, not a replacement for the biography above.
  let linkedHadiths = 0;
  try {
    const [row] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(hadithIsnadTable)
      .innerJoin(narratorsTable, sql`${narratorsTable.id} = ${hadithIsnadTable.narratorId}`)
      .where(sql`lower(${narratorsTable.name}) = ${entry.name.toLowerCase()}`);
    linkedHadiths = row?.count ?? 0;
  } catch {
    linkedHadiths = 0;
  }

  res.json({
    ...publicEntry(entry, countFor(entry, counts) + linkedHadiths),
    teachersResolved: teachers,
    studentsResolved: students,
    verifiedChainLinks: linkedHadiths,
    source: NARRATOR_SOURCE,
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
  const entry = findNarratorById(String(req.params.narratorId));
  if (!entry) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }

  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(50, Math.max(5, parseInt(String(req.query.limit ?? "20"), 10) || 20));
  const offset = (page - 1) * limit;

  const nameConditions: SQL[] = aliasesFor(entry)
    .slice(0, 12)
    .map((alias) => ilike(hadithsTable.narrator, `%${alias}%`));

  const chainConditions: SQL[] = entry.nameArabic
    ? [ilike(hadithsTable.arabicText, `%${entry.nameArabic}%`)]
    : [];

  try {
    const collections = await db.select().from(hadithCollectionsTable);
    const nameById = new Map(collections.map((collection) => [collection.id, collection.name]));

    const [nameCountRow] = await db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(hadithsTable)
      .where(or(...nameConditions));

    const nameTotal = nameCountRow?.count ?? 0;
    const usedTextMatch = nameTotal === 0 && chainConditions.length > 0;

    const where = usedTextMatch ? or(...chainConditions) : or(...nameConditions);
    const [countRow, rows] = await Promise.all([
      usedTextMatch
        ? db
            .select({ count: sql<number>`cast(count(*) as int)` })
            .from(hadithsTable)
            .where(where)
        : Promise.resolve([{ count: nameTotal }]),
      db
        .select()
        .from(hadithsTable)
        .where(where)
        .orderBy(sql`${hadithsTable.id} asc`)
        .limit(limit)
        .offset(offset),
    ]);

    res.json({
      narratorId: entry.id,
      narratorName: entry.name,
      matchMethod: usedTextMatch ? "chain_text" : "narrator_field",
      matchNote: usedTextMatch
        ? "No record names this person in the narrator field. These rows contain the Arabic name inside the chain text; that is a text match, not yet a verified narrator-to-hadith edge."
        : "These records name this person in their narrator field.",
      total: countRow[0]?.count ?? 0,
      page,
      limit,
      hadiths: rows.map((hadith) => ({
        ...hadith,
        id: String(hadith.id),
        collectionName: nameById.get(hadith.collectionId) ?? hadith.collectionId,
        topics: hadith.topics ?? [],
      })),
      source: NARRATOR_SOURCE,
    });
  } catch {
    res.json({
      narratorId: entry.id,
      narratorName: entry.name,
      matchMethod: "unavailable",
      matchNote:
        "The corpus is not reachable in this data mode, so no hadith list can be shown. The biography is still the curated source record.",
      total: 0,
      page,
      limit,
      hadiths: [],
      source: NARRATOR_SOURCE,
    });
  }
});

/** Teacher/student graph for the narrator page and tree branches. */
router.get("/narrators/:narratorId/network", async (req, res): Promise<void> => {
  const entry = findNarratorById(String(req.params.narratorId));
  if (!entry) {
    res.status(404).json({ error: "Narrator not found" });
    return;
  }

  const teachers = resolvePeople(entry.teachers ?? []);
  const students = resolvePeople(entry.students ?? []);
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

  res.json({ narratorId: entry.id, nodes, edges, source: NARRATOR_SOURCE });
});

export default router;
