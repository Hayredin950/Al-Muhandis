/**
 * Re-seeds the curated tafsir entries by Quran reference.
 *
 * The full Quran import replaces ayah rows (and therefore their numeric ids),
 * which orphans any tafsir row that stored only `ayah_id`. This script keys the
 * curated entries by surah:ayah and resolves the current ids, so it can be run
 * after `seed` or after `seed-quran-api` without losing the tafsir.
 *
 * Run: pnpm --filter @workspace/scripts seed-tafsir
 */
import { db, ayahsTable, surahsTable, tafseerTable } from "@workspace/db";
import { CURATED_TAFSIR } from "./data/tafsir";

async function main() {
  console.log("🌙 Re-seeding curated tafsir by Quran reference...");

  const surahs = await db.select().from(surahsTable);
  const ayahs = await db.select().from(ayahsTable);
  const surahIdByNumber = new Map(surahs.map((s) => [s.number, s.id]));
  const ayahIdByRef = new Map(
    ayahs.map((a) => [`${a.surahId}:${a.ayahNumber}`, a.id]),
  );

  await db.delete(tafseerTable);

  let inserted = 0;
  const missing: string[] = [];
  for (const entry of CURATED_TAFSIR) {
    const surahId = surahIdByNumber.get(entry.surah);
    const ayahId = surahId ? ayahIdByRef.get(`${surahId}:${entry.ayah}`) : undefined;
    if (!ayahId) {
      missing.push(`${entry.surah}:${entry.ayah}`);
      continue;
    }
    await db.insert(tafseerTable).values({
      ayahId,
      source: entry.source,
      scholarName: entry.scholar,
      arabicText: "",
      englishText: entry.text,
    });
    inserted += 1;
  }

  console.log(`✓ ${inserted}/${CURATED_TAFSIR.length} curated tafsir entries linked`);
  if (missing.length > 0) {
    console.warn(`  ⚠️  Missing ayahs: ${missing.join(", ")}`);
  }
  process.exit(0);
}

main().catch((error) => {
  console.error("\n❌ Tafsir seed failed:", error);
  process.exit(1);
});
