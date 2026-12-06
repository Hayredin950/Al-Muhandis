/**
 * Export the curated narrator study entries as JSON for the hadith-kg import.
 * The importer matches each curated entry to a corpus rawi so one profile can
 * show the hand-written biography and the corpus teacher/student graph.
 */
import { writeFileSync } from "node:fs";
import { NARRATOR_DB } from "../../artifacts/api-server/src/data/narrators.js";

const rows = NARRATOR_DB.map((entry) => ({
  id: entry.id,
  name: entry.name,
  nameArabic: entry.nameArabic,
  kunya: entry.kunya ?? "",
  laqab: entry.laqab ?? "",
  nameNormalized: entry.nameNormalized,
}));

writeFileSync("/tmp/opencode/curated-narrators.json", JSON.stringify(rows, null, 2));
console.log(`wrote ${rows.length} curated entries`);
