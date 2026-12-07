/**
 * Official Islamic content integrations.
 *
 * All Quran and Hadith content in Al-Muhandis is fetched from the official
 * publishers and APIs listed below. Attribution and edition metadata are kept
 * next to the data so the UI can always show the source, publisher, and
 * translation version.
 *
 * Sources:
 *  - QuranEnc  — https://quranenc.com/en/home/api
 *  - HadeethEnc — https://hadeethenc.com/en/api
 *  - IslamHouse — https://islamhouse.com (API v3)
 */

const QURANENC_BASE = "https://quranenc.com/api/v1";
const HADEETHENC_BASE = "https://hadeethenc.com/api/v1";
const ISLAMHOUSE_BASE =
  "https://api3.islamhouse.com/v3/paV29H2gm56kvLPy";

const DEFAULT_TIMEOUT_MS = 15_000;
const CACHE_TTL_MS = 6 * 60 * 60 * 1000;

export interface SourceAttribution {
  id: string;
  name: string;
  publisher: string;
  url: string;
  version?: string;
  language?: string;
  description?: string;
  note?: string;
}

export interface QuranTranslationMeta extends SourceAttribution {
  key: string;
  direction: "ltr" | "rtl";
  description: string;
  editionTitle: string;
}

export interface QuranTafsirMeta extends SourceAttribution {
  key: string;
  direction: "ltr" | "rtl";
  editionTitle: string;
}

export interface QuranAyahContent {
  id: string;
  sura: number;
  aya: number;
  arabicText: string;
  translation: string;
  footnotes: string;
}

export interface TafsirPassage {
  id: number;
  sura: number;
  fromAya: number;
  toAya: number;
  type: string;
  text: string;
}

export interface HadeethEncCategory {
  id: string;
  title: string;
  hadeethsCount: number;
  parentId: string | null;
}

export interface HadeethEncRawHadith {
  id: string;
  title: string;
  hadeeth: string;
  hadeeth_ar: string;
  attribution: string;
  attribution_ar: string;
  grade: string;
  grade_ar: string;
  explanation: string;
  explanation_ar: string;
  hints: string[];
  hints_ar: string[];
  categories: string[];
}

export interface IslamHouseItem {
  id: number;
  title: string;
  type: string;
  description: string | null;
  image: string | null;
  apiUrl: string | null;
  preparedBy: Array<{ title: string | null; kind: string }>;
  attachments: Array<{ description: string | null; extensionType: string; url: string; size: string }>;
}

/* -------------------------------------------------------------------------- */
/*                              QuranEnc metadata                             */
/* -------------------------------------------------------------------------- */

export const QURAN_TRANSLATIONS: Record<string, QuranTranslationMeta> = {
  english_saheeh: {
    id: "quranenc-english-saheeh",
    key: "english_saheeh",
    name: "English Translation — Noor International Center",
    editionTitle: "English Translation - Noor International Center",
    publisher: "Noor International Center (via QuranEnc)",
    url: "https://quranenc.com/en/browse/english_saheeh",
    version: "1.1.2",
    language: "English",
    direction: "ltr",
    description:
      "Official English translation issued by Noor International Center and distributed through the QuranEnc platform.",
  },
  amharic_sadiq: {
    id: "quranenc-amharic-sadiq",
    key: "amharic_sadiq",
    name: "Amharic Translation — Muhammad Sadiq",
    editionTitle: "Amharic Translation - Muhammad Sadiq",
    publisher: "Muhammad Sadiq (via QuranEnc)",
    url: "https://quranenc.com/en/browse/amharic_sadiq",
    version: "1.1.2",
    language: "Amharic",
    direction: "ltr",
    description:
      "Amharic translation by Muhammad Sadiq, distributed through the QuranEnc platform.",
  },
};

export const DEFAULT_QURAN_TRANSLATION = "english_saheeh";

export const QURAN_TAFSIRS: Record<string, QuranTafsirMeta> = {
  arabic_saadi: {
    id: "quranenc-arabic-saadi",
    key: "arabic_saadi",
    name: "As-Sa'di Tafsir — Arabic",
    editionTitle: "تفسير السعدي",
    publisher: "QuranEnc",
    url: "https://quranenc.com/en/browse/arabic_saadi",
    version: "1.0.0",
    language: "Arabic",
    direction: "rtl",
    description:
      "Arabic tafsir of Imam Abd al-Rahman ibn Nasir al-Sa'di, published as an official QuranEnc tafsir edition.",
  },
};

/* -------------------------------------------------------------------------- */
/*                                HTTP helpers                                */
/* -------------------------------------------------------------------------- */

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const responseCache = new Map<string, CacheEntry<unknown>>();

async function fetchJson<T>(url: string, timeoutMs = DEFAULT_TIMEOUT_MS): Promise<T> {
  const cached = responseCache.get(url) as CacheEntry<T> | undefined;
  if (cached && cached.expiresAt > Date.now()) return cached.data;

  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`Official source returned HTTP ${response.status} for ${url}`);
  }

  const data = (await response.json()) as T;
  responseCache.set(url, { data, expiresAt: Date.now() + CACHE_TTL_MS });
  return data;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

/* -------------------------------------------------------------------------- */
/*                                   QuranEnc                                 */
/* -------------------------------------------------------------------------- */

interface QuranEncSurahResponse {
  result: Array<{
    id: string;
    sura: string;
    aya: string;
    arabic_text: string;
    translation: string;
    footnotes?: string;
  }>;
}

interface QuranEncAyahResponse {
  result: {
    id: string;
    sura: string;
    aya: string;
    arabic_text: string;
    translation: string;
    footnotes?: string;
  };
}

interface QuranEncTafsirAyahResponse {
  result: Array<{
    id: number;
    sura: number;
    from_aya: number;
    to_aya: number;
    type: string;
    text: string;
  }>;
}

export async function fetchQuranSurah(
  translationKey: string,
  surahNumber: number,
): Promise<QuranAyahContent[]> {
  const data = await fetchJson<QuranEncSurahResponse>(
    `${QURANENC_BASE}/translation/sura/${encodeURIComponent(translationKey)}/${surahNumber}`,
  );

  return (data.result ?? []).map((ayah) => ({
    id: ayah.id,
    sura: Number(ayah.sura),
    aya: Number(ayah.aya),
    arabicText: asText(ayah.arabic_text),
    translation: asText(ayah.translation),
    footnotes: asText(ayah.footnotes),
  }));
}

export async function fetchQuranAyah(
  translationKey: string,
  surahNumber: number,
  ayahNumber: number,
): Promise<QuranAyahContent | null> {
  const data = await fetchJson<QuranEncAyahResponse>(
    `${QURANENC_BASE}/translation/aya/${encodeURIComponent(translationKey)}/${surahNumber}/${ayahNumber}`,
  );

  if (!data.result) return null;
  return {
    id: data.result.id,
    sura: Number(data.result.sura),
    aya: Number(data.result.aya),
    arabicText: asText(data.result.arabic_text),
    translation: asText(data.result.translation),
    footnotes: asText(data.result.footnotes),
  };
}

export async function fetchQuranTafsirAyah(
  tafsirKey: string,
  surahNumber: number,
  ayahNumber: number,
): Promise<TafsirPassage[]> {
  const data = await fetchJson<QuranEncTafsirAyahResponse>(
    `${QURANENC_BASE}/tafsir/aya/${encodeURIComponent(tafsirKey)}/${surahNumber}/${ayahNumber}`,
  );

  return (data.result ?? []).map((passage) => ({
    id: passage.id,
    sura: passage.sura,
    fromAya: passage.from_aya,
    toAya: passage.to_aya,
    type: passage.type,
    text: asText(passage.text),
  }));
}

/* -------------------------------------------------------------------------- */
/*                                  HadeethEnc                                */
/* -------------------------------------------------------------------------- */

type HadeethEncCategoriesResponse = Array<{
  id: string;
  title: string;
  hadeeths_count: string;
  parent_id: string | null;
}>;

interface HadeethEncListResponse {
  data: Array<{ id: string; title: string; translations: string[] }>;
  meta: {
    current_page: string;
    last_page: number;
    total_items: number;
    per_page: string;
  };
}

export async function fetchHadeethEncCategories(
  language = "en",
): Promise<HadeethEncCategory[]> {
  const data = await fetchJson<HadeethEncCategoriesResponse>(
    `${HADEETHENC_BASE}/categories/list/?language=${encodeURIComponent(language)}`,
  );

  return (Array.isArray(data) ? data : []).map((category) => ({
    id: category.id,
    title: category.title,
    hadeethsCount: Number(category.hadeeths_count) || 0,
    parentId: category.parent_id ?? null,
  }));
}

export async function fetchHadeethEncCategoryPage(
  categoryId: string,
  page: number,
  perPage: number,
  language = "en",
): Promise<{
  ids: string[];
  total: number;
  page: number;
  lastPage: number;
  perPage: number;
}> {
  const data = await fetchJson<HadeethEncListResponse>(
    `${HADEETHENC_BASE}/hadeeths/list/?language=${encodeURIComponent(language)}&category_id=${encodeURIComponent(categoryId)}&page=${page}&per_page=${perPage}`,
  );

  return {
    ids: (data.data ?? []).map((item) => item.id),
    total: data.meta?.total_items ?? 0,
    page: Number(data.meta?.current_page ?? page),
    lastPage: data.meta?.last_page ?? page,
    perPage: Number(data.meta?.per_page ?? perPage),
  };
}

export async function fetchHadeethEncHadith(
  id: string,
  language = "en",
): Promise<HadeethEncRawHadith | null> {
  try {
    const data = await fetchJson<HadeethEncRawHadith>(
      `${HADEETHENC_BASE}/hadeeths/one/?language=${encodeURIComponent(language)}&id=${encodeURIComponent(id)}`,
    );

    if (!data || typeof data !== "object" || !data.id) return null;
    return {
      id: data.id,
      title: asText(data.title),
      hadeeth: asText(data.hadeeth),
      hadeeth_ar: asText(data.hadeeth_ar),
      attribution: asText(data.attribution),
      attribution_ar: asText(data.attribution_ar),
      grade: asText(data.grade),
      grade_ar: asText(data.grade_ar),
      explanation: asText(data.explanation),
      explanation_ar: asText(data.explanation_ar),
      hints: Array.isArray(data.hints) ? data.hints : [],
      hints_ar: Array.isArray(data.hints_ar) ? data.hints_ar : [],
      categories: Array.isArray(data.categories) ? data.categories : [],
    };
  } catch {
    return null;
  }
}

/* -------------------------------------------------------------------------- */
/*                                  IslamHouse                                */
/* -------------------------------------------------------------------------- */

interface IslamHouseListResponse {
  data: Array<{
    id: number;
    title: string;
    type: string;
    description: string | null;
    image: string | null;
    api_url: string | null;
    prepared_by: Array<{ title: string | null; kind: string }>;
    attachments: Array<{
      description: string | null;
      extension_type: string;
      url: string;
      size: string;
    }>;
  }>;
}

export async function fetchIslamHouseBooks(
  page = 1,
  limit = 6,
  language = "en",
): Promise<IslamHouseItem[]> {
  const data = await fetchJson<IslamHouseListResponse>(
    `${ISLAMHOUSE_BASE}/main/books/${language}/${language}/${page}/${limit}/json`,
  );

  return (data.data ?? []).map((item) => ({
    id: item.id,
    title: item.title,
    type: item.type,
    description: item.description,
    image: item.image,
    apiUrl: item.api_url,
    preparedBy: (item.prepared_by ?? []).map((author) => ({
      title: author.title,
      kind: author.kind,
    })),
    attachments: (item.attachments ?? []).map((attachment) => ({
      description: attachment.description,
      extensionType: attachment.extension_type,
      url: attachment.url,
      size: attachment.size,
    })),
  }));
}

/* -------------------------------------------------------------------------- */
/*                            Combined attribution                            */
/* -------------------------------------------------------------------------- */

export const OFFICIAL_SOURCES: SourceAttribution[] = [
  {
    id: "quranenc",
    name: "QuranEnc",
    publisher: "QuranEnc — official Quran translations and tafsir",
    url: "https://quranenc.com/en/home/api",
    note:
      "Translation and tafsir editions are attributed to their named publishers. Translation text is not modified.",
  },
  {
    id: "hadeethenc",
    name: "HadeethEnc",
    publisher: "HadeethEnc — curated authenticated hadith with explanations",
    url: "https://hadeethenc.com/en/api",
    note:
      "Curated hadith entries include the original Arabic, English translation, grade, attribution, and explanation.",
  },
  {
    id: "islamhouse",
    name: "IslamHouse",
    publisher: "Islamic Content Service Association in Languages (Riyadh)",
    url: "https://islamhouse.com",
    note:
      "Official books, articles, and fatwas used for further reading. IslamHouse does not endorse this application.",
  },
  {
    id: "quran-com",
    name: "Quran.com",
    publisher: "Quran.com (Quran Foundation)",
    url: "https://quran.com",
    note:
      "Page layout (604-page Madani arrangement), verse metadata and word-by-word fields come from the Quran.com v4 API. The printed 15-line edition and its QCF fonts are not bundled until their licence is confirmed.",
  },
  {
    id: "fawaz",
    name: "Fawaz Ahmed hadith dataset",
    publisher: "Fawaz Ahmed (open-source hadith mirror, CC0)",
    url: "https://github.com/fawazahmed0/hadith-api",
    note:
      "The 36,472 hadith rows and their named grades are read from the Fawaz Ahmed CDN mirror of the published collections. The edition behind each grade is named on the hadith page.",
  },
  {
    id: "qul",
    name: "Quranic Universal Library (QUL)",
    publisher: "Quranic Universal Library",
    url: "https://qul.tarteel.ai",
    note:
      "Reference for page lines, script and font data. QUL assets are used only where their licence allows; the mushaf is currently labelled a Quran.com page layout, not a printed QUL edition.",
  },
  {
    id: "aladhan",
    name: "Aladhan",
    publisher: "Aladhan API",
    url: "https://aladhan.com",
    note:
      "Prayer times and the Hijri/Gregorian calendar are calculated from the Aladhan API. Calendar entries are labelled neutrally and can be hidden in Settings.",
  },
];
