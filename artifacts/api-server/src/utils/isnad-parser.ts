import {
  findNarratorByName,
  findNarratorCandidates,
  stripTashkeel,
  stubNarrator,
  type NarratorEntry,
} from "../data/narrators.js";

export type NarratorRole = "prophet" | "companion" | "narrator" | "unknown";

export interface ParsedCandidate {
  id: string;
  name: string;
  nameArabic: string;
  diedAH?: number;
  generation: string;
  reliability: string;
  reason: string;
}

export interface ParsedNarrator {
  rawName: string;
  rawNameArabic: string;
  entry?: NarratorEntry;
  position: number;
  transmissionVerb: string;
  role: NarratorRole;
  /** Shown instead of an automatic guess when the name has more than one owner. */
  candidates?: ParsedCandidate[];
}

export interface ParsedIsnad {
  narrators: ParsedNarrator[];
  chainText: string;
  mainText: string;
  overallGrade: string;
  weakestLink?: ParsedNarrator;
  chainAnalysis: string;
  defects: string[];
  /** True when the source text actually contains a transmissive chain. */
  isnadPresent: boolean;
  /** True when the record gives only the Companion and no full chain text. */
  chainCompanionOnly: boolean;
}

const VERB_QUALITY: Record<string, number> = {
  "سمعت": 5,
  "سمعنا": 5,
  "سمع": 4,
  "حدثني": 5,
  "حدثنا": 4,
  "أخبرني": 4,
  "أخبرنا": 3,
  "أنبأني": 3,
  "أنبأنا": 3,
  "ثنا": 4,
  "عن": 2,
};

/**
 * Words that cannot begin a narrator's name. The parser slices each chain
 * segment at the first of these, which is what stops a matn phrase such as
 * "أشياء" from being mistaken for a narrator.
 */
const NAME_STOP_WORDS = new Set([
  "قال", "قالت", "يقول", "تقول", "سمعت", "سمع", "سمعنا", "عن",
  "أن", "إن", "أنه", "أنها", "لما", "إذا", "كان", "كانت", "قد",
  "هذا", "هذه", "هؤلاء", "الناس", "أشياء", "شيء", "في", "من", "إلى",
  "على", "يوم", "حين", "ثم", "حتى", "وهو", "وهي", "صلى", "رضي",
  "عليه", "عنها", "عنهم", "المنبر", "بعد", "قبل", "كل", "غير", "وغير",
  "بين", "عند", "مع", "أو", "لا", "ما", "يا", "أيها", "أما", "فقال",
  "فقالت", "فقلت", "قلت", "قلنا", "ذكر", "حدث", "أخبر", "أنبأ",
]);

const HONORIFICS = [
  /رضي\s+الله\s+(?:عنه|عنها|عنهم|عنهما)/g,
  /صلى\s+الله\s+عليه\s+(?:وسلم|وآله\s+وسلم)/g,
  /عليه\s+السلام/g,
  /عليها\s+السلام/g,
  /رحمه\s+الله/g,
  /رحمة\s+الله\s+عليه/g,
  /تعالى\s+ذكره/g,
  /عز\s+وجل/g,
];

// The chain is normalised with alef folding (أ → ا) before this regex runs, so
// both spellings are listed. Missing the folded "اخبرني" made the parser merge
// two narrators and drop Muhammad ibn Ibrahim al-Taymi from Bukhari's first chain.
const TRANSMISSION_RE =
  /(حدثنا|حدثني|أخبرنا|اخبرنا|أخبرني|اخبرني|أنبأنا|انبأنا|أنبأني|انبأني|سمعنا|سمعت|سمع|ثنا|عن)\s+/g;

/** Strip marks while keeping a map back to the original string indices. */
function stripWithIndexMap(text: string): { text: string; map: number[] } {
  let out = "";
  const map: number[] = [];
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/.test(ch)) continue;
    const folded = ch.replace(/[أإآٱ]/, "ا");
    out += folded;
    map.push(i);
  }
  return { text: out, map };
}

const MATN_MARKERS = [
  /(?:سمعت|سمعنا|سمع)\s+(?:رسول\s+الله|النبي|نبي\s+الله|رسولَ\s+الله)/,
  /(?:قال|قالت)\s+(?:رسول\s+الله|النبي|نبي\s+الله)/,
  /(?:أن|ان|عن)\s+(?:رسول\s+الله|النبي|نبي\s+الله)/,
  /(?:قال|قالت)\s+(?:لما|إذا|اذا|إن|ان|قد|كان|كانت|كنت|يا|لا|ما|هذا|هذه|الناس|أشياء)/,
  // "قال نهى رسول الله" / "قال أمر..." is the start of the matn, not another
  // narrator. Without this, the whole hadith stayed attached to the chain and
  // the page reported "Companion only" even though a full isnad was present.
  /(?:قال|قالت)\s+(?:نهى|أمر|رخص|أباح|حرم|كره|سئل|سأل|ذكر|رأى|دخل|خرج)/,
];

/**
 * Split the raw hadith into isnad and matn. The isnad ends where the last
 * narrator introduces the words of the Prophet ﷺ (or where the story/statement
 * begins). Mapping through a stripped copy keeps the split index aligned with
 * the original, diacritic-bearing text.
 */
function splitChainAndText(arabicText: string): {
  chain: string;
  main: string;
  reachesProphet: boolean;
} {
  const { text: plain, map } = stripWithIndexMap(arabicText);

  let split = -1;
  let reachesProphet = false;
  MATN_MARKERS.forEach((marker, index) => {
    const match = marker.exec(plain);
    if (match && match.index > 0 && (split === -1 || match.index < split)) {
      split = match.index;
      // The first three markers name the Prophet ﷺ explicitly ("عن النبي",
      // "قال رسول الله", "سمعت رسول الله"). That is what justifies closing the
      // chain with him. A plain "قال لما..." introduction does not.
      reachesProphet = index <= 2;
    }
  });

  if (split > 0) {
    const originalIdx = map[split] ?? split;
    return {
      chain: arabicText.slice(0, originalIdx).trim(),
      main: arabicText.slice(originalIdx).trim(),
      reachesProphet,
    };
  }

  // A quote or colon reliably separates the chain from a long quotation.
  const quote = plain.search(/["“»:]/);
  if (quote > 20) {
    const originalIdx = map[quote] ?? quote;
    return {
      chain: arabicText.slice(0, originalIdx).trim(),
      main: arabicText.slice(originalIdx).trim(),
      reachesProphet,
    };
  }

  return { chain: arabicText.trim(), main: "", reachesProphet };
}

function normalizeChain(chain: string): string {
  let text = stripTashkeel(chain);
  for (const honorific of HONORIFICS) text = text.replace(honorific, " ");
  return text
    // "قال حدثنا" / "قال أخبرني" is just a transition between two links.
    .replace(/\bقال\s+(?=(?:حدثنا|حدثني|أخبرنا|اخبرنا|أخبرني|اخبرني|أنبأنا|انبأنا|أنبأني|انبأني|سمعنا|سمعت|سمع|ثنا|عن)\b)/g, " ")
    .replace(/\b(?:وحدثنا|وحدثني)\b/g, (m) => m.replace(/^و/, ""))
    .replace(/\s+/g, " ")
    .trim();
}

function cleanNameSegment(segment: string): string {
  const words = segment
    .replace(/[،,؛;:.!?()[\]{}«»"“”]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .filter(Boolean);

  const kept: string[] = [];
  for (const word of words) {
    if (NAME_STOP_WORDS.has(word)) break;
    if (/^(?:رضي|صلى|عليه|عنها|عنهم|رحمه)$/.test(word)) break;
    if (/^\d+$/.test(word)) break;
    kept.push(word);
    // A narrator name is never longer than a kunya + nasab + nisba.
    if (kept.length >= 10) break;
  }

  return kept.join(" ").replace(/^و\s+/, "").trim();
}

function looksLikeName(name: string): boolean {
  if (!name || name.length < 3) return false;
  if (/^(?:رسول|النبي|نبي)$/.test(name)) return false;
  // A known single-word name (سفيان، مسدد، الحميدي) is valid even though it
  // has no nasab/particle to signal that it is a person.
  if (findNarratorByName(name)) return true;
  // Reject a segment whose first word is a verb or a clause particle.
  const first = name.split(" ")[0] ?? "";
  if (NAME_STOP_WORDS.has(first)) return false;
  const words = name.split(" ");
  // The segment between two transmission verbs is syntactically the narrator
  // slot. Single-word narrators such as حماد and شيخ are therefore real names
  // (or deliberately unnamed narrators) and must be kept, not silently dropped.
  if (words.length === 1) {
    return !/^(?:شيء|أشياء|أمر|حديث|كلام|ذلك|هذا|تلك|الذي|التي)$/.test(first);
  }
  // Require a name particle, a definite article, or at least two words.
  return name.startsWith("ال") || /^(?:أبو|ابو|أبي|ابي|ابن|بن|عبد)/.test(name) || words.length >= 2;
}

function roleFor(entry: NarratorEntry | undefined): NarratorRole {
  if (!entry) return "unknown";
  if (entry.id === "prophet" || entry.generation === "Prophet") return "prophet";
  if (entry.generation === "Companion") return "companion";
  return "narrator";
}

function extractNarratorsFromChain(chainText: string): Array<{ name: string; verb: string }> {
  const normalized = normalizeChain(chainText);
  const matches: Array<{ verb: string; index: number; end: number }> = [];

  TRANSMISSION_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = TRANSMISSION_RE.exec(normalized)) !== null) {
    matches.push({
      verb: match[1]!,
      index: match.index,
      end: match.index + match[0].length,
    });
  }

  const found: Array<{ name: string; verb: string }> = [];
  for (let i = 0; i < matches.length; i += 1) {
    const current = matches[i]!;
    const next = matches[i + 1];
    const segment = normalized.slice(current.end, next ? next.index : normalized.length);
    const name = cleanNameSegment(segment);
    if (looksLikeName(name)) {
      found.push({ name, verb: current.verb });
    }
  }

  return found;
}

export function calculateOverallGrade(narrators: ParsedNarrator[], hadithGrade: string): {
  grade: string;
  analysis: string;
  defects: string[];
} {
  const defects: string[] = [];
  let weakestScore = 10;
  let weakestNarrator: ParsedNarrator | undefined;

  for (const n of narrators) {
    if (!n.entry) continue;
    const { reliability, weaknessReason } = n.entry;

    let score = 10;
    if (reliability === "Thiqa Thabt" || reliability === "Thiqa Hafiz") score = 10;
    else if (reliability === "Thiqa") score = 8;
    else if (reliability === "Saduq") score = 6;
    else if (reliability === "Saduq Yahim") score = 4;
    else if (reliability === "Layyin") score = 3;
    else if (reliability === "Da'if") score = 2;
    else if (reliability === "Da'if Jiddan") score = 1;
    else if (reliability === "Matruk") score = 0;
    else if (reliability === "Kadhdhab" || reliability === "Wadda'") score = -1;
    // The Prophet ﷺ, Companions, and the trustworthy link are all above
    // reproach for this purpose; treating the Prophet as a Companion was the
    // old bug this branch replaces.
    else if (reliability === "Prophet" || reliability === "Companion") score = 10;

    if (score < weakestScore) {
      weakestScore = score;
      weakestNarrator = n;
    }

    if (weaknessReason) defects.push(`${n.entry.name}: ${weaknessReason}`);
    if (
      reliability !== "Companion" &&
      reliability !== "Prophet" &&
      n.entry.transmissionMethod?.includes("tadlis")
    ) {
      defects.push(`${n.entry.name}: known for tadlis (concealing hearing) — chain method requires examination`);
    }
  }

  const anChain = narrators.filter((n) => n.transmissionVerb === "عن").length;
  if (anChain > 2 && narrators.length > 0) {
    defects.push("Chain uses multiple 'an (عن) transmissions — scholars examine whether narrators confirmed actual hearing");
  }

  let grade = hadithGrade;
  let analysis = "";

  if (weakestScore >= 10) {
    analysis = "All narrators in this chain are highly reliable (thiqa/thabt). The isnad meets the highest standards.";
  } else if (weakestScore >= 8) {
    analysis = "The chain contains trustworthy narrators. Minor variations in precision do not affect authenticity.";
  } else if (weakestScore >= 6) {
    analysis = "The chain is generally acceptable but contains a narrator graded 'saduq' (truthful but sometimes makes errors). This may affect whether the hadith is classified Sahih or Hasan.";
    if (grade === "Sahih") grade = "Hasan li-dhatihi";
  } else if (weakestScore >= 4) {
    analysis = "The chain contains a narrator who, while truthful, sometimes makes mistakes. The hadith may be classified as Hasan or require corroboration.";
    if (grade === "Sahih") grade = "Hasan li-ghayrihi";
  } else if (weakestScore >= 2) {
    analysis = `The chain contains a weak narrator (${weakestNarrator?.entry?.name ?? "unknown"}). The hadith is considered Da'if unless corroborated by other chains.`;
    grade = "Da'if";
  } else if (weakestScore === 0) {
    analysis = `The chain contains an abandoned narrator (matruk) — ${weakestNarrator?.entry?.name ?? "unknown"}. This narrator was accused of lying or fabricating. The hadith is considered Da'if Jiddan or Matruk.`;
    grade = "Da'if Jiddan";
  } else {
    analysis = "The chain contains a fabricator. This hadith is considered Mawdu' (fabricated).";
    grade = "Mawdu'";
  }

  return { grade, analysis, defects };
}

export function parseIsnad(arabicText: string, narrator: string, existingGrade: string): ParsedIsnad {
  const { chain, main, reachesProphet } = splitChainAndText(arabicText);
  const chainDetected = main.length > 0 && chain.trim() !== arabicText.trim();
  const hasDirectVerb =
    /(?:حدثنا|حدثني|أخبرنا|أخبرني|أنبأنا|أنبأني|سمعنا|سمعت|سمع|ثنا)\s/.test(stripTashkeel(chain));
  const extracted = extractNarratorsFromChain(chain);

  const parsed: ParsedNarrator[] = [];
  const seen = new Set<string>();

  for (const item of extracted) {
    const resolved = findNarratorByName(item.name);
    const entry = resolved ?? stubNarrator(item.name);
    const key = entry.id;
    if (seen.has(key)) continue;
    seen.add(key);
    const candidates = !resolved
      ? findNarratorCandidates(item.name).map((candidate) => ({
          id: candidate.id,
          name: candidate.name,
          nameArabic: candidate.nameArabic,
          diedAH: candidate.diedAH,
          generation: candidate.generation,
          reliability: candidate.reliability,
          reason: [
            candidate.diedAH != null ? `d. ${candidate.diedAH} AH` : "death year not curated",
            candidate.generation,
            candidate.reliability,
            "no exact alias match — confirm against the teacher/student context",
          ].join(" · "),
        }))
      : undefined;
    parsed.push({
      rawName: entry.name,
      rawNameArabic: entry.nameArabic || item.name,
      entry,
      position: parsed.length + 1,
      transmissionVerb: item.verb,
      role: resolved ? roleFor(resolved) : "unknown",
      candidates: candidates && candidates.length > 0 ? candidates : undefined,
    });
  }

  const isnadPresent = chainDetected || (hasDirectVerb && extracted.length > 0);

  // The record-level narrator field names the Companion who received the
  // hadith. Some chains abbreviate or omit that link; add it rather than
  // silently dropping a Companion.
  const narratorResolved = narrator ? findNarratorByName(narrator) : undefined;
  const narratorEntry = narratorResolved ?? (narrator ? stubNarrator(narrator) : undefined);
  const companionKey = narratorEntry?.id ?? (narrator || "");
  const hasCompanion = parsed.some(
    (n) =>
      n.role === "companion" ||
      (companionKey && (n.entry?.id === companionKey || n.rawName === narrator)),
  );
  if (!hasCompanion && narrator && parsed.every((n) => n.role !== "prophet")) {
    parsed.push({
      rawName: narratorEntry?.name ?? narrator,
      rawNameArabic: narratorEntry?.nameArabic ?? narrator,
      entry: narratorEntry,
      position: parsed.length + 1,
      // Never invent "he heard" when the collection gives no chain.
      transmissionVerb: isnadPresent ? "عن" : "",
      role: narratorResolved ? roleFor(narratorResolved) : "companion",
    });
    seen.add(companionKey);
  }

  const last = parsed[parsed.length - 1];
  const narratorReachesProphet =
    narratorEntry !== undefined &&
    (roleFor(narratorEntry) === "prophet" || roleFor(narratorEntry) === "companion");
  // Close the chain with the Prophet ﷺ only when the text actually links to
  // him: either the last link is a Companion, the record names a Companion,
  // or the source says "عن النبي / قال رسول الله". A chain that stops at an
  // unnamed shaykh must not be silently completed — that would invent a link.
  const shouldAppendProphet =
    isnadPresent &&
    !parsed.some((n) => n.role === "prophet") &&
    (last?.role === "companion" || narratorReachesProphet || reachesProphet);

  if (shouldAppendProphet) {
    const prophetEntry = findNarratorByName("النبي");
    parsed.push({
      rawName: "Messenger of Allah ﷺ",
      rawNameArabic: "رَسُولُ اللَّهِ ﷺ",
      entry: prophetEntry,
      position: parsed.length + 1,
      // The Messenger ﷺ is the root of the chain, not a numbered narrator. The
      // source text's connector (if any) belongs to the Companion above him;
      // this parser never invents a "he heard" link for the root.
      transmissionVerb: "",
      role: "prophet",
    });
  }

  // Re-number after any insertions.
  parsed.forEach((n, i) => {
    n.position = i + 1;
  });

  const { grade, analysis, defects } = calculateOverallGrade(parsed, existingGrade);

  const unnamed = parsed.find(
    (n) => !n.entry && /^(?:شيخ|شيخة|رجل|امرأة|امراه|غلام|مولى)$/.test(n.rawName.trim()),
  );
  if (unnamed) {
    defects.push(
      `The chain names an unnamed narrator (${unnamed.rawName}) instead of a specific person; that link cannot be verified.`,
    );
  }

  const reachesTheProphet = parsed.some((n) => n.role === "prophet");
  if (!isnadPresent) {
    defects.push(
      "This collection gives only the Companion; it does not include a full isnad, so no chain is asserted here.",
    );
  } else if (!reachesTheProphet) {
    defects.push(
      "The source text does not explicitly reach the Prophet ﷺ; the chain stops at an unidentified narrator and must not be shown as continuous.",
    );
  }

  const chainCompanionOnly = !isnadPresent;
  const chainAnalysis = chainCompanionOnly
    ? `${analysis} Companion only; no chain in this collection.`
    : reachesTheProphet
      ? analysis
      : `${analysis} The isnad in the source text stops before the Prophet ﷺ, so no direct link to him is asserted here.`;

  const weakestLink = parsed.find((n) => {
    const r = n.entry?.reliability;
    return r === "Da'if" || r === "Da'if Jiddan" || r === "Matruk" || r === "Kadhdhab";
  });

  return {
    narrators: parsed,
    chainText: chain,
    mainText: main || arabicText,
    overallGrade: grade,
    weakestLink,
    chainAnalysis,
    defects: [...new Set(defects)],
    isnadPresent,
    chainCompanionOnly,
  };
}

export { VERB_QUALITY };
