import { eq } from "drizzle-orm";
import { db, hadithsTable } from "@workspace/db";

const CDN_BASE = "https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions";

interface CdnHadith {
  hadithnumber: number;
  arabicnumber?: number;
  text: string;
  grades?: Array<{ name: string; grade: string }>;
  reference?: { book?: number; hadith?: number };
}

interface CdnResponse {
  hadiths: CdnHadith[];
}

function mapGradeString(grade: string): string {
  const g = grade.toLowerCase().trim();
  if (g.includes("mawdu") || g.includes("batil") || g.includes("fabricated")) return "Mawdu'";
  if (g.includes("very daif") || g.includes("very weak") || g.includes("extremely")) return "Da'if";
  if (g.includes("daif") && !g.includes("hasan")) return "Da'if";
  if (g.includes("munkar")) return "Munkar";
  if ((g.includes("hasan") && g.includes("sahih")) || g.includes("hasan sahih")) return "Hasan";
  if (g.includes("hasan")) return "Hasan";
  if (g.includes("sahih") || g.includes("saheeh") || g.includes("authentic")) return "Sahih";
  return "Unknown";
}

function normalizeGrade(grades: Array<{ name: string; grade: string }> | undefined): string {
  if (!grades || grades.length === 0) return "Unknown";
  const preferredScholars = ["Al-Albani", "Shuaib Al Arnaut", "Ahmad Muhammad Shakir", "Zubair Ali Zai"];
  for (const scholar of preferredScholars) {
    const found = grades.find((g) => g.name.toLowerCase().includes(scholar.toLowerCase()));
    if (found) return mapGradeString(found.grade);
  }
  return mapGradeString(grades[0].grade);
}

function extractNarrator(text: string): string {
  if (!text) return "";
  const patterns = [
    /^Narrated\s+(?:by\s+)?([^:]+?):\s/,
    /^([A-Z][a-z]+(?:\s+(?:ibn|bin|bint|al-|al|Abu|Umm|Abd|'Abd|`Abd)[^,:\n]*)?(?:\s+[A-Z][a-z]+)*)\s+(?:narrated|reported):/,
    /^It was narrated from\s+([^:]+?):/,
    /^([A-Z][^,:]+?) said:/,
  ];
  for (const p of patterns) {
    const m = text.match(p);
    if (m?.[1]) return m[1].trim().slice(0, 200);
  }
  return "";
}

async function fetchWithRetry(url: string, retries = 3): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i < retries; i++) {
    try {
      const resp = await fetch(url, { signal: AbortSignal.timeout(60000) });
      if (resp.ok) return resp;
      lastErr = new Error(`HTTP ${resp.status} for ${url}`);
    } catch (e) {
      lastErr = e;
      if (i < retries - 1) await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  throw lastErr;
}

interface CollectionSpec {
  cdnId: string;
  dbId: string;
  /** Used when the source edition carries no per-hadith grading. */
  defaultGrade?: string;
  defaultGradeReason?: string;
}

const CONSENSUS_SAHIH =
  "Sahih by scholarly consensus; this source edition carries no per-hadith grading.";

const COLLECTIONS: CollectionSpec[] = [
  { cdnId: "bukhari", dbId: "bukhari", defaultGrade: "Sahih", defaultGradeReason: CONSENSUS_SAHIH },
  { cdnId: "muslim", dbId: "muslim", defaultGrade: "Sahih", defaultGradeReason: CONSENSUS_SAHIH },
  { cdnId: "tirmidhi", dbId: "tirmidhi" },
  { cdnId: "ibnmajah", dbId: "ibn-majah" },
  { cdnId: "abudawud", dbId: "abu-dawud" },
  { cdnId: "nasai", dbId: "nasai" },
  { cdnId: "malik", dbId: "malik" },
  { cdnId: "qudsi", dbId: "qudsi", defaultGrade: "Sahih", defaultGradeReason: CONSENSUS_SAHIH },
];

async function seedCollection(spec: CollectionSpec): Promise<number> {
  const { cdnId, dbId, defaultGrade, defaultGradeReason } = spec;
  console.log(`\n📚 Fetching ${dbId}...`);

  const [engResp, araResp] = await Promise.all([
    fetchWithRetry(`${CDN_BASE}/eng-${cdnId}.min.json`),
    fetchWithRetry(`${CDN_BASE}/ara-${cdnId}.min.json`).catch(() => null),
  ]);

  const engData = (await engResp.json()) as CdnResponse;
  const araData: CdnResponse | null = araResp
    ? ((await araResp.json().catch(() => null)) as CdnResponse | null)
    : null;

  const araMap = new Map<number, string>();
  if (araData?.hadiths) {
    for (const h of araData.hadiths) {
      araMap.set(h.hadithnumber, h.text ?? "");
    }
  }

  const hadiths = engData.hadiths;
  console.log(`  ${hadiths.length} hadiths (${araMap.size} with Arabic)`);

  // Replace this collection so re-runs stay idempotent (no duplicate rows).
  await db.delete(hadithsTable).where(eq(hadithsTable.collectionId, dbId));

  const BATCH = 100;
  let inserted = 0;

  for (let i = 0; i < hadiths.length; i += BATCH) {
    const batch = hadiths.slice(i, i + BATCH);
    const values = batch.map((h) => {
      const sourceGrade = normalizeGrade(h.grades);
      const usesDefault = sourceGrade === "Unknown" && Boolean(defaultGrade);
      return {
        collectionId: dbId,
        hadithNumber: String(h.hadithnumber),
        arabicText: araMap.get(h.hadithnumber) ?? "",
        translation: (h.text ?? "").slice(0, 8000),
        grade: usesDefault ? (defaultGrade as string) : sourceGrade,
        gradeReason: usesDefault
          ? (defaultGradeReason ?? "")
          : (h.grades ?? []).map((g) => `${g.name}: ${g.grade}`).join(" | ").slice(0, 1000),
        narrator: extractNarrator(h.text ?? ""),
        topics: [] as string[],
        sharh: "",
      };
    });

    await db.insert(hadithsTable).values(values);
    inserted += batch.length;

    if (i % 500 === 0 || i + BATCH >= hadiths.length) {
      process.stdout.write(`\r  Inserted ${inserted}/${hadiths.length}...`);
    }
  }

  console.log(`\n✓ ${dbId}: ${inserted} hadiths seeded`);

  const grades: Record<string, number> = {};
  for (const h of hadiths) {
    const sourceGrade = normalizeGrade(h.grades);
    const g = sourceGrade === "Unknown" && defaultGrade ? defaultGrade : sourceGrade;
    grades[g] = (grades[g] ?? 0) + 1;
  }
  const topGrades = Object.entries(grades)
    .sort(([, a], [, b]) => b - a)
    .slice(0, 5)
    .map(([g, n]) => `${g}:${n}`)
    .join(", ");
  console.log(`  Grades: ${topGrades}`);

  return inserted;
}

async function main() {
  console.log("🕌 Seeding hadith collections from fawazahmed0 CDN...\n");

  const only = process.argv.slice(2).filter((a) => !a.startsWith("-"));
  const selected = only.length
    ? COLLECTIONS.filter((c) => only.includes(c.cdnId) || only.includes(c.dbId))
    : COLLECTIONS;
  if (selected.length === 0) {
    console.error(`No matching collections. Choose from: ${COLLECTIONS.map((c) => c.dbId).join(", ")}`);
    process.exit(1);
  }

  console.log("Collections to seed:", selected.map((c) => c.dbId).join(", "));
  console.log("This may take a few minutes...\n");

  let total = 0;
  for (const spec of selected) {
    total += await seedCollection(spec);
  }

  console.log(`\n✨ Done! Seeded ${total.toLocaleString()} hadiths across ${selected.length} collections.`);
  console.log("Grade stats will now show Sahih, Hasan, and Da'if counts correctly.\n");
  process.exit(0);
}

main().catch((err) => {
  console.error("\n❌ Seed failed:", err);
  process.exit(1);
});
