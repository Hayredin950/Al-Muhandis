/**
 * Browser speech-recognition helpers for the recitation practice check.
 *
 * This is the Web Speech API (usually Chrome/Edge, and it may require a network
 * round-trip). It is a practice aid, never a tajweed verdict or a replacement
 * for a teacher. When the API is missing the UI must say so instead of
 * pretending a check ran. Audio is not recorded or uploaded by Al-Muhandis
 * here; the browser's recogniser handles the stream.
 */

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

export interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  onstart: (() => void) | null;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function speechRecognitionSupported(): boolean {
  return getCtor() !== null;
}

export function createArabicRecognizer(): SpeechRecognitionLike | null {
  const Ctor = getCtor();
  if (!Ctor) return null;
  const recognizer = new Ctor();
  recognizer.lang = "ar-SA";
  recognizer.continuous = true;
  recognizer.interimResults = true;
  recognizer.maxAlternatives = 1;
  return recognizer;
}

const ARABIC_MARKS =
  /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const ARABIC_DIACRITIC_LETTERS = /[أإآٱ]/g;
const NON_ARABIC = /[^\u0621-\u064A\s]/g;

/** Normalise a single Arabic word for comparison only; never for display. */
export function normalizeArabicWord(word: string): string {
  return word
    .replace(ARABIC_MARKS, "")
    .replace(ARABIC_DIACRITIC_LETTERS, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(NON_ARABIC, "")
    .trim();
}

export function tokenizeArabic(text: string): string[] {
  return text
    .split(/\s+/)
    .map(normalizeArabicWord)
    .filter((word) => word.length > 0);
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      current[j] = Math.min(
        current[j - 1]! + 1,
        previous[j]! + 1,
        previous[j - 1]! + cost,
      );
    }
    previous = current;
  }
  return previous[b.length]!;
}

export interface RecitationComparison {
  expected: string[];
  heard: string[];
  matched: string[];
  missed: string[];
  extra: string[];
  /** 0–100, share of expected words found in the heard transcript. */
  coverage: number;
}

/**
 * Align the expected ayah to the heard transcript with a small look-ahead
 * window and edit-distance tolerance. The output distinguishes skipped words
 * from extra words so the UI can point at them honestly.
 */
export function compareRecitation(
  expectedText: string,
  heardText: string,
): RecitationComparison {
  const expected = tokenizeArabic(expectedText);
  const heard = tokenizeArabic(heardText);
  const matchedIndexes = new Set<number>();
  const extraIndexes = new Set<number>();
  let cursor = 0;

  for (let i = 0; i < expected.length; i += 1) {
    const word = expected[i]!;
    const tolerance = word.length <= 3 ? 1 : Math.max(1, Math.floor(word.length * 0.2));
    let found = -1;
    const windowEnd = Math.min(heard.length, cursor + 4);
    for (let k = cursor; k < windowEnd; k += 1) {
      if (levenshtein(word, heard[k]!) <= tolerance) {
        found = k;
        break;
      }
    }
    if (found >= 0) {
      matchedIndexes.add(i);
      for (let k = cursor; k < found; k += 1) extraIndexes.add(k);
      cursor = found + 1;
    }
  }
  for (let k = cursor; k < heard.length; k += 1) extraIndexes.add(k);

  const matched = expected.filter((_, index) => matchedIndexes.has(index));
  const missed = expected.filter((_, index) => !matchedIndexes.has(index));
  const extra = heard.filter((_, index) => extraIndexes.has(index));

  return {
    expected,
    heard,
    matched,
    missed,
    extra,
    coverage: expected.length === 0 ? 0 : Math.round((matched.length / expected.length) * 100),
  };
}
