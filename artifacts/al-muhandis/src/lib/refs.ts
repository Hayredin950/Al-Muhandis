/**
 * One reference parser and one URL builder for the whole app.
 *
 * Every reader link — search results, Ask Scholar citation chips, tafsir,
 * related verses, hadith-to-Quran links, flashcards, notes and share buttons —
 * must go through `refToUrl()` (or the small `quranHref`, `hadithHref`,
 * `narratorHref`, `collectionHref` wrappers). A repo check in
 * `scripts/check-ref-links.mjs` rejects hand-built reader URLs.
 */

export type QuranRef = {
  kind: "quran";
  surah: number;
  ayah?: number;
  to?: number;
};

export type HadithRef = {
  kind: "hadith";
  collection: string;
  number: string;
};

export type NarratorRef = {
  kind: "narrator";
  id: string;
};

export type Ref = QuranRef | HadithRef | NarratorRef;

const COLLECTION_ALIASES: Record<string, string> = {
  bukhari: "bukhari",
  bukharee: "bukhari",
  muslim: "muslim",
  "abu-dawud": "abu-dawud",
  "abi-dawud": "abu-dawud",
  dawud: "abu-dawud",
  dawood: "abu-dawud",
  tirmidhi: "tirmidhi",
  tirmizi: "tirmidhi",
  nasai: "nasai",
  nisai: "nasai",
  "ibn-majah": "ibn-majah",
  "ibn-maja": "ibn-majah",
  majah: "ibn-majah",
  malik: "malik",
  muwatta: "malik",
  "nawawi-40": "nawawi-40",
  nawawi40: "nawawi-40",
  "40-hadith": "nawawi-40",
  "forty-hadith": "nawawi-40",
  arbain: "nawawi-40",
  qudsi: "qudsi",
  "hadith-qudsi": "qudsi",
  "sacred-hadith": "qudsi",
};

const COLLECTION_LABELS: Record<string, string> = {
  bukhari: "Sahih al-Bukhari",
  muslim: "Sahih Muslim",
  "abu-dawud": "Sunan Abi Dawud",
  tirmidhi: "Jami' al-Tirmidhi",
  nasai: "Sunan al-Nasa'i",
  "ibn-majah": "Sunan Ibn Majah",
  malik: "Muwatta Malik",
  "nawawi-40": "40 Hadith of al-Nawawi",
  qudsi: "Hadith Qudsi",
};

const ARABIC_INDIC = "٠١٢٣٤٥٦٧٨٩";
const EXTENDED_ARABIC_INDIC = "۰۱۲۳۴۵۶۷۸۹";

/** Normalise Arabic-Indic digits and punctuation so `٢:٢٥٥` parses. */
export function normalizeRefInput(value: string): string {
  let out = value.trim();
  out = out.replace(/[٠-٩]/g, (d) => String(ARABIC_INDIC.indexOf(d)));
  out = out.replace(/[۰-۹]/g, (d) => String(EXTENDED_ARABIC_INDIC.indexOf(d)));
  out = out.replace(/[’`]/g, "'");
  out = out.replace(/[–—]/g, "-");
  out = out.replace(/[،]/g, ",");
  out = out.replace(/\s+/g, " ");
  return out.trim();
}

/** Canonical collection id from a user-facing collection name. */
export function canonicalCollection(raw: string): string | null {
  let key = raw
    .toLowerCase()
    .replace(/[’'`]/g, "")
    .replace(/[^a-z0-9\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  key = key.replace(/^(sahih|sunan|jami|jami'|muwatta)\s+/, "");
  key = key.replace(/^al[-\s]+/, "");
  key = key.replace(/\s+/g, "-");
  return COLLECTION_ALIASES[key] ?? null;
}

export function collectionLabel(id: string): string {
  return COLLECTION_LABELS[id] ?? id;
}

function quranRef(surah: number, ayah?: number, to?: number): QuranRef | null {
  if (!Number.isFinite(surah) || surah < 1 || surah > 114) return null;
  if (ayah != null) {
    if (!Number.isFinite(ayah) || ayah < 1) return null;
    if (to != null && (to < ayah || !Number.isFinite(to))) return null;
  }
  return { kind: "quran", surah, ayah, to: to != null && ayah != null && to !== ayah ? to : undefined };
}

/**
 * Parse the reference forms the interface promises to understand:
 *   Quran 2:255 · 2:255 · 2:255-257 · Surah 2 · 2
 *   Bukhari 1 · bukhari:1 · Sahih al-Bukhari #1 · Abu Dawud 10
 */
export function parseRef(input: string): Ref | null {
  const text = normalizeRefInput(input);
  if (!text) return null;

  // Hadith with a named collection. Try this before the bare-number rules.
  const hadithMatch = text.match(/^(.*?)\s*[:#]?\s*(\d+[a-z]?)$/i);
  if (hadithMatch) {
    const collection = canonicalCollection(hadithMatch[1]);
    if (collection) {
      return { kind: "hadith", collection, number: hadithMatch[2] };
    }
  }

  // Explicit Quran / Surah prefix, with or without an ayah (and optional range).
  const prefixed = text.match(
    /^(?:al-?qur'?an|qur'?an|surah|surat|sura)\s+(\d{1,3})(?:\s*[:.\-]\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?)?$/i,
  );
  if (prefixed) {
    return quranRef(
      Number(prefixed[1]),
      prefixed[2] ? Number(prefixed[2]) : undefined,
      prefixed[3] ? Number(prefixed[3]) : undefined,
    );
  }

  // Bare surah:ayah or surah:ayah-ayah.
  const verse = text.match(/^(\d{1,3})\s*:\s*(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
  if (verse) {
    return quranRef(
      Number(verse[1]),
      Number(verse[2]),
      verse[3] ? Number(verse[3]) : undefined,
    );
  }

  // A bare number is treated as a surah number.
  const surahOnly = text.match(/^(\d{1,3})$/);
  if (surahOnly) {
    return quranRef(Number(surahOnly[1]));
  }

  return null;
}

/** Build the canonical URL for any parsed reference. */
export function refToUrl(ref: Ref): string {
  switch (ref.kind) {
    case "quran":
      return quranHref(ref.surah, ref.ayah, ref.to);
    case "hadith":
      return hadithHref(ref.collection, ref.number);
    case "narrator":
      return narratorHref(ref.id);
  }
}

/** Parse and resolve in one step, or return null. */
export function parseRefToUrl(input: string): string | null {
  const ref = parseRef(input);
  return ref ? refToUrl(ref) : null;
}

export function quranHref(surah: number, ayah?: number | null, to?: number | null): string {
  if (ayah == null) return `/quran/${surah}`;
  if (to != null && to !== ayah) return `/quran/${surah}/${ayah}-${to}`;
  return `/quran/${surah}/${ayah}`;
}

export function hadithHref(collection: string, number: string | number): string {
  return `/hadith/${collection}/${number}`;
}

export function narratorHref(id: string): string {
  return `/narrators/${id}`;
}

export function collectionHref(id: string): string {
  return `/hadith/${id}`;
}

export function searchHref(query: string, scope?: string): string {
  const params = new URLSearchParams();
  if (query.trim()) params.set("q", query.trim());
  if (scope && scope !== "all") params.set("scope", scope);
  const suffix = params.toString();
  return suffix ? `/search?${suffix}` : "/search";
}

/** Parse the `:range` segment used by `/quran/:surah/:from-:to`. */
export function parseAyahRange(value: string | undefined | null): { from: number; to: number } | null {
  if (!value) return null;
  const match = normalizeRefInput(value).match(/^(\d{1,3})(?:\s*-\s*(\d{1,3}))?$/);
  if (!match) return null;
  const from = Number(match[1]);
  const to = match[2] ? Number(match[2]) : from;
  if (from < 1) return null;
  return { from, to: Math.max(from, to) };
}

/** Human label for a parsed ref, used by the omnibar and share text. */
export function describeRef(ref: Ref): string {
  switch (ref.kind) {
    case "quran": {
      const base = `${surahNameFallback(ref.surah)} ${ref.surah}`;
      if (ref.ayah == null) return base;
      const suffix = ref.to && ref.to !== ref.ayah ? `${ref.ayah}-${ref.to}` : String(ref.ayah);
      return `${base}:${suffix}`;
    }
    case "hadith":
      return `${collectionLabel(ref.collection)} #${ref.number}`;
    case "narrator":
      return `Narrator ${ref.id}`;
  }
}

const SURAH_NAMES = [
  "Al-Fatihah", "Al-Baqarah", "Ali 'Imran", "An-Nisa", "Al-Ma'idah", "Al-An'am",
  "Al-A'raf", "Al-Anfal", "At-Tawbah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd",
  "Ibrahim", "Al-Hijr", "An-Nahl", "Al-Isra", "Al-Kahf", "Maryam", "Ta-Ha",
  "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur", "Al-Furqan", "Ash-Shu'ara",
  "An-Naml", "Al-Qasas", "Al-Ankabut", "Ar-Rum", "Luqman", "As-Sajdah",
  "Al-Ahzab", "Saba", "Fatir", "Ya-Sin", "As-Saffat", "Sad", "Az-Zumar",
  "Ghafir", "Fussilat", "Ash-Shura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jathiyah",
  "Al-Ahqaf", "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adh-Dhariyat",
  "At-Tur", "An-Najm", "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid",
  "Al-Mujadila", "Al-Hashr", "Al-Mumtahanah", "As-Saff", "Al-Jumu'ah",
  "Al-Munafiqun", "At-Taghabun", "At-Talaq", "At-Tahrim", "Al-Mulk", "Al-Qalam",
  "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jinn", "Al-Muzzammil", "Al-Muddaththir",
  "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba", "An-Nazi'at", "Abasa",
  "At-Takwir", "Al-Infitar", "Al-Mutaffifin", "Al-Inshiqaq", "Al-Buruj",
  "At-Tariq", "Al-A'la", "Al-Ghashiyah", "Al-Fajr", "Al-Balad", "Ash-Shams",
  "Al-Layl", "Ad-Duha", "Ash-Sharh", "At-Tin", "Al-Alaq", "Al-Qadr",
  "Al-Bayyinah", "Az-Zalzalah", "Al-Adiyat", "Al-Qari'ah", "At-Takathur",
  "Al-Asr", "Al-Humazah", "Al-Fil", "Quraysh", "Al-Ma'un", "Al-Kawthar",
  "Al-Kafirun", "An-Nasr", "Al-Masad", "Al-Ikhlas", "Al-Falaq", "An-Nas",
];

function surahNameFallback(surah: number): string {
  return SURAH_NAMES[surah - 1] ?? `Surah ${surah}`;
}
