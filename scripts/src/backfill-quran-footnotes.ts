/**
 * Backfill QuranEnc footnotes for the English Saheeh translation.
 *
 * The 2026-12-06 import stored only the translation text, so inline markers like
 * "[2]" had no note text. This fetches the same official edition and writes the
 * matching notes into `ayahs.footnotes` without touching the Arabic or the
 * translation.
 *
 * Run: pnpm --filter @workspace/scripts run backfill-quran-footnotes
 */
import { sql } from "drizzle-orm";
import { db, surahsTable } from "@workspace/db";

const QURANENC_BASE = "https://quranenc.com/api/v1";
const TRANSLATION_KEY = "english_saheeh";
const REQUEST_CONCURRENCY = 6;

interface QuranEncAyah {
  aya: string;
  translation: string;
  footnotes?: string;
}

async function fetchWithRetry(url: string, retries = 4): Promise<QuranEncAyah[]> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = (await response.json()) as { result?: QuranEncAyah[] };
      return data.result ?? [];
    } catch (error) {
      lastError = error;
      if (attempt < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 2_000 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function main() {
  const surahs = await db.select().from(surahsTable).orderBy(surahsTable.number);
  if (surahs.length < 114) {
    console.error("Run the main seed first: pnpm --filter @workspace/scripts run seed");
    process.exit(1);
  }
  const surahIdByNumber = new Map(surahs.map((surah) => [surah.number, surah.id]));

  let fetched = 0;
  let updated = 0;
  const queue = Array.from({ length: 114 }, (_, index) => index + 1);
  let cursor = 0;

  async function worker() {
    while (cursor < queue.length) {
      const surahNumber = queue[cursor++]!;
      const ayahs = await fetchWithRetry(
        `${QURANENC_BASE}/translation/sura/${TRANSLATION_KEY}/${surahNumber}`,
      );
      fetched++;
      process.stdout.write(`\r   Progress: ${fetched}/114 surahs fetched`);

      const surahId = surahIdByNumber.get(surahNumber);
      if (!surahId) continue;
      const withNotes = ayahs.filter((ayah) => (ayah.footnotes ?? "").trim().length > 0);
      if (withNotes.length === 0) continue;

      const rows = withNotes.map(
        (ayah) =>
          sql`(${surahId}::int, ${Number(ayah.aya)}::int, ${ayah.footnotes ?? ""}::text)`,
      );
      await db.execute(sql`
        UPDATE ayahs AS a
        SET footnotes = v.footnotes
        FROM (VALUES ${sql.join(rows, sql`, `)}) AS v(surah_id, ayah_number, footnotes)
        WHERE a.surah_id = v.surah_id AND a.ayah_number = v.ayah_number
      `);
      updated += withNotes.length;
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(REQUEST_CONCURRENCY, queue.length) }, () => worker()),
  );

  const result = await db.execute(
    sql`SELECT count(*)::int AS count FROM ayahs WHERE footnotes <> ''`,
  );
  const counted = Number(
    (result as unknown as { rows?: Array<{ count: number }> }).rows?.[0]?.count ?? 0,
  );

  console.log(
    `\n\n✅ Stored ${updated.toLocaleString()} notes; ${counted.toLocaleString()} ayahs now carry footnotes.`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
