/**
 * Builds the offline demo snapshot used when no DATABASE_URL is configured.
 *
 * Everything here comes from official publishers:
 *   - Quran text + translation: QuranEnc (english_saheeh, Noor International Center)
 *   - Hadith text + grades:     HadeethEnc (hadeethenc.com)
 *
 * The snapshot is deliberately bounded and labelled as a demo subset. It is
 * committed so a fresh clone or a key-less deployment can serve sourced
 * content without a database or network access at request time.
 *
 * Run: pnpm --filter @workspace/scripts run build-demo-snapshot
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { SURAHS } from "./data/surahs";

const QURANENC_BASE = "https://quranenc.com/api/v1";
const HADEETHENC_BASE = "https://hadeethenc.com/api/v1";
const TRANSLATION_KEY = "english_saheeh";
const TRANSLATION_TITLE = "English Translation - Noor International Center";
const TRANSLATION_VERSION = "1.1.2";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../artifacts/api-server/src/demo/data");

/** Bounded surah coverage. `null` means the whole surah. */
const QURAN_PLAN: Record<number, number | null> = {
  1: null,
  2: 20,
  18: 10,
  36: null,
  55: 13,
  67: null,
  112: null,
  113: null,
  114: null,
};

const HADEETHENC_CATEGORIES = [
  { id: "5", label: "Virtues and Manners" },
  { id: "3", label: "The Creed" },
];

const HADITHS_PER_CATEGORY = 6;

const JUZ_STARTS: Array<{ juz: number; surah: number; ayah: number }> = [
  { juz: 1, surah: 1, ayah: 1 }, { juz: 2, surah: 2, ayah: 142 },
  { juz: 3, surah: 2, ayah: 253 }, { juz: 4, surah: 3, ayah: 93 },
  { juz: 5, surah: 4, ayah: 24 }, { juz: 6, surah: 4, ayah: 148 },
  { juz: 7, surah: 5, ayah: 82 }, { juz: 8, surah: 6, ayah: 111 },
  { juz: 9, surah: 7, ayah: 88 }, { juz: 10, surah: 8, ayah: 41 },
  { juz: 11, surah: 9, ayah: 93 }, { juz: 12, surah: 11, ayah: 6 },
  { juz: 13, surah: 12, ayah: 53 }, { juz: 14, surah: 15, ayah: 1 },
  { juz: 15, surah: 17, ayah: 1 }, { juz: 16, surah: 18, ayah: 75 },
  { juz: 17, surah: 21, ayah: 1 }, { juz: 18, surah: 23, ayah: 1 },
  { juz: 19, surah: 25, ayah: 21 }, { juz: 20, surah: 27, ayah: 56 },
  { juz: 21, surah: 29, ayah: 46 }, { juz: 22, surah: 33, ayah: 31 },
  { juz: 23, surah: 36, ayah: 28 }, { juz: 24, surah: 39, ayah: 32 },
  { juz: 25, surah: 41, ayah: 47 }, { juz: 26, surah: 46, ayah: 1 },
  { juz: 27, surah: 51, ayah: 31 }, { juz: 28, surah: 58, ayah: 1 },
  { juz: 29, surah: 67, ayah: 1 }, { juz: 30, surah: 78, ayah: 1 },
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

async function getJson<T>(url: string, retries = 4): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status} for ${url}`);
      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
      if (attempt < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1_500 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

interface QuranEncAyah {
  id: string;
  sura: string;
  aya: string;
  arabic_text: string;
  translation: string;
}

interface DemoAyah {
  id: number;
  surahId: number;
  ayahNumber: number;
  arabicText: string;
  translation: string;
  transliteration: string;
  juzNumber: number;
  pageNumber: number;
  audioUrl: string | null;
}

interface DemoHadith {
  id: number;
  collectionId: string;
  hadithNumber: string;
  arabicText: string;
  translation: string;
  grade: string;
  gradeReason: string;
  narrator: string;
  topics: string[];
  sharh: string;
}

interface HadeethEncRaw {
  id: string;
  title: string;
  hadeeth: string;
  hadeeth_ar: string;
  attribution: string;
  grade: string;
  explanation: string;
  categories: string[];
}

async function buildQuran(): Promise<DemoAyah[]> {
  const ayahs: DemoAyah[] = [];
  let nextId = 1;

  for (const [rawSurah, maxAyah] of Object.entries(QURAN_PLAN)) {
    const surahNumber = Number(rawSurah);
    const data = await getJson<{ result: QuranEncAyah[] }>(
      `${QURANENC_BASE}/translation/sura/${TRANSLATION_KEY}/${surahNumber}`,
    );
    const rows = (data.result ?? []).filter(
      (ayah) => maxAyah === null || Number(ayah.aya) <= maxAyah,
    );

    for (const ayah of rows) {
      const ayahNumber = Number(ayah.aya);
      ayahs.push({
        id: nextId++,
        surahId: surahNumber,
        ayahNumber,
        arabicText: ayah.arabic_text,
        translation: ayah.translation,
        transliteration: "",
        juzNumber: juzFor(surahNumber, ayahNumber),
        pageNumber: 0,
        audioUrl: null,
      });
    }
    console.log(`  Quran ${surahNumber}: ${rows.length} ayah(s)`);
  }

  return ayahs;
}

async function buildHadiths(): Promise<DemoHadith[]> {
  const hadiths: DemoHadith[] = [];
  const seen = new Set<string>();
  let nextId = 1;

  for (const category of HADEETHENC_CATEGORIES) {
    const list = await getJson<{
      data: Array<{ id: string; title: string }>;
    }>(
      `${HADEETHENC_BASE}/hadeeths/list/?language=en&category_id=${category.id}&page=1&per_page=${HADITHS_PER_CATEGORY}`,
    );

    for (const item of list.data ?? []) {
      if (seen.has(item.id)) continue;
      const raw = await getJson<HadeethEncRaw>(
        `${HADEETHENC_BASE}/hadeeths/one/?language=en&id=${item.id}`,
      );
      if (!raw?.id || seen.has(raw.id)) continue;
      seen.add(raw.id);
      hadiths.push({
        id: nextId++,
        collectionId: "hadeethenc",
        hadithNumber: raw.id,
        arabicText: raw.hadeeth_ar,
        translation: raw.hadeeth,
        grade: raw.grade || "Unknown",
        gradeReason: [raw.attribution, raw.grade].filter(Boolean).join(" · "),
        narrator: raw.attribution,
        topics: Array.isArray(raw.categories) && raw.categories.length > 0
          ? raw.categories
          : [category.label],
        sharh: raw.explanation,
      });
      console.log(`  Hadith ${raw.id}: ${raw.title.slice(0, 60)}`);
    }
  }

  return hadiths;
}

async function writeModule(fileName: string, contents: string): Promise<void> {
  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, fileName), contents, "utf8");
  console.log(`  wrote ${path.join(outDir, fileName)}`);
}

async function main(): Promise<void> {
  console.log("Building offline demo snapshot from official sources...\n");

  const [ayahs, hadiths] = await Promise.all([buildQuran(), buildHadiths()]);

  const coveredSurahs = [...new Set(ayahs.map((a) => a.surahId))].sort((a, b) => a - b);
  const generatedAt = new Date().toISOString();

  const quranModule = `// Generated by scripts/src/build-demo-snapshot.ts. Do not edit by hand.
// Source: QuranEnc ${TRANSLATION_KEY} — ${TRANSLATION_TITLE} v${TRANSLATION_VERSION}.
import type { DemoAyah } from "../types";

export const DEMO_AYAHS: DemoAyah[] = ${JSON.stringify(ayahs, null, 2)};
`;

  const hadithModule = `// Generated by scripts/src/build-demo-snapshot.ts. Do not edit by hand.
// Source: HadeethEnc (hadeethenc.com). Text, grade, and explanation are the
// publisher's English edition.
import type { DemoHadith } from "../types";

export const DEMO_HADITHS: DemoHadith[] = ${JSON.stringify(hadiths, null, 2)};
`;

  const surahsModule = `// Generated by scripts/src/build-demo-snapshot.ts. Do not edit by hand.
// Canonical 114-surah metadata shared with the database seed.
import type { DemoSurah } from "../types";

export const DEMO_SURAHS: DemoSurah[] = ${JSON.stringify(
    SURAHS.map((surah) => ({ id: surah.number, ...surah })),
    null,
    2,
  )};
`;

  const metaModule = `// Generated by scripts/src/build-demo-snapshot.ts. Do not edit by hand.
import type { DemoMeta } from "../types";

export const DEMO_META: DemoMeta = ${JSON.stringify(
    {
      mode: "demo",
      label: "Demo subset",
      generatedAt,
      coverage: {
        surahs: SURAHS.length,
        surahsWithText: coveredSurahs.length,
        ayahs: ayahs.length,
        hadiths: hadiths.length,
        coveredSurahs,
      },
      sources: [
        {
          id: "quranenc-english-saheeh",
          name: `${TRANSLATION_TITLE} (v${TRANSLATION_VERSION})`,
          publisher: "Noor International Center (via QuranEnc)",
          url: "https://quranenc.com/en/browse/english_saheeh",
          content: "Quran Arabic text and English translation",
          edition: TRANSLATION_VERSION,
        },
        {
          id: "hadeethenc",
          name: "HadeethEnc — Curated Authentic Hadith",
          publisher: "HadeethEnc (hadeethenc.com)",
          url: "https://hadeethenc.com/en/home",
          content: "Hadith Arabic text, English translation, grading, and explanation",
        },
      ],
      notes: [
        "This is a bounded demo subset, not the complete corpus.",
        "Every ayah and hadith in the subset is attributed to its official publisher.",
        "The full corpus, search, bookmarks, and AI answers require DATABASE_URL and provider keys.",
      ],
    },
    null,
    2,
  )};
`;

  await writeModule("surahs.ts", surahsModule);
  await writeModule("quran.ts", quranModule);
  await writeModule("hadith.ts", hadithModule);
  await writeModule("meta.ts", metaModule);

  console.log(
    `\nDone: ${ayahs.length} ayahs across ${coveredSurahs.length} surahs, ${hadiths.length} hadiths.`,
  );
}

main().catch((error) => {
  console.error("Demo snapshot build failed:", error);
  process.exit(1);
});
