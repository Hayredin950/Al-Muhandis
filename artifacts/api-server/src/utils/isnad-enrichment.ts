import {
  findCorpusMatchesBatch,
  loadCorpusEntries,
  loadKgPathForHadith,
  normalizeChainName,
  scoreAgainst,
  type CorpusEntry,
  type CorpusMatch,
} from "../data/narrator-corpus.js";
import { findNarratorByName } from "../data/narrators.js";
import type { NarratorRole, ParsedCandidate, ParsedNarrator } from "./isnad-parser.js";

/**
 * Resolve chain-text names against the imported rijāl corpus.
 *
 * Two sources are combined, in order of authority:
 *  1. the sourced hadith-kg route path for this exact hadith
 *     (`hadith_kg_map` → `kg_sanads` → `kg_route_paths`), which fixes the
 *     position of each narrator from compiler to Companion;
 *  2. the corpus name/alias index, used only when exactly one person owns the
 *     name. Ambiguous names are returned as a candidate list instead.
 *
 * A path link is a sourced teacher/student relationship, so it can settle a
 * name like "الأوزاعي" or "أبو أسماء الرحبي" that has several namesakes. It is
 * never used to invent a person: every id comes from the corpus.
 */

const MIN_ANCHOR_SCORE = 60;

function roleForEntry(entry: CorpusEntry): NarratorRole {
  if (entry.id === "prophet" || entry.tier === "prophet") return "prophet";
  if (entry.tier === "companion" || entry.generation === "Companion") return "companion";
  return "narrator";
}

function bestNameScore(name: string, entry: CorpusEntry): number {
  const normalized = normalizeChainName(name);
  if (!normalized) return 0;
  let best = 0;
  for (const alias of entry.nameNormalized) {
    const result = scoreAgainst(normalized, normalizeChainName(alias));
    if (result.score > best) best = result.score;
  }
  return best;
}

/**
 * Monotonic one-to-one alignment of parsed names to a sourced path. Scores
 * below the anchor threshold are treated as "no match", leaving room for the
 * gap fill below (a link the text abbreviates, e.g. "شداد أبو عمار" whose
 * corpus name is "شداد بن عبد الله").
 */
function alignToPath(parsedNames: string[], pathEntries: CorpusEntry[]): Map<number, number> {
  const n = parsedNames.length;
  const m = pathEntries.length;
  const result = new Map<number, number>();
  if (n === 0 || m === 0) return result;

  const scores: number[][] = Array.from({ length: n }, (_, i) =>
    Array.from({ length: m }, (_, j) => {
      const score = bestNameScore(parsedNames[i]!, pathEntries[j]!);
      return score >= MIN_ANCHOR_SCORE ? score : 0;
    }),
  );

  const dp: number[][] = Array.from({ length: n + 1 }, () => Array(m + 1).fill(0));
  for (let i = 1; i <= n; i += 1) {
    for (let j = 1; j <= m; j += 1) {
      const diag = dp[i - 1]![j - 1]! + scores[i - 1]![j - 1]!;
      dp[i]![j] = Math.max(dp[i - 1]![j]!, dp[i]![j - 1]!, diag);
    }
  }

  let i = n;
  let j = m;
  while (i > 0 && j > 0) {
    const score = scores[i - 1]![j - 1]!;
    if (score > 0 && dp[i]![j] === dp[i - 1]![j - 1]! + score) {
      result.set(i - 1, j - 1);
      i -= 1;
      j -= 1;
    } else if (dp[i]![j] === dp[i - 1]![j]!) {
      i -= 1;
    } else {
      j -= 1;
    }
  }

  // Gap fill: when the unanchored parsed names and the unanchored path links
  // between two anchors line up one-for-one, the path fixes their identity.
  const pairs = [...result.entries()].sort((a, b) => a[0] - b[0]);
  const boundary = (i0: number, j0: number, i1: number, j1: number) => {
    const parsedGap = i1 - i0 - 1;
    const pathGap = j1 - j0 - 1;
    if (parsedGap <= 0 || parsedGap !== pathGap) return;
    for (let k = 0; k < parsedGap; k += 1) {
      result.set(i0 + 1 + k, j0 + 1 + k);
    }
  };
  if (pairs.length === 0) return result;
  boundary(-1, -1, pairs[0]![0], pairs[0]![1]);
  for (let p = 0; p < pairs.length - 1; p += 1) {
    boundary(pairs[p]![0], pairs[p]![1], pairs[p + 1]![0], pairs[p + 1]![1]);
  }
  const last = pairs[pairs.length - 1]!;
  boundary(last[0], last[1], n, m);

  return result;
}

function candidateFromMatch(match: {
  entry: CorpusEntry;
  matchedAlias: string;
  exact: boolean;
}): ParsedCandidate {
  const entry = match.entry;
  const reason = [
    entry.diedAH != null ? `d. ${entry.diedAH} AH` : "death year not recorded",
    entry.generation !== "Unknown" ? entry.generation : "generation not recorded",
    entry.corpusRank || "rank not recorded",
    `${entry.chainCount.toLocaleString()} chains in the corpus`,
    match.exact ? "exact name/alias match" : "partial name match — confirm the teacher/student context",
  ].join(" · ");
  return {
    id: entry.id,
    name: entry.name,
    nameArabic: entry.nameArabic,
    diedAH: entry.diedAH,
    generation: entry.generation,
    reliability: entry.corpusRank || entry.reliability,
    reason,
  };
}

function applyEntry(narrator: ParsedNarrator, entry: CorpusEntry): ParsedNarrator {
  return {
    ...narrator,
    entry,
    role: roleForEntry(entry),
    candidates: undefined,
  };
}

export async function enrichIsnadNarrators(
  narrators: ParsedNarrator[],
  hadithDbId: number | null,
  options: { isnadPresent?: boolean } = {},
): Promise<ParsedNarrator[]> {
  if (narrators.length === 0) return narrators;

  const names = narrators.map((narrator) =>
    narrator.role === "prophet" ? "" : narrator.rawNameArabic || narrator.rawName,
  );
  const [pathIds, matchesByNarrator] = await Promise.all([
    hadithDbId ? loadKgPathForHadith(hadithDbId) : Promise.resolve<number[]>([]),
    findCorpusMatchesBatch(names.filter(Boolean)),
  ]);
  // Map the compact batch result back onto narrator positions.
  const matchesAt: CorpusMatch[][] = [];
  let batchIndex = 0;
  for (let index = 0; index < narrators.length; index += 1) {
    if (narrators[index]!.role === "prophet") {
      matchesAt[index] = [];
    } else {
      matchesAt[index] = matchesByNarrator[batchIndex] ?? [];
      batchIndex += 1;
    }
  }

  const pathEntries = pathIds.length > 0 ? await loadCorpusEntries(pathIds) : [];

  // Align only the non-Prophet links; the Prophet ﷺ is not a route position.
  const chainIndices = narrators
    .map((narrator, index) => (narrator.role === "prophet" ? -1 : index))
    .filter((index) => index >= 0);
  const chainNames = chainIndices.map(
    (index) => narrators[index]!.rawNameArabic || narrators[index]!.rawName,
  );
  const assignments = alignToPath(chainNames, pathEntries);

  const enriched = narrators.map((narrator, index) => {
    if (narrator.role === "prophet") return narrator;

    const chainPosition = chainIndices.indexOf(index);
    const pathIndex = chainPosition >= 0 ? assignments.get(chainPosition) : undefined;
    if (pathIndex != null) {
      const entry = pathEntries[pathIndex];
      if (entry) return applyEntry(narrator, entry);
    }

    // Already resolved against the curated study set — keep its hand-written
    // biography rather than replacing it with the thinner corpus record.
    const existing = narrator.entry;
    const existingResolved =
      existing && !existing.isStub && !existing.id.startsWith("stub-");
    if (existingResolved) return narrator;

    const matches = matchesAt[index] ?? [];
    const strong = matches.filter((match) => match.score >= 80);
    const chosen = strong.length === 1 ? strong[0] : undefined;

    if (chosen) {
      return applyEntry(narrator, chosen.entry);
    }

    // Ambiguous or only partial: show candidates, do not auto-pick.
    const candidates = matches.map(candidateFromMatch);
    if (candidates.length === 0) return narrator;
    return {
      ...narrator,
      candidates: candidates.length > 0 ? candidates : undefined,
    };
  });

  // The record-level narrator field can add a second Companion link after the
  // chain already ends at one. Drop only a trailing unresolved duplicate; a
  // resolved Companion is never removed. The parser may already have appended
  // the Prophet ﷺ, so look at the segment before him.
  while (true) {
    const prophetIndex = enriched.findIndex((narrator) => narrator.role === "prophet");
    const end = prophetIndex >= 0 ? prophetIndex : enriched.length;
    if (end < 2) break;
    const last = enriched[end - 1]!;
    const previous = enriched[end - 2]!;
    const lastIsStub = last.entry?.isStub || last.entry?.id.startsWith("stub-");
    if (last.role === "companion" && lastIsStub && previous.role === "companion") {
      enriched.splice(end - 1, 1);
    } else {
      break;
    }
  }

  // Once the corpus identifies the last link as a Companion, the chain is
  // sourced to a Companion and (for a marfūʿ report) closes at the Prophet ﷺ.
  // Never do this for a Companion-only collection with no chain text.
  const last = enriched[enriched.length - 1];
  if (
    options.isnadPresent !== false &&
    last?.role === "companion" &&
    !enriched.some((narrator) => narrator.role === "prophet")
  ) {
    const prophetEntry = findNarratorByName("النبي");
    enriched.push({
      rawName: "Messenger of Allah ﷺ",
      rawNameArabic: "رَسُولُ اللَّهِ ﷺ",
      entry: prophetEntry,
      position: enriched.length + 1,
      transmissionVerb: "",
      role: "prophet",
    });
  }

  enriched.forEach((narrator, index) => {
    narrator.position = index + 1;
  });

  return enriched;
}
