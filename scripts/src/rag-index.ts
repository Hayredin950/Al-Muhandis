/**
 * Builds the Al-Muhandis retrieval corpus.
 *
 * Sources are the official editions already stored by the seed scripts:
 *   - QuranEnc  (Arabic + English translation)
 *   - QuranEnc  (Arabic tafsir, English AI-assisted rendering)
 *   - HadeethEnc (curated hadith collection)
 *   - Fawaz mirror of the classical collections (canonical full numbering)
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run rag-index
 *   pnpm --filter @workspace/scripts run rag-index -- --source=quran,tafsir
 *   pnpm --filter @workspace/scripts run rag-index -- --with-hadeethenc --hadeethenc-max=400
 *   pnpm --filter @workspace/scripts run rag-index -- --no-embeddings --limit=50
 *
 * The pgvector schema must exist first. See lib/db/sql/rag_pgvector.sql.
 */
import { eq } from "drizzle-orm";
import {
  ayahsTable,
  db,
  hadithCollectionsTable,
  hadithsTable,
  surahsTable,
  tafseerTable,
} from "@workspace/db";
import {
  buildCrossSourceEdges,
  buildNarratorEntities,
  buildTopicEntities,
  embeddingsAvailable,
  getRagStats,
  ingestMany,
  type RagDocumentInput,
  type RagSourceType,
} from "@workspace/rag";

const HADEETHENC_BASE = "https://hadeethenc.com/api/v1";

interface Flags {
  sources: Set<string>;
  withHadeethEnc: boolean;
  hadithEncMax: number;
  limit: number;
  force: boolean;
  embed: boolean;
  edges: boolean;
  concurrency: number;
  batch: number;
}

function parseFlags(argv: string[]): Flags {
  const get = (name: string): string | undefined => {
    const prefix = `--${name}=`;
    const hit = argv.find((arg) => arg.startsWith(prefix));
    return hit?.slice(prefix.length);
  };
  const has = (name: string): boolean => argv.includes(`--${name}`);
  const sourceList = get("source") ?? "quran,tafsir,hadith,entities";

  return {
    sources: new Set(
      sourceList
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean),
    ),
    withHadeethEnc: has("with-hadeethenc"),
    hadithEncMax: Number(get("hadeethenc-max") ?? process.env.RAG_HADEETHENC_MAX ?? 250),
    limit: Number(get("limit") ?? process.env.RAG_INDEX_LIMIT ?? 0),
    force: has("force"),
    embed: !has("no-embeddings"),
    edges: !has("no-edges"),
    concurrency: Number(get("concurrency") ?? 3),
    batch: Number(get("batch") ?? 80),
  };
}

function quranRef(surah: number, ayah: number): string {
  return `Quran ${surah}:${ayah}`;
}

async function quranDocuments(limit: number): Promise<RagDocumentInput[]> {
  const rows = await db
    .select({
      ayahId: ayahsTable.id,
      arabicText: ayahsTable.arabicText,
      translation: ayahsTable.translation,
      ayahNumber: ayahsTable.ayahNumber,
      juzNumber: ayahsTable.juzNumber,
      surahNumber: surahsTable.number,
      surahName: surahsTable.nameTransliterated,
      surahEnglish: surahsTable.nameEnglish,
    })
    .from(ayahsTable)
    .innerJoin(surahsTable, eq(ayahsTable.surahId, surahsTable.id))
    .orderBy(surahsTable.number, ayahsTable.ayahNumber)
    .limit(limit > 0 ? limit : 100_000);

  return rows.map((row) => ({
    sourceType: "quran" as const,
    sourceId: `quran:${row.ayahId}`,
    title: `${quranRef(row.surahNumber, row.ayahNumber)} — ${row.surahName}`,
    text: row.translation,
    arabic: row.arabicText,
    language: "en",
    chunking: "ayah" as const,
    metadata: {
      ayahId: row.ayahId,
      surah: row.surahNumber,
      ayah: row.ayahNumber,
      juz: row.juzNumber,
      surahName: row.surahName,
      surahNameEnglish: row.surahEnglish,
      ref: quranRef(row.surahNumber, row.ayahNumber),
      sourceName: "QuranEnc — English Translation (Noor International Center)",
      sourceVersion: "1.1.2",
      publisher: "Noor International Center",
      url: "https://quranenc.com",
    },
  }));
}

async function tafsirDocuments(limit: number): Promise<RagDocumentInput[]> {
  const rows = await db
    .select({
      tafsirId: tafseerTable.id,
      ayahId: tafseerTable.ayahId,
      source: tafseerTable.source,
      arabicText: tafseerTable.arabicText,
      englishText: tafseerTable.englishText,
      scholarName: tafseerTable.scholarName,
      ayahNumber: ayahsTable.ayahNumber,
      surahNumber: surahsTable.number,
      surahName: surahsTable.nameTransliterated,
    })
    .from(tafseerTable)
    .innerJoin(ayahsTable, eq(tafseerTable.ayahId, ayahsTable.id))
    .innerJoin(surahsTable, eq(ayahsTable.surahId, surahsTable.id))
    .orderBy(surahsTable.number, ayahsTable.ayahNumber)
    .limit(limit > 0 ? limit : 100_000);

  return rows.map((row) => {
    const english = row.englishText?.trim() ?? "";
    const arabic = row.arabicText?.trim() ?? "";
    return {
      sourceType: "tafsir" as const,
      sourceId: `tafsir:${row.tafsirId}`,
      title: `Tafsir As-Sa'di ${row.surahNumber}:${row.ayahNumber} — ${row.surahName}`,
      text: english || arabic,
      arabic,
      language: english ? "en" : "ar",
      chunking: "section" as const,
      metadata: {
        ayahId: row.ayahId,
        surah: row.surahNumber,
        ayah: row.ayahNumber,
        scholar: row.scholarName,
        source: row.source,
        ref: `Tafsir As-Sa'di ${row.surahNumber}:${row.ayahNumber}`,
        sourceName: "QuranEnc — Arabic Tafsir As-Sa'di",
        sourceVersion: "1.1.2",
        publisher: "QuranEnc",
        note: english
          ? "English rendering is AI-assisted; the Arabic is the official edition."
          : "Official Arabic edition.",
        url: "https://quranenc.com",
      },
    };
  });
}

async function hadithDocuments(limit: number): Promise<RagDocumentInput[]> {
  const rows = await db
    .select({
      hadithId: hadithsTable.id,
      collectionId: hadithsTable.collectionId,
      hadithNumber: hadithsTable.hadithNumber,
      arabicText: hadithsTable.arabicText,
      translation: hadithsTable.translation,
      grade: hadithsTable.grade,
      gradeReason: hadithsTable.gradeReason,
      narrator: hadithsTable.narrator,
      topics: hadithsTable.topics,
      collectionName: hadithCollectionsTable.name,
    })
    .from(hadithsTable)
    .leftJoin(hadithCollectionsTable, eq(hadithsTable.collectionId, hadithCollectionsTable.id))
    .orderBy(hadithsTable.collectionId, hadithsTable.id)
    .limit(limit > 0 ? limit : 200_000);

  return rows.map((row) => ({
    sourceType: "hadith" as const,
    sourceId: `hadith:${row.hadithId}`,
    title: `${row.collectionName ?? row.collectionId} #${row.hadithNumber}`,
    text: row.translation,
    arabic: row.arabicText,
    language: "en",
    chunking: "hadith" as const,
    metadata: {
      collectionId: row.collectionId,
      collectionName: row.collectionName ?? row.collectionId,
      hadithNumber: row.hadithNumber,
      grade: row.grade,
      gradeReason: row.gradeReason,
      narrator: row.narrator,
      topics: row.topics ?? [],
      ref: `${row.collectionName ?? row.collectionId} #${row.hadithNumber}`,
      sourceName: "Fawaz Ahmed Hadith API (mirror of the classical collections)",
      publisher: "Fawaz Ahmed",
      url: "https://github.com/fawazahmed0/hadith-api",
    },
  }));
}

interface HadeethEncListItem {
  id: string;
  title: string;
}

interface HadeethEncCategory {
  id: string;
  title: string;
  hadeeths_count: string;
}

interface HadeethEncOne {
  id: string;
  title: string;
  hadeeth: string;
  hadeeth_ar?: string;
  attribution: string;
  grade: string;
  explanation: string;
  hints?: string[];
  categories?: string[];
}

async function fetchJson<T>(url: string, retries = 3): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json" },
        signal: AbortSignal.timeout(30_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return (await response.json()) as T;
    } catch (error) {
      lastError = error;
      if (attempt < retries - 1) {
        await new Promise((resolve) => setTimeout(resolve, 1200 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

async function newHadeethEncDocuments(max: number): Promise<RagDocumentInput[]> {
  const categories = await fetchJson<HadeethEncCategory[]>(
    `${HADEETHENC_BASE}/categories/list/?language=en`,
  );
  const categoryTitle = new Map(categories.map((category) => [category.id, category.title]));

  const ids: string[] = [];
  const idCategory = new Map<string, string>();

  for (const category of categories) {
    if (ids.length >= max) break;
    const perPage = 50;
    const lastPage = Math.max(1, Math.ceil(Number(category.hadeeths_count) / perPage));
    for (let page = 1; page <= lastPage && ids.length < max; page += 1) {
      const payload = await fetchJson<{ data?: HadeethEncListItem[] }>(
        `${HADEETHENC_BASE}/hadeeths/list/?language=en&category_id=${category.id}&page=${page}&per_page=${perPage}`,
      ).catch(() => ({ data: [] }));
      for (const item of payload.data ?? []) {
        if (ids.length >= max) break;
        if (!ids.includes(item.id)) {
          ids.push(item.id);
          idCategory.set(item.id, category.id);
        }
      }
    }
  }

  const documents: RagDocumentInput[] = [];
  for (let index = 0; index < ids.length; index += 1) {
    const id = ids[index]!;
    const one = await fetchJson<HadeethEncOne>(
      `${HADEETHENC_BASE}/hadeeths/one/?language=en&id=${id}`,
    ).catch(() => null);
    if (!one) continue;

    const categoryIds = one.categories ?? [];
    const topics = categoryIds
      .map((categoryId) => categoryTitle.get(categoryId))
      .filter((name): name is string => Boolean(name));

    documents.push({
      sourceType: "hadeethenc" as const,
      sourceId: `hadeethenc:${one.id}`,
      title: one.title,
      text: [one.hadeeth, one.explanation, ...(one.hints ?? [])]
        .filter(Boolean)
        .join("\n\n"),
      arabic: one.hadeeth_ar ?? "",
      language: "en",
      chunking: "hadith" as const,
      metadata: {
        id: one.id,
        grade: one.grade,
        attribution: one.attribution,
        topics,
        ref: `HadeethEnc #${one.id}`,
        sourceName: "HadeethEnc — curated hadith encyclopedia",
        publisher: "HadeethEnc",
        url: `https://hadeethenc.com/en/browse/hadeeth/${one.id}`,
      },
    });

    if ((index + 1) % 25 === 0) {
      process.stdout.write(`\r   HadeethEnc: ${index + 1}/${ids.length} fetched`);
    }
  }
  if (ids.length > 0) process.stdout.write("\n");
  return documents;
}

async function runSource(
  label: string,
  documents: RagDocumentInput[],
  flags: Flags,
): Promise<void> {
  if (documents.length === 0) {
    console.log(`   ${label}: nothing to index.`);
    return;
  }

  console.log(`\n📥 ${label}: ${documents.length} documents`);
  let done = 0;
  let skipped = 0;
  let embedded = 0;
  const failures: Array<{ sourceId: string; error: string }> = [];

  for (let start = 0; start < documents.length; start += flags.batch) {
    const batch = documents.slice(start, start + flags.batch);
    const result = await ingestMany(batch, {
      force: flags.force,
      embed: flags.embed,
      concurrency: flags.concurrency,
    });
    done += result.results.length;
    skipped += result.results.filter((item) => item.skipped).length;
    embedded += result.results.filter((item) => item.embedded).length;
    failures.push(...result.failures.map((failure) => ({ sourceId: failure.sourceId, error: failure.error })));
    process.stdout.write(
      `\r   ${done}/${documents.length} processed · ${skipped} unchanged · ${embedded} embedded · ${failures.length} failed`,
    );
  }

  process.stdout.write("\n");
  if (failures.length > 0) {
    console.warn(`   ⚠️  ${failures.length} failures. First 5:`);
    for (const failure of failures.slice(0, 5)) {
      console.warn(`      - ${failure.sourceId}: ${failure.error.slice(0, 200)}`);
    }
  }
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  console.log("🌙 Al-Muhandis RAG indexer");
  console.log(`   sources: ${[...flags.sources].join(", ")}${flags.withHadeethEnc ? ", hadeethenc" : ""}`);
  console.log(`   embeddings: ${flags.embed && embeddingsAvailable() ? "on" : "off (lexical only)"}`);
  console.log(`   force re-index: ${flags.force ? "yes" : "no"}\n`);

  if (flags.embed && !embeddingsAvailable()) {
    console.warn(
      "⚠️  No embedding credentials found. Set NVIDIA_API_KEY (preferred for Arabic), OPENAI_API_KEY, or AI_INTEGRATIONS_OPENAI_API_KEY (+ BASE_URL).",
    );
    console.warn("   Continuing with lexical full-text indexing only.\n");
  }

  const limit = flags.limit;

  if (flags.sources.has("quran")) {
    await runSource("Quran (QuranEnc)", await quranDocuments(limit), flags);
  }
  if (flags.sources.has("tafsir")) {
    await runSource("Tafsir (QuranEnc As-Sa'di)", await tafsirDocuments(limit), flags);
  }
  if (flags.sources.has("hadith")) {
    await runSource("Hadith (classical collections)", await hadithDocuments(limit), flags);
  }
  if (flags.sources.has("entities")) {
    const topics = await buildTopicEntities();
    const narrators = await buildNarratorEntities();
    await runSource("Topic entities", topics, flags);
    await runSource("Narrator entities", narrators, flags);
  }
  if (flags.withHadeethEnc) {
    await runSource("HadeethEnc", await newHadeethEncDocuments(flags.hadithEncMax), flags);
  }

  if (flags.edges) {
    console.log("\n🔗 Building cross-source graph edges...");
    const { created } = await buildCrossSourceEdges();
    for (const [name, count] of Object.entries(created)) {
      console.log(`   ${name}: ${count}`);
    }
  }

  const stats = await getRagStats();
  console.log("\n📊 Corpus stats");
  console.log(`   documents:  ${stats.documents}`);
  console.log(`   chunks:     ${stats.chunks}`);
  console.log(`   edges:      ${stats.edges}`);
  console.log(`   embeddings: ${stats.embeddings}`);
  for (const row of stats.bySource) {
    console.log(`   - ${row.sourceType}: ${row.count}`);
  }

  if (stats.documents === 0) {
    console.log("\nTip: run the seed scripts first, then re-run this indexer.");
  }
}

main()
  .then(() => process.exit(0))
  .catch((error) => {
    console.error("\n❌ RAG indexing failed:", error);
    process.exit(1);
  });
