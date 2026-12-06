/**
 * Imports the complete Quran from the official QuranEnc API.
 *
 * Arabic text and the English translation are taken from the same official
 * QuranEnc edition, so the text and translation remain aligned:
 *   English Translation - Noor International Center (v1.1.2)
 *
 * Source: https://quranenc.com/en/home/api
 *
 * Run: pnpm --filter @workspace/scripts run seed-quran-api
 */
import { eq } from "drizzle-orm";
import { db, surahsTable, ayahsTable, tafseerTable } from "@workspace/db";

const QURANENC_BASE = "https://quranenc.com/api/v1";
const TRANSLATION_KEY = "english_saheeh";
const TRANSLATION_TITLE = "English Translation - Noor International Center";
const TRANSLATION_VERSION = "1.1.2";
const REQUEST_CONCURRENCY = 6;

interface QuranEncAyah {
  id: string;
  sura: string;
  aya: string;
  arabic_text: string;
  translation: string;
  footnotes?: string;
}

interface QuranEncSurahResponse {
  result: QuranEncAyah[];
}

// Standard 30-juz boundaries (surah: ayah). QuranEnc does not expose juz/page
// metadata, so juz is derived from these widely used boundaries.
const JUZ_STARTS: Array<{ juz: number; surah: number; ayah: number }> = [
  { juz: 1, surah: 1, ayah: 1 },
  { juz: 2, surah: 2, ayah: 142 },
  { juz: 3, surah: 2, ayah: 253 },
  { juz: 4, surah: 3, ayah: 93 },
  { juz: 5, surah: 4, ayah: 24 },
  { juz: 6, surah: 4, ayah: 148 },
  { juz: 7, surah: 5, ayah: 82 },
  { juz: 8, surah: 6, ayah: 111 },
  { juz: 9, surah: 7, ayah: 88 },
  { juz: 10, surah: 8, ayah: 41 },
  { juz: 11, surah: 9, ayah: 93 },
  { juz: 12, surah: 11, ayah: 6 },
  { juz: 13, surah: 12, ayah: 53 },
  { juz: 14, surah: 15, ayah: 1 },
  { juz: 15, surah: 17, ayah: 1 },
  { juz: 16, surah: 18, ayah: 75 },
  { juz: 17, surah: 21, ayah: 1 },
  { juz: 18, surah: 23, ayah: 1 },
  { juz: 19, surah: 25, ayah: 21 },
  { juz: 20, surah: 27, ayah: 56 },
  { juz: 21, surah: 29, ayah: 46 },
  { juz: 22, surah: 33, ayah: 31 },
  { juz: 23, surah: 36, ayah: 28 },
  { juz: 24, surah: 39, ayah: 32 },
  { juz: 25, surah: 41, ayah: 47 },
  { juz: 26, surah: 46, ayah: 1 },
  { juz: 27, surah: 51, ayah: 31 },
  { juz: 28, surah: 58, ayah: 1 },
  { juz: 29, surah: 67, ayah: 1 },
  { juz: 30, surah: 78, ayah: 1 },
];

function juzFor(surah: number, ayah: number): number {
  let current = 1;
  for (const boundary of JUZ_STARTS) {
    if (surah > boundary.surah || (surah === boundary.surah && ayah >= boundary.ayah)) {
      current = boundary.juz;
    } else {
      break;
    }
  }
  return current;
}

async function fetchWithRetry(url: string, retries = 4): Promise<QuranEncSurahResponse> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as QuranEncSurahResponse;
    } catch (error) {
      lastError = error;
      if (attempt < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2_000 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;

  async function run(): Promise<void> {
    while (nextIndex < items.length) {
      const index = nextIndex++;
      results[index] = await worker(items[index]!, index);
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => run()));
  return results;
}

async function main() {
  console.log("🌙 Fetching the complete Quran from QuranEnc...");
  console.log(`   Edition: ${TRANSLATION_TITLE} (v${TRANSLATION_VERSION})\n`);

  const surahs = await db.select().from(surahsTable).orderBy(surahsTable.number);
  if (surahs.length < 114) {
    console.error("❌ Run the main seed first: pnpm --filter @workspace/scripts run seed");
    process.exit(1);
  }

  const surahMap = new Map<number, number>();
  for (const surah of surahs) surahMap.set(surah.number, surah.id);

  // Preserve tafsir across the ayah replacement by recording its Quran
  // reference (surah:ayah) before the old ayah ids disappear.
  const existingTafsir = await db
    .select({
      surahNumber: surahsTable.number,
      ayahNumber: ayahsTable.ayahNumber,
      source: tafseerTable.source,
      arabicText: tafseerTable.arabicText,
      englishText: tafseerTable.englishText,
      scholarName: tafseerTable.scholarName,
    })
    .from(tafseerTable)
    .innerJoin(ayahsTable, eq(tafseerTable.ayahId, ayahsTable.id))
    .innerJoin(surahsTable, eq(ayahsTable.surahId, surahsTable.id));

  console.log("🗑️  Clearing existing ayahs...");
  await db.delete(ayahsTable);

  let totalInserted = 0;
  let completedSurahs = 0;

  const payloads = await mapWithConcurrency(
    Array.from({ length: 114 }, (_, index) => index + 1),
    REQUEST_CONCURRENCY,
    async (surahNumber) => {
      const data = await fetchWithRetry(
        `${QURANENC_BASE}/translation/sura/${TRANSLATION_KEY}/${surahNumber}`,
      );

      completedSurahs++;
      process.stdout.write(`\r   Progress: Surah ${completedSurahs}/114 fetched`);

      return { surahNumber, ayahs: data.result ?? [] };
    },
  );

  console.log("\n");

  for (const { surahNumber, ayahs } of payloads) {
    const surahId = surahMap.get(surahNumber);
    if (!surahId) {
      console.warn(`  ⚠️  Surah ${surahNumber} not found in DB`);
      continue;
    }

    const values = ayahs.map((ayah) => ({
      surahId,
      ayahNumber: Number(ayah.aya),
      arabicText: ayah.arabic_text,
      transliteration: "",
      translation: ayah.translation,
      footnotes: ayah.footnotes ?? "",
      juzNumber: juzFor(surahNumber, Number(ayah.aya)),
      // QuranEnc does not expose Madani mushaf page numbers.
      pageNumber: 0,
    }));

    for (let index = 0; index < values.length; index += 50) {
      await db.insert(ayahsTable).values(values.slice(index, index + 50)).onConflictDoNothing();
    }

    totalInserted += values.length;
  }

  // Re-link the preserved tafsir to the new ayah rows.
  if (existingTafsir.length > 0) {
    const freshAyahs = await db
      .select({
        id: ayahsTable.id,
        surahId: ayahsTable.surahId,
        ayahNumber: ayahsTable.ayahNumber,
      })
      .from(ayahsTable);
    const byRef = new Map(
      freshAyahs.map((a) => [`${a.surahId}:${a.ayahNumber}`, a.id]),
    );
    await db.delete(tafseerTable);
    let relinked = 0;
    for (const t of existingTafsir) {
      const surahId = surahMap.get(t.surahNumber);
      const ayahId = surahId ? byRef.get(`${surahId}:${t.ayahNumber}`) : undefined;
      if (!ayahId) continue;
      await db.insert(tafseerTable).values({
        ayahId,
        source: t.source,
        arabicText: t.arabicText,
        englishText: t.englishText,
        scholarName: t.scholarName,
      });
      relinked += 1;
    }
    console.log(`   Re-linked ${relinked} tafsir entries to the new ayah ids.`);
  }

  console.log(`\n✅ Complete! ${totalInserted} ayahs imported into the database.`);
  console.log(`   Arabic + translation: QuranEnc · ${TRANSLATION_TITLE} (v${TRANSLATION_VERSION})`);
  console.log("   The Quran reader now has full text for all 114 surahs.");
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ QuranEnc seed failed:", error);
  process.exit(1);
});
