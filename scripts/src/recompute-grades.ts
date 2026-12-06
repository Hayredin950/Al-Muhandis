/**
 * Recompute stored hadith grades from the preserved per-grader list.
 *
 * The original importer picked the first "preferred" scholar, so a row with
 *   Ahmad Muhammad Shakir: Sahih | Al-Albani: Sahih | Zubair Ali Zai: Daif
 * was stored as Sahih even though one recognised grader called it Da'if and
 * the commentary says the narration is "not correct". This script re-derives
 * the conservative canonical grade from `grade_reason` (which already stores
 * every named grader) and updates `grade`.
 *
 * Safe to re-run: it only writes rows whose grade actually changes.
 *
 * Usage:
 *   DATABASE_URL=... pnpm --filter @workspace/scripts recompute-grades
 *   DATABASE_URL=... pnpm --filter @workspace/scripts recompute-grades --dry
 */
import { assessStoredGrade, pool } from "@workspace/db";

interface Row {
  id: number;
  collection_id: string;
  grade: string;
  grade_reason: string | null;
}

const BATCH = 400;

async function main() {
  const dry = process.argv.includes("--dry");
  console.log(`🔄 Recomputing conservative hadith grades${dry ? " (dry run)" : ""}...`);

  const { rows } = await pool.query<Row>(
    `select id, collection_id, grade, coalesce(grade_reason, '') as grade_reason from hadiths order by id`,
  );
  console.log(`  ${rows.length.toLocaleString()} rows loaded`);

  const changes: Array<{ id: number; from: string; to: string; collection: string }> = [];
  const byCollection: Record<string, number> = {};
  const newDistribution: Record<string, number> = {};

  for (const row of rows) {
    const assessment = assessStoredGrade(row.grade, row.grade_reason);
    newDistribution[assessment.grade] = (newDistribution[assessment.grade] ?? 0) + 1;
    if (assessment.grade !== row.grade) {
      changes.push({
        id: row.id,
        from: row.grade,
        to: assessment.grade,
        collection: row.collection_id,
      });
      byCollection[row.collection_id] = (byCollection[row.collection_id] ?? 0) + 1;
    }
  }

  console.log(`  ${changes.length.toLocaleString()} grades would change`);
  for (const [collection, count] of Object.entries(byCollection).sort((a, b) => b[1] - a[1])) {
    console.log(`    ${collection}: ${count}`);
  }
  console.log("  Resulting distribution:", newDistribution);

  if (dry || changes.length === 0) {
    await pool.end();
    return;
  }

  let written = 0;
  for (let i = 0; i < changes.length; i += BATCH) {
    const batch = changes.slice(i, i + BATCH);
    const values = batch.map((_, index) => `($${index * 2 + 1}::int, $${index * 2 + 2}::text)`).join(",");
    const params = batch.flatMap((change) => [change.id, change.to]);
    await pool.query(
      `update hadiths as h set grade = v.grade from (values ${values}) as v(id, grade) where h.id = v.id`,
      params,
    );
    written += batch.length;
    if (i % (BATCH * 5) === 0 || i + BATCH >= changes.length) {
      process.stdout.write(`\r  Updated ${written}/${changes.length}...`);
    }
  }

  console.log(`\n✓ Recomputed ${written.toLocaleString()} grades.`);
  await pool.end();
}

main().catch(async (error) => {
  console.error("\n❌ Recompute failed:", error);
  try {
    await pool.end();
  } catch {
    // ignore
  }
  process.exit(1);
});
