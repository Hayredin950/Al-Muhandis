const ARABIC_DIACRITICS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06E8\u06EA-\u06ED]/g;

const ARABIC_TATWEEL = /\u0640/g;

export function isArabic(text: string): boolean {
  return /[\u0600-\u06FF]/.test(text);
}

export function stripArabicDiacritics(text: string): string {
  return text.replace(ARABIC_DIACRITICS, "").replace(ARABIC_TATWEEL, "");
}

/** Normalise Arabic for lexical matching without changing stored text. */
export function normalizeArabic(text: string): string {
  return stripArabicDiacritics(text)
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Text stored in `search_text` for Postgres full-text / trigram search.
 * Original display text is never modified.
 */
export function normalizeSearchText(text: string): string {
  return normalizeArabic(text)
    .toLowerCase()
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function tokenize(text: string): string[] {
  return normalizeSearchText(text).split(" ").filter((token) => token.length > 1);
}

export function slugify(text: string): string {
  const normalized = normalizeSearchText(text);
  return normalized.replace(/\s+/g, "-").slice(0, 120) || "item";
}

export function truncate(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  const slice = text.slice(0, maxChars);
  const lastSpace = slice.lastIndexOf(" ");
  return `${slice.slice(0, lastSpace > maxChars * 0.6 ? lastSpace : maxChars)}…`;
}

export function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (match) => `\\${match}`);
}
