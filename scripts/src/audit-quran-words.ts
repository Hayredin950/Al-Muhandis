/**
 * Audit word-by-word glosses against Quran.com.
 *
 * The reader serves `ayah_words` when rows exist for the requested ayah and
 * otherwise proxies Quran.com. This script checks both paths:
 *  - every stored row that is reachable through `ayahs` must match Quran.com;
 *  - a known sample must round-trip from Quran.com even when no stored rows
 *    are used.
 *
 * Run: pnpm --filter @workspace/scripts run audit-quran-words
 */
import { eq } from "drizzle-orm";
import { ayahsTable, ayahWordsTable, db, surahsTable } from "@workspace/db";

const QURAN_API = "https://api.quran.com/api/v4";
const SAMPLE_VERSES: Array<[number, number]> = [
  [1, 1],
  [112, 1],
];

type QuranComWord = {
  position?: number;
  char_type_name?: string;
  text_uthmani?: string;
  text?: string;
  translation?: { text?: string };
  transliteration?: { text?: string };
  root?: string;
  grammar?: string;
};

function normalise(value: string | null | undefined): string {
  return (value ?? "")
    .replace(/[ٱأإآ]/g, "ا")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchQuranComWords(surah: number, ayah: number): Promise<QuranComWord[]> {
  const verseKey = `${surah}:${ayah}`;
  const url = `${QURAN_API}/verses/by_key/${verseKey}?words=true&word_fields=text_uthmani,transliteration,translation,root,grammar`;
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error(`${verseKey}: Quran.com HTTP ${response.status}`);
  const data = (await response.json()) as {
    verse?: { words?: QuranComWord[] };
    verses?: Array<{ words?: QuranComWord[] }>;
  };
  return (data.verse?.words ?? data.verses?.[0]?.words ?? []).filter(
    (word) => (word.char_type_name ?? "word") === "word",
  );
}

async function main() {
  const rows = await db
    .select({
      ayahId: ayahWordsTable.ayahId,
      position: ayahWordsTable.position,
      arabicText: ayahWordsTable.arabicText,
      transliteration: ayahWordsTable.transliteration,
      translation: ayahWordsTable.translation,
      rootWord: ayahWordsTable.rootWord,
      grammar: ayahWordsTable.grammar,
      surahNumber: surahsTable.number,
      ayahNumber: ayahsTable.ayahNumber,
    })
    .from(ayahWordsTable)
    .innerJoin(ayahsTable, eq(ayahWordsTable.ayahId, ayahsTable.id))
    .innerJoin(surahsTable, eq(ayahsTable.surahId, surahsTable.id))
    .orderBy(surahsTable.number, ayahsTable.ayahNumber, ayahWordsTable.position);

  const [{ count: totalStored }] = await db
    .select({ count: ayahWordsTable.id })
    .from(ayahWordsTable)
    .then((result) => [{ count: result.length }]);

  if (rows.length === 0) {
    console.log(
      `Stored ayah_words: ${totalStored}; none are reachable through ayahs, so the reader uses Quran.com directly.`,
    );
  } else {
    const byAyah = new Map<string, typeof rows>();
    for (const row of rows) {
      const key = `${row.surahNumber}:${row.ayahNumber}`;
      const list = byAyah.get(key) ?? [];
      list.push(row);
      byAyah.set(key, list);
    }

    let mismatches = 0;
    for (const [key, stored] of byAyah) {
      const [surahNumber, ayahNumber] = key.split(":").map(Number);
      const remote = await fetchQuranComWords(surahNumber!, ayahNumber!);
      console.log(`\n${key} — ${stored.length} stored, ${remote.length} from Quran.com`);

      for (const word of stored) {
        const source = remote.find((candidate) => candidate.position === word.position);
        if (!source) {
          mismatches += 1;
          console.log(`  position ${word.position}: missing on Quran.com`);
          continue;
        }
        const pairs: Array<[string, string, string]> = [
          ["Arabic", word.arabicText, source.text_uthmani ?? source.text ?? ""],
          ["Transliteration", word.transliteration, source.transliteration?.text ?? ""],
          ["Translation", word.translation, source.translation?.text ?? ""],
          ["Root", word.rootWord, source.root ?? ""],
          ["Grammar", word.grammar, source.grammar ?? ""],
        ];
        for (const [label, left, right] of pairs) {
          if (normalise(left) !== normalise(right)) {
            mismatches += 1;
            console.log(
              `  position ${word.position} ${label}: stored "${left}" · Quran.com "${right}"`,
            );
          }
        }
      }
    }

    if (mismatches > 0) {
      console.error(`\nFAIL: ${mismatches} word-gloss difference(s).`);
      process.exit(1);
    }
  }

  // Prove the fallback path the reader actually uses still resolves.
  for (const [surah, ayah] of SAMPLE_VERSES) {
    const words = await fetchQuranComWords(surah, ayah);
    if (words.length === 0) {
      console.error(`FAIL: Quran.com returned no words for ${surah}:${ayah}`);
      process.exit(1);
    }
    console.log(
      `OK fallback ${surah}:${ayah} — ${words.length} words, first: ${words[0]?.text_uthmani} (${words[0]?.translation?.text})`,
    );
  }

  console.log(
    rows.length > 0
      ? "\nOK: every reachable stored word gloss matches Quran.com; the fallback also resolves."
      : "\nOK: the reader's Quran.com fallback resolves; no reachable stored rows can drift.",
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
