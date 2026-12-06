/**
 * Offline golden-query evaluation.
 *
 * Runs the same expectations as `scripts/eval-golden.mjs` but calls the search
 * engine directly against DATABASE_URL, so ranking can be tuned before a
 * deploy. The HTTP runner is still the release gate.
 *
 * Usage:
 *   DATABASE_URL=... pnpm --filter @workspace/scripts eval:golden:local
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runSearch } from "../../artifacts/api-server/src/routes/search.ts";

interface GoldenRow {
  id: string;
  query: string;
  lang?: string;
  type?: "all" | "quran" | "hadith";
  hadith?: string[];
  hadithAll?: string[];
  ayah?: string[];
  ayahAll?: string[];
  best?: string;
  topK?: number;
}

interface GoldenSet {
  reviewStatus?: string;
  queries: GoldenRow[];
}

const here = path.dirname(fileURLToPath(import.meta.url));

async function main() {
  const datasetPath = path.join(here, "..", "eval", "golden-queries.json");
  const dataset = JSON.parse(await readFile(datasetPath, "utf8")) as GoldenSet;
  const rows = dataset.queries ?? [];
  console.log(`Golden set: ${rows.length} queries (${dataset.reviewStatus ?? "no review note"})`);

  const results: Array<{ row: GoldenRow; hit: boolean; missing: string[]; actualBest: string | null; top: string[] }> = [];

  for (const row of rows) {
    const type = row.type ?? "all";
    const k = Math.max(1, Math.min(10, row.topK ?? 10));
    const result = await runSearch(row.query, type);
    const hadiths = result.hadiths.map((h) => `${h.collectionId}:${h.hadithNumber}`).slice(0, k);
    const ayahs = result.ayahs.map((a) => `${a.surahId}:${a.ayahNumber}`).slice(0, k);
    const missing = [
      ...(row.hadithAll ?? []).filter((ref) => !hadiths.includes(ref)),
      ...(row.ayahAll ?? []).filter((ref) => !ayahs.includes(ref)),
    ];
    const anyHadithOk = !row.hadith?.length || row.hadith.some((ref) => hadiths.includes(ref));
    const anyAyahOk = !row.ayah?.length || row.ayah.some((ref) => ayahs.includes(ref));
    if (!anyHadithOk) missing.push(`any(${row.hadith!.join("|")})`);
    if (!anyAyahOk) missing.push(`any(${row.ayah!.join("|")})`);
    const actualBest = hadiths[0] ?? ayahs[0] ?? null;
    const bestOk = row.best ? actualBest === row.best : true;
    const hit = missing.length === 0 && bestOk;
    results.push({ row, hit, missing, actualBest, top: hadiths.slice(0, 3) });
    const detail = hit
      ? `best=${actualBest ?? "—"}`
      : `missing=${missing.join(",") || "—"} got=${hadiths.slice(0, 3).join(",") || "—"}` +
        (bestOk ? "" : ` expectedBest=${row.best} actualBest=${actualBest}`);
    console.log(`${hit ? "PASS" : "FAIL"} ${row.id} [${row.lang ?? "?"}] ${row.query} · ${detail}`);
  }

  const passed = results.filter((r) => r.hit).length;
  console.log(`\nRecall (all expected refs found): ${((passed / results.length) * 100).toFixed(1)}% (${passed}/${results.length})`);
  await import("@workspace/db").then(({ pool }) => pool.end()).catch(() => {});
  process.exit(passed === results.length ? 0 : 1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
