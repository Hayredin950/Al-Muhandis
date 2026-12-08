import { Router, type IRouter } from "express";
import { and, eq, sql } from "drizzle-orm";
import { assessStoredGrade, isConsensusCollection, db, pool, graphPool, hadithsTable, hadithCollectionsTable, narratorsTable, hadithIsnadTable, ayahHadithLinksTable, ayahsTable, surahsTable } from "@workspace/db";
import {
  GetHadithIsnadParams,
  GetHadithRelatedAyahsParams,
  ListHadithsParams,
  ListHadithsQueryParams,
} from "@workspace/api-zod";
import {
  PROXY_COLLECTIONS,
  COLLECTION_GRADE_ESTIMATES,
  HADEETHENC_COLLECTION_ID,
  fetchProxyHadith,
  fetchProxyHadithPage,
  fetchHadeethEncProxyPage,
  isHadeethEncCollection,
  type ProxyHadith,
} from "../services/hadith-proxy";
import {
  fetchHadeethEncCategories,
  type HadeethEncCategory,
} from "../services/islamic-content";
import { calculateOverallGrade, parseIsnad } from "../utils/isnad-parser.js";
import { enrichIsnadNarrators } from "../utils/isnad-enrichment.js";

const router: IRouter = Router();

function isProxyCollection(collectionId: string): boolean {
  return collectionId in PROXY_COLLECTIONS || isHadeethEncCollection(collectionId);
}

async function countDbHadiths(collectionId: string): Promise<number> {
  const [row] = await db
    .select({ count: sql<number>`cast(count(*) as int)` })
    .from(hadithsTable)
    .where(eq(hadithsTable.collectionId, collectionId));
  return row?.count ?? 0;
}

async function findDbHadith(collectionId: string, hadithNumber: string) {
  const [row] = await db
    .select()
    .from(hadithsTable)
    .where(
      and(
        eq(hadithsTable.collectionId, collectionId),
        eq(hadithsTable.hadithNumber, hadithNumber),
      ),
    );
  return row ?? null;
}

const HADEETHENC_COLLECTION_BASE = {
  id: HADEETHENC_COLLECTION_ID,
  name: "HadeethEnc — Curated Authentic Hadith",
  nameArabic: "حديث إنك — أحاديث مختارة",
  author: "HadeethEnc (hadeethenc.com)",
  description:
    "A curated, editorially reviewed collection of authentic hadith with Arabic text, English translation, grading, attribution, and scholarly explanation. Published by HadeethEnc.",
  era: "Contemporary curation",
};

const GRADE_TERM_MAP: Record<string, string> = {
  "daif": "Ḍaʿīf (Weak)",
  "da'if": "Ḍaʿīf (Weak)",
  "daif maqtu": "Ḍaʿīf Maqṭūʿ (weak with broken chain)",
  "daif jiddan": "Ḍaʿīf Jiddan (Very Weak)",
  "hasan": "Ḥasan (Good)",
  "hasan sahih": "Ḥasan Ṣaḥīḥ (Good/Authentic)",
  "sahih": "Ṣaḥīḥ (Authentic)",
  "mawdu": "Mawḍūʿ (Fabricated)",
  "mawdhu": "Mawḍūʿ (Fabricated)",
  "munkar": "Munkar (Denounced)",
  "mursal": "Mursal (Disconnected — Companion link missing)",
  "munqati": "Munqaṭiʿ (Broken chain)",
  "shadh": "Shādh (Anomalous)",
  "matruk": "Matrūk (Abandoned — narrator accused of lying)",
};

function formatGradeReason(gradeReason: string, grade: string): string {
  const parts = gradeReason.split("|").map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return "";

  const gradeLabel: Record<string, string> = {
    "Da'if": "weak", "Munkar": "Munkar (denounced)", "Mawdu'": "fabricated (Mawḍūʿ)",
    "Unknown": "unclassified", "Hasan": "good (Ḥasan)", "Sahih": "authentic (Ṣaḥīḥ)",
  };
  const gradeDesc = gradeLabel[grade] ?? grade.toLowerCase();

  const verdicts = parts.map((p) => {
    const idx = p.indexOf(":");
    if (idx === -1) return p;
    const scholar = p.slice(0, idx).trim();
    const verdict = p.slice(idx + 1).trim().toLowerCase();
    const formatted = GRADE_TERM_MAP[verdict] ?? p.slice(idx + 1).trim();
    return `${scholar}: ${formatted}`;
  });

  const uniqueVerdicts = [...new Set(verdicts)];
  const intro = `Scholars assessed this specific chain as ${gradeDesc}. `;
  return intro + uniqueVerdicts.join(" · ");
}

async function buildIsnadChain(
  hadith: { id: number; arabicText: string; narrator: string; grade: string; gradeReason?: string | null },
  collectionName: string
) {
  const parsed = parseIsnad(hadith.arabicText ?? "", hadith.narrator ?? "", hadith.grade);
  // The text parser only knows the curated study set. Resolve the remaining
  // links against the imported rijāl corpus, using this hadith's sourced kg
  // route path when one exists. Ambiguous names keep a candidate list.
  const narrators = await enrichIsnadNarrators(parsed.narrators, Number(hadith.id), {
    isnadPresent: parsed.isnadPresent,
  });
  const recomputed = calculateOverallGrade(narrators, hadith.grade);
  const reachesProphet = narrators.some((narrator) => narrator.role === "prophet");
  // The parser evaluated the chain before corpus resolution; drop its
  // "stops before the Prophet" note once the resolved chain reaches him.
  const structuralDefects = (parsed.defects ?? []).filter(
    (defect) => !(reachesProphet && defect.includes("does not explicitly reach")),
  );
  const sourceDefects = hadith.gradeReason
    ? extractDefectsFromReason(hadith.gradeReason)
    : [];
  // Keep the scholarly grade reason, but never hide a structural problem the
  // parser found in the text: an unnamed narrator or a chain that stops before
  // the Prophet is not a continuous isnad.
  const parsedAnalysis = recomputed.analysis ?? "";
  const chainAnalysis = hadith.gradeReason
    ? `${formatGradeReason(hadith.gradeReason, hadith.grade)}${
        parsedAnalysis.includes("stops before the Prophet") ? ` ${parsedAnalysis}` : ""
      }`
    : parsedAnalysis;
  return {
    hadithId: String(hadith.id),
    narrators,
    overallGrade: parsed.overallGrade,
    chainAnalysis,
    // The chain portion only. The full matn is already rendered in the hadith
    // header, so the isnad tab shows this text exactly once.
    isnadText: parsed.chainText,
    defects: [
      ...new Set([...sourceDefects, ...structuralDefects, ...(recomputed.defects ?? [])]),
    ],
    isnadPresent: parsed.isnadPresent,
    chainCompanionOnly: parsed.chainCompanionOnly,
  };
}

function extractDefectsFromReason(gradeReason: string): string[] {
  const defects: string[] = [];
  const lower = gradeReason.toLowerCase();
  if (lower.includes("maqtu")) defects.push("Chain is maqṭūʿ (cut off) — the chain does not reach the Companion level or above.");
  if (lower.includes("mursal")) defects.push("Chain is mursal — the Companion link is missing; a Tābiʿī narrates directly from the Prophet ﷺ.");
  if (lower.includes("munqati")) defects.push("Chain is munqaṭiʿ — one or more links in the chain are missing.");
  if (lower.includes("mawdu") || lower.includes("mawdhu")) defects.push("Scholars identified this as Mawḍūʿ (fabricated) — the chain contains a known fabricator or the content has been proven invented.");
  if (lower.includes("munkar")) defects.push("Graded Munkar — this narration contradicts what more reliable narrators have reported on the same subject.");
  if (lower.includes("matruk")) defects.push("Chain contains a matrūk narrator — someone who was accused of lying in hadith transmission.");
  if (lower.includes("shadh") || lower.includes("syadh")) defects.push("Graded Shādh — a trustworthy narrator contradicts the majority of reliable narrators here.");
  if (defects.length === 0 && (lower.includes("daif") || lower.includes("da'if"))) {
    defects.push("Scholars found one or more narrators in this specific chain to be unreliable (ḍaʿīf) — poor memory, unknown identity, or a gap in transmission.");
  }
  return defects;
}

/**
 * Grades are stored in a small canonical set because the source editions use
 * different English wordings. Two important sub-grades survive only in the
 * preserved `grade_reason` text:
 *   - "Da'if Jiddan" (very weak) was written by the source as "very weak",
 *     "very daif", "extremely weak", or "da'if jiddan".
 *   - "Hasan Sahih" appears in Tirmidhi-type gradings as "hasan sahih".
 * Deriving them here keeps the headline numbers tied to the rows actually in
 * the database instead of the old hand-written estimate table.
 */
const VERY_WEAK_RE = "(jiddan|very weak|very daif|extremely weak|extremely daif)";
const HASAN_SAHIH_RE = "hasan[[:space:]]+sahih";

function canonicalGrade(grade: string): string {
  const g = grade.trim().toLowerCase().replace(/[’`]/g, "'");
  const map: Record<string, string> = {
    "sahih": "Sahih",
    "hasan": "Hasan",
    "hasan sahih": "Hasan Sahih",
    "da'if": "Da'if",
    "daif": "Da'if",
    "da'if jiddan": "Da'if Jiddan",
    "daif jiddan": "Da'if Jiddan",
    "munkar": "Munkar",
    "matruk": "Matruk",
    "mawdu'": "Mawdu'",
    "mawdu": "Mawdu'",
    "mawdhu": "Mawdu'",
    "mursal": "Mursal",
    "munqati'": "Munqati'",
    "munqati": "Munqati'",
    "shadh": "Shadh",
    "unknown": "Unknown",
  };
  return map[g] ?? grade;
}

/**
 * Add the exact per-grader verdicts and the source wording to every hadith the
 * API returns. The canonical grade is recomputed from the preserved grader
 * list, so a stale stored value can never leak a wrong Sahih label.
 */
function gradeFields(hadith: { grade: string; gradeReason?: string | null }) {
  const assessment = assessStoredGrade(hadith.grade, hadith.gradeReason);
  return {
    grade: assessment.grade,
    gradeDetail: assessment.detail,
    graders: assessment.graders,
  };
}

/**
 * Task J: the corpus meaning-group this hadith maps to, if any. Returned with
 * the reader payload so the page can show a mapping badge and link to the chain
 * graph without a second round-trip. A missing graph table is not an error.
 */
async function kgMappingFields(hadithId: number) {
  try {
    const { rows } = await pool.query<{
      kg_hadith_id: number;
      kg_group_id: number;
      method: string;
      confidence: number;
      verified: boolean;
    }>(
      `SELECT kg_hadith_id, kg_group_id, method, confidence, verified
         FROM hadith_kg_map
        WHERE our_hadith_id = $1`,
      [hadithId],
    );
    const row = rows[0];
    if (!row) return null;

    // Graph counts live in the optional graph database; they are a separate
    // query because cross-database joins are not possible.
    let routes = 0;
    let hadiths = 0;
    try {
      const stats = await graphPool.query<{ routes: number; hadiths: number }>(
        `SELECT count(*)::int AS routes, count(DISTINCT hadith_id)::int AS hadiths
           FROM kg_sanads WHERE group_id = $1`,
        [row.kg_group_id],
      );
      routes = stats.rows[0]?.routes ?? 0;
      hadiths = stats.rows[0]?.hadiths ?? 0;
    } catch {
      // Graph tables may not be imported yet; the mapping badge still works.
    }

    return {
      kgHadithId: row.kg_hadith_id,
      kgGroupId: row.kg_group_id,
      method: row.method,
      confidence: row.confidence,
      verified: row.verified,
      routes,
      hadiths,
      computedFrom: "computed from chains in this corpus (hadith-kg)",
    };
  } catch {
    return null;
  }
}

function gradeCondition(grade: string) {
  const canonical = canonicalGrade(grade);
  if (canonical === "Da'if Jiddan") {
    return and(
      eq(hadithsTable.grade, "Da'if"),
      sql`lower(coalesce(${hadithsTable.gradeReason}, '')) ~ ${VERY_WEAK_RE}`,
    )!;
  }
  if (canonical === "Hasan Sahih") {
    return and(
      eq(hadithsTable.grade, "Hasan"),
      sql`lower(coalesce(${hadithsTable.gradeReason}, '')) ~ ${HASAN_SAHIH_RE}`,
    )!;
  }
  return eq(hadithsTable.grade, canonical);
}

// Totals are DB-only. Counting proxy/estimate collections here produced an
// inflated headline (72k) that did not match the 36k rows users could open.
router.get("/hadith/summary", async (_req, res): Promise<void> => {
  const [importedCollections, gradeCounts, derivedCounts, narratorCount, collectionGradeCounts] =
    await Promise.all([
      db.selectDistinct({ collectionId: hadithsTable.collectionId }).from(hadithsTable),
      db.select({
        grade: hadithsTable.grade,
        count: sql<number>`cast(count(*) as int)`,
      }).from(hadithsTable).groupBy(hadithsTable.grade),
      Promise.all([
        db.select({ count: sql<number>`cast(count(*) as int)` }).from(hadithsTable)
          .where(gradeCondition("Da'if Jiddan")),
        db.select({ count: sql<number>`cast(count(*) as int)` }).from(hadithsTable)
          .where(gradeCondition("Hasan Sahih")),
      ]),
      db.select({ count: sql<number>`cast(count(distinct ${hadithsTable.narrator}) as int)` })
        .from(hadithsTable),
      db.select({
        collectionId: hadithsTable.collectionId,
        grade: hadithsTable.grade,
        count: sql<number>`cast(count(*) as int)`,
      }).from(hadithsTable).groupBy(hadithsTable.collectionId, hadithsTable.grade),
    ]);

  const totalDbHadiths = gradeCounts.reduce((sum, r) => sum + r.count, 0);
  const gradeMap = new Map(gradeCounts.map((r) => [r.grade, r.count]));
  const count = (key: string, ...aliases: string[]) =>
    [key, ...aliases].reduce((sum, k) => sum + (gradeMap.get(k) ?? 0), 0);

  const daifJiddan = derivedCounts[0]?.[0]?.count ?? 0;
  const hasanSahih = derivedCounts[1]?.[0]?.count ?? 0;

  // Per-collection counts are the single source the collection cards read, so
  // their sum always equals totalHadiths on this same response.
  const collectionCounts: Record<string, number> = {};
  let consensusTotal = 0;
  let consensusSahih = 0;
  for (const row of collectionGradeCounts) {
    collectionCounts[row.collectionId] = (collectionCounts[row.collectionId] ?? 0) + row.count;
    if (isConsensusCollection(row.collectionId)) {
      consensusTotal += row.count;
      if (row.grade === "Sahih") consensusSahih += row.count;
    }
  }
  const sahihTotal = count("Sahih");

  res.json({
    totalCollections: importedCollections.length,
    totalHadiths: totalDbHadiths,
    totalNarrators: narratorCount[0]?.count ?? 0,
    collectionCounts,
    gradeBreakdown: {
      sahih: sahihTotal,
      // Bukhari and Muslim are authentic by scholarly consensus, not by a
      // per-hadith verdict. The UI footnotes this instead of hiding it.
      consensusSahih,
      sahihPerHadith: Math.max(0, sahihTotal - consensusSahih),
      consensusTotal,
      hasan: Math.max(0, count("Hasan") - hasanSahih),
      hasanSahih,
      daif: Math.max(0, count("Da'if", "Daif") - daifJiddan),
      daifJiddan,
      munkar: count("Munkar"),
      matruk: count("Matruk"),
      mawdu: count("Mawdu'", "Mawdu", "Mawdhu"),
      mursal: count("Mursal"),
      munqati: count("Munqati'", "Munqati"),
      shadh: count("Shadh"),
      unknown: count("Unknown"),
    },
    gradeNote:
      "Totals come only from the imported collections. Bukhari and Muslim are graded Sahih by scholarly consensus; other collections use the per-hadith grades in their source edition. “Da'if Jiddan” and “Ḥasan Ṣaḥīḥ” are derived from the preserved grading text of each narration.",
  });
});

// Filter hadiths by grade. DB-only: an empty grade is a real zero in this
// corpus, not a reason to serve an unrelated estimate.
router.get("/hadith/by-grade/:grade", async (req, res): Promise<void> => {
  const grade = decodeURIComponent(String(req.params.grade));
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10));
  const limit = Math.min(20, Math.max(5, parseInt(String(req.query.limit ?? "15"), 10)));
  const collection = req.query.collection ? String(req.query.collection) : undefined;

  const conditions = [gradeCondition(grade)];
  if (collection) conditions.push(eq(hadithsTable.collectionId, collection));
  const where = and(...conditions);

  const [countRow, collections] = await Promise.all([
    db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(hadithsTable)
      .where(where),
    db.select().from(hadithCollectionsTable),
  ]);
  const dbTotal = countRow?.[0]?.count ?? 0;

  const rows = dbTotal > 0
    ? await db.select().from(hadithsTable).where(where)
        .orderBy(
          hadithsTable.collectionId,
          sql`nullif(regexp_replace(${hadithsTable.hadithNumber}, '[^0-9.].*$', ''), '')::numeric nulls last`,
          hadithsTable.hadithNumber,
        )
        .limit(limit)
        .offset((page - 1) * limit)
    : [];

  const nameById = new Map(collections.map((c) => [c.id, c.name]));
  res.json({
    hadiths: rows.map((h) => ({
      ...h,
      ...gradeFields(h),
      id: String(h.id),
      collectionName: nameById.get(h.collectionId) ?? h.collectionId,
      topics: h.topics ?? [],
    })),
    total: dbTotal,
    page,
    limit,
    grade: canonicalGrade(grade),
    source: "database",
    note:
      dbTotal === 0
        ? "No narration in the imported corpus carries this grade. This is a real zero, not a loading error; the canonical collections do not contain fabricated narrations."
        : undefined,
  });
});

// Per-collection grade stats — real counts from the imported corpus when
// available, scholarly estimates only for collections not yet seeded.
router.get("/hadith/collection-grade-stats/:collectionId", async (req, res): Promise<void> => {
  const { collectionId } = req.params;

  const rows = await db
    .select({
      grade: hadithsTable.grade,
      count: sql<number>`cast(count(*) as int)`,
    })
    .from(hadithsTable)
    .where(eq(hadithsTable.collectionId, collectionId))
    .groupBy(hadithsTable.grade);

  if (rows.length > 0) {
    const gradeStats = Object.fromEntries(rows.map((r) => [r.grade, r.count]));
    const totalHadiths = rows.reduce((sum, r) => sum + r.count, 0);
    res.json({ collectionId, gradeStats, totalHadiths, hasGradeData: true, source: "database" });
    return;
  }

  const col = PROXY_COLLECTIONS[collectionId as string];
  if (!col) { res.status(404).json({ error: "Not found" }); return; }
  const gradeStats = COLLECTION_GRADE_ESTIMATES[collectionId as string] ?? {};
  res.json({ collectionId, gradeStats, totalHadiths: col.total, hasGradeData: col.hasGradeData, source: "estimate" });
});

const AUTHENTICITY_ORDER = [
  "bukhari", "muslim", "abu-dawud", "tirmidhi", "nasai", "ibn-majah", "malik", "nawawi-40", "ahmad",
];

router.get("/hadith/collections", async (_req, res): Promise<void> => {
  const [collections, categories, counts] = await Promise.all([
    db.select().from(hadithCollectionsTable),
    fetchHadeethEncCategories().catch((): HadeethEncCategory[] => []),
    db
      .select({
        collectionId: hadithsTable.collectionId,
        count: sql<number>`cast(count(*) as int)`,
      })
      .from(hadithsTable)
      .groupBy(hadithsTable.collectionId),
  ]);

  const countById = new Map(counts.map((c) => [c.collectionId, c.count]));

  const curatedTotal = categories
    .filter((category) => !category.parentId)
    .reduce((sum, category) => sum + category.hadeethsCount, 0);

  const curatedCollection = {
    ...HADEETHENC_COLLECTION_BASE,
    totalHadiths: curatedTotal,
  };

  // Only list collections that actually have imported rows, and report the
  // real row count so the UI never shows a stale/estimated total.
  const imported = collections
    .filter((c) => (countById.get(c.id) ?? 0) > 0)
    .map((c) => ({ ...c, totalHadiths: countById.get(c.id) ?? c.totalHadiths }));

  const sorted = [...imported].sort((a, b) => {
    const ai = AUTHENTICITY_ORDER.indexOf(a.id);
    const bi = AUTHENTICITY_ORDER.indexOf(b.id);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });

  res.json([...sorted, curatedCollection]);
});

// Official HadeethEnc curated collection — category browser.
router.get("/hadith/hadeethenc/categories", async (req, res): Promise<void> => {
  try {
    const categories = await fetchHadeethEncCategories();
    res.json(categories);
  } catch (err) {
    req.log.error({ err }, "HadeethEnc categories fetch failed");
    res.status(503).json({ error: "HadeethEnc categories unavailable" });
  }
});

// Official HadeethEnc curated collection — hadiths in one category.
router.get("/hadith/hadeethenc/categories/:categoryId/hadiths", async (req, res): Promise<void> => {
  const categoryId = String(req.params.categoryId ?? "");
  const page = Math.max(1, parseInt(String(req.query.page ?? "1"), 10) || 1);
  const limit = Math.min(50, Math.max(1, parseInt(String(req.query.limit ?? "20"), 10) || 20));

  if (!categoryId) {
    res.status(400).json({ error: "Category is required" });
    return;
  }

  try {
    const result = await fetchHadeethEncProxyPage(categoryId, page, limit);
    res.json(result);
  } catch (err) {
    req.log.error({ err, categoryId }, "HadeethEnc category fetch failed");
    res.status(503).json({ error: "HadeethEnc category unavailable" });
  }
});

router.get("/hadith/collections/:collectionId/chapter-hadiths", async (req, res): Promise<void> => {
  const { collectionId } = req.params;
  const from = parseInt(String(req.query.from ?? ""), 10);
  const to = parseInt(String(req.query.to ?? ""), 10);
  if (!collectionId || !from || !to || isNaN(from) || isNaN(to) || from > to) {
    res.status(400).json({ error: "Invalid range parameters" });
    return;
  }
  const count = Math.min(to - from + 1, 150);
  const numbers = Array.from({ length: count }, (_, i) => from + i);

  if (isProxyCollection(collectionId)) {
    const hadiths = await Promise.all(numbers.map((n) => fetchProxyHadith(collectionId, n)));
    res.json({ hadiths: hadiths.filter((h): h is ProxyHadith => h !== null), total: count });
    return;
  }

  const allHadiths = await db.select().from(hadithsTable).where(eq(hadithsTable.collectionId, collectionId));
  const ranged = allHadiths.filter((h) => {
    const n = parseInt(h.hadithNumber, 10);
    return n >= from && n <= to;
  });
  res.json({ hadiths: ranged, total: ranged.length });
});

router.get("/hadith/collections/:collectionId/hadiths", async (req, res): Promise<void> => {
  const params = ListHadithsParams.safeParse({ collectionId: req.params.collectionId });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const query = ListHadithsQueryParams.safeParse(req.query);
  const page = (query.success && query.data.page) ? query.data.page : 1;
  const limit = (query.success && query.data.limit) ? query.data.limit : 20;

  const collectionId = params.data.collectionId;

  if (isProxyCollection(collectionId) && (await countDbHadiths(collectionId)) === 0) {
    const result = await fetchProxyHadithPage(collectionId, page, limit);
    res.json({
      hadiths: result.hadiths,
      total: result.total,
      page: result.page,
      limit: result.limit,
    });
    return;
  }

  const offset = (page - 1) * limit;
  const [countRow, paginated, collection] = await Promise.all([
    db
      .select({ count: sql<number>`cast(count(*) as int)` })
      .from(hadithsTable)
      .where(eq(hadithsTable.collectionId, collectionId)),
    db
      .select()
      .from(hadithsTable)
      .where(eq(hadithsTable.collectionId, collectionId))
      .orderBy(
        sql`nullif(regexp_replace(${hadithsTable.hadithNumber}, '[^0-9.].*$', ''), '')::numeric nulls last`,
        hadithsTable.hadithNumber,
      )
      .limit(limit)
      .offset(offset),
    db.select().from(hadithCollectionsTable)
      .where(eq(hadithCollectionsTable.id, collectionId)).then((r) => r[0]),
  ]);
  const total = countRow[0]?.count ?? 0;

  res.json({
    hadiths: paginated.map((h) => ({
      ...h,
      ...gradeFields(h),
      collectionName: collection?.name ?? h.collectionId,
      topics: h.topics ?? [],
    })),
    total,
    page,
    limit,
  });
});

// Daily hadith — DB-first for variety, proxy fallback
router.get("/hadith/daily", async (_req, res): Promise<void> => {
  const now = new Date();
  const dayOfYear = Math.floor(
    (now.getTime() - new Date(now.getFullYear(), 0, 0).getTime()) / 86_400_000
  );

  // Try DB hadiths first (prefer Sahih/Hasan grades for daily display)
  const [totalResult] = await db.select({ count: sql<number>`cast(count(*) as int)` }).from(hadithsTable);
  const dbTotal = totalResult?.count ?? 0;

  if (dbTotal > 0) {
    const offset = dayOfYear % dbTotal;
    const [hadith] = await db.select().from(hadithsTable).limit(1).offset(offset);
    if (hadith) {
      const collection = await db.select().from(hadithCollectionsTable)
        .where(eq(hadithCollectionsTable.id, hadith.collectionId)).then((r) => r[0]);
      res.json({
        ...hadith,
        id: String(hadith.id),
        collectionName: collection?.name ?? hadith.collectionId,
        topics: hadith.topics ?? [],
      });
      return;
    }
  }

  // Fall back to proxy (Bukhari / Muslim)
  const keys = Object.keys(PROXY_COLLECTIONS) as string[];
  const collectionId = keys[dayOfYear % keys.length] as string;
  const info = PROXY_COLLECTIONS[collectionId];
  if (!info) {
    res.status(404).json({ error: "Daily hadith unavailable" });
    return;
  }
  const hadithNumber = (dayOfYear % info.total) + 1;
  const hadith = await fetchProxyHadith(collectionId, hadithNumber);
  if (!hadith) {
    res.status(404).json({ error: "Daily hadith not found" });
    return;
  }
  res.json({ ...hadith, collectionId });
});

// Fetch single hadith — supports both DB ID (numeric) and proxy ID (e.g. "bukhari:1")
router.get("/hadith/:hadithId", async (req, res): Promise<void> => {
  const rawId = req.params.hadithId ?? "";

  // Check for "collectionId:number" format — handles both proxy and DB collections
  if (rawId.includes(":")) {
    const colonIdx = rawId.lastIndexOf(":");
    const collectionId = rawId.slice(0, colonIdx);
    const numberStr = rawId.slice(colonIdx + 1);
    const number = parseInt(numberStr, 10);
    if (!collectionId || !number) {
      res.status(404).json({ error: "Hadith not found" });
      return;
    }

    // Official HadeethEnc curated collection — no invented isnad chain.
    if (isHadeethEncCollection(collectionId)) {
      const hadith = await fetchProxyHadith(collectionId, number);
      if (!hadith) { res.status(404).json({ error: "Hadith not found" }); return; }
      res.json(hadith);
      return;
    }

    // Seeded proxy collections (Bukhari, Muslim): prefer the database.
    const seeded = await findDbHadith(collectionId, String(number));
    if (seeded) {
      const collection = await db.select().from(hadithCollectionsTable)
        .where(eq(hadithCollectionsTable.id, seeded.collectionId)).then((r) => r[0]);
      const isnadChain = await buildIsnadChain(seeded, collection?.name ?? seeded.collectionId);
      res.json({
        ...seeded,
        ...gradeFields(seeded),
        id: String(seeded.id),
        collectionName: collection?.name ?? seeded.collectionId,
        topics: seeded.topics ?? [],
        isnadChain,
        kgMapping: await kgMappingFields(seeded.id),
      });
      return;
    }

    // Proxy collections not yet in the database (CDN fallback)
    if (isProxyCollection(collectionId)) {
      const hadith = await fetchProxyHadith(collectionId, number);
      if (!hadith) { res.status(404).json({ error: "Hadith not found" }); return; }
      const parsed = parseIsnad(hadith.arabicText, hadith.narrator, hadith.grade);
      res.json({
        ...hadith,
        isnadChain: {
          hadithId: hadith.id,
          narrators: parsed.narrators,
          overallGrade: parsed.overallGrade,
          chainAnalysis: parsed.chainAnalysis,
          isnadText: parsed.chainText,
          defects: parsed.defects,
          isnadPresent: parsed.isnadPresent,
          chainCompanionOnly: parsed.chainCompanionOnly,
        },
      });
      return;
    }

    // DB collections — look up by collection_id + hadith_number
    const [dbHadith] = await db.select().from(hadithsTable)
      .where(and(eq(hadithsTable.collectionId, collectionId), eq(hadithsTable.hadithNumber, String(number))));
    if (dbHadith) {
      const collection = await db.select().from(hadithCollectionsTable)
        .where(eq(hadithCollectionsTable.id, dbHadith.collectionId)).then((r) => r[0]);
      const isnadChain = await buildIsnadChain(dbHadith, collection?.name ?? dbHadith.collectionId);
      res.json({
        ...dbHadith,
        ...gradeFields(dbHadith),
        id: String(dbHadith.id),
        collectionName: collection?.name ?? dbHadith.collectionId,
        topics: dbHadith.topics ?? [],
        isnadChain,
        kgMapping: await kgMappingFields(dbHadith.id),
      });
      return;
    }

    res.status(404).json({ error: "Hadith not found" });
    return;
  }

  // Also support "collectionId-number" format for URL-safe IDs
  const dashMatch = rawId.match(/^(.+)-(\d+)$/);
  if (dashMatch) {
    const [, collectionId, numberStr] = dashMatch as [string, string, string];
    if (isProxyCollection(collectionId)) {
      const number = parseInt(numberStr, 10);
      const seeded = await findDbHadith(collectionId, String(number));
      if (seeded) {
        const collection = await db.select().from(hadithCollectionsTable)
          .where(eq(hadithCollectionsTable.id, seeded.collectionId)).then((r) => r[0]);
        const isnadChain = await buildIsnadChain(seeded, collection?.name ?? seeded.collectionId);
        res.json({
          ...seeded,
          ...gradeFields(seeded),
          id: String(seeded.id),
          collectionName: collection?.name ?? seeded.collectionId,
          topics: seeded.topics ?? [],
          isnadChain,
          kgMapping: await kgMappingFields(seeded.id),
        });
        return;
      }
      const hadith = await fetchProxyHadith(collectionId, number);
      if (hadith) {
        if (isHadeethEncCollection(collectionId)) { res.json(hadith); return; }
        const parsed = parseIsnad(hadith.arabicText, hadith.narrator, hadith.grade);
        res.json({
          ...hadith,
          isnadChain: {
            hadithId: hadith.id,
            narrators: parsed.narrators,
            overallGrade: parsed.overallGrade,
            chainAnalysis: parsed.chainAnalysis,
          defects: parsed.defects,
          isnadPresent: parsed.isnadPresent,
          chainCompanionOnly: parsed.chainCompanionOnly,
          },
        });
        return;
      }
    }
  }

  // Numeric DB ID
  const numId = parseInt(rawId, 10);
  if (!numId) {
    res.status(404).json({ error: "Hadith not found" });
    return;
  }
  const [hadith] = await db.select().from(hadithsTable).where(eq(hadithsTable.id, numId));
  if (!hadith) {
    res.status(404).json({ error: "Hadith not found" });
    return;
  }
  const [collection, isnadLinks] = await Promise.all([
    db.select().from(hadithCollectionsTable).where(eq(hadithCollectionsTable.id, hadith.collectionId)).then((r) => r[0]),
    db.select().from(hadithIsnadTable).where(eq(hadithIsnadTable.hadithId, hadith.id)).orderBy(hadithIsnadTable.position),
  ]);

  let isnadChain;
  if (isnadLinks.length > 0) {
    // Use the stored isnad links (seeded collections)
    const allNarrators = await db.select().from(narratorsTable);
    const chainNarrators = isnadLinks.map((link) => {
      const narrator = allNarrators.find((n) => n.id === link.narratorId);
      return narrator ? { ...narrator, heardFrom: narrator.heardFrom ?? [], position: link.position } : null;
    }).filter(Boolean);
    isnadChain = {
      hadithId: String(hadith.id),
      narrators: chainNarrators,
      overallGrade: assessStoredGrade(hadith.grade, hadith.gradeReason).grade,
      chainAnalysis: hadith.gradeReason
        ? formatGradeReason(hadith.gradeReason, hadith.grade)
        : undefined,
      defects: hadith.gradeReason ? extractDefectsFromReason(hadith.gradeReason) : [],
      isnadPresent: true,
      chainCompanionOnly: false,
    };
  } else {
    // No stored isnad — parse from Arabic text
    isnadChain = await buildIsnadChain(hadith, collection?.name ?? hadith.collectionId);
  }

  res.json({
    ...hadith,
    ...gradeFields(hadith),
    id: String(hadith.id),
    collectionName: collection?.name ?? hadith.collectionId,
    topics: hadith.topics ?? [],
    isnadChain,
    kgMapping: await kgMappingFields(hadith.id),
  });
});

router.get("/hadith/:hadithId/isnad", async (req, res): Promise<void> => {
  const params = GetHadithIsnadParams.safeParse({ hadithId: req.params.hadithId });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [hadith] = await db.select().from(hadithsTable).where(eq(hadithsTable.id, params.data.hadithId));
  if (!hadith) {
    res.status(404).json({ error: "Hadith not found" });
    return;
  }
  const isnadLinks = await db.select().from(hadithIsnadTable).where(eq(hadithIsnadTable.hadithId, hadith.id)).orderBy(hadithIsnadTable.position);
  const allNarrators = isnadLinks.length > 0 ? await db.select().from(narratorsTable) : [];
  const chainNarrators = isnadLinks.map((link) => {
    const narrator = allNarrators.find((n) => n.id === link.narratorId);
    return narrator ? { ...narrator, heardFrom: narrator.heardFrom ?? [], position: link.position } : null;
  }).filter(Boolean);

  res.json({
    hadithId: hadith.id,
    narrators: chainNarrators,
    overallGrade: assessStoredGrade(hadith.grade, hadith.gradeReason).grade,
  });
});

router.get("/hadith/:hadithId/related-ayahs", async (req, res): Promise<void> => {
  const params = GetHadithRelatedAyahsParams.safeParse({ hadithId: req.params.hadithId });
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const links = await db.select().from(ayahHadithLinksTable).where(eq(ayahHadithLinksTable.hadithId, params.data.hadithId));
  const ayahIds = links.map((l) => l.ayahId);
  if (ayahIds.length === 0) {
    res.json([]);
    return;
  }
  const allAyahs = await db.select().from(ayahsTable);
  const relevant = allAyahs.filter((a) => ayahIds.includes(a.id));
  const enriched = await Promise.all(relevant.map(async (ayah) => {
    const surah = await db.select().from(surahsTable).where(eq(surahsTable.id, ayah.surahId)).then((r) => r[0]);
    return { ...ayah, surahName: surah?.nameTransliterated ?? "" };
  }));
  res.json(enriched);
});

export default router;
