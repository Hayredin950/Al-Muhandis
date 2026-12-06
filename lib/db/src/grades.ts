/**
 * Scholarly grade handling — shared by the importer, the recompute script and
 * the read API.
 *
 * The source editions disagree, so a single "first grader wins" rule is wrong.
 * We keep every named grader in `grade_reason`, and derive one conservative
 * canonical label from all of them:
 *
 *  - any Mawdu'/Munkar/Da'if verdict from a named grader lowers the label;
 *  - a clean set of Sahih verdicts stays Sahih;
 *  - a clean set with Hasan Sahih/Isnaad Hasan becomes Hasan, with the exact
 *    detail "Hasan Sahih" preserved for display.
 *
 * The canonical set is what the UI filters on; `detail` preserves the source
 * wording so "Hasan Sahih" is never shown inconsistently as plain Sahih.
 */

export type CanonicalGrade =
  | "Sahih"
  | "Hasan"
  | "Da'if"
  | "Mawdu'"
  | "Munkar"
  | "Unknown";

export interface Grader {
  name: string;
  verdict: string;
}

export interface GradeAssessment {
  /** Canonical label for storage, filtering and the headline counts. */
  grade: CanonicalGrade;
  /** Exact source wording, e.g. "Hasan Sahih" or "Da'if Jiddan". */
  detail: string;
  /** Every named grader carried by the source edition. */
  graders: Grader[];
  /** True when a weak verdict overrides stronger ones. */
  conservative: boolean;
}

function normaliseVerdict(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’`]/g, "'")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

interface VerdictClass {
  canonical: CanonicalGrade;
  detail: string;
  /** Higher = weaker. Used to pick the most conservative verdict. */
  severity: number;
}

function classifyVerdict(verdict: string): VerdictClass {
  const g = normaliseVerdict(verdict);
  if (/mawdu|mawdhu|fabricat|batil/.test(g)) {
    return { canonical: "Mawdu'", detail: "Mawdu'", severity: 5 };
  }
  if (/munkar/.test(g)) {
    return { canonical: "Munkar", detail: "Munkar", severity: 4 };
  }
  if (
    /da'?if jiddan|very weak|very da'?if|extremely weak|extremely da'?if/.test(g)
  ) {
    return { canonical: "Da'if", detail: "Da'if Jiddan", severity: 3 };
  }
  if (/da'?if|weak|matruk|shadh|mursal|munqati|maqtu/.test(g)) {
    return { canonical: "Da'if", detail: "Da'if", severity: 3 };
  }
  if (/hasan\s*(wa\s*)?sahih|hasan sahih|sahih hasan/.test(g)) {
    return { canonical: "Hasan", detail: "Hasan Sahih", severity: 1 };
  }
  if (/hasan|isnaad hasan/.test(g)) {
    return { canonical: "Hasan", detail: "Hasan", severity: 1 };
  }
  if (/sahih|saheeh|authentic|agreed upon/.test(g)) {
    return { canonical: "Sahih", detail: "Sahih", severity: 0 };
  }
  return { canonical: "Unknown", detail: "Unknown", severity: 6 };
}

/**
 * Parse the preserved `grade_reason` text, e.g.
 *   "Ahmad Muhammad Shakir: Sahih | Al-Albani: Sahih | Zubair Ali Zai: Daif"
 * Returns [] for the consensus/default sentences, which carry no per-hadith
 * grader list.
 */
export function parseGraders(gradeReason: string | null | undefined): Grader[] {
  if (!gradeReason) return [];
  const text = gradeReason.trim();
  if (!text) return [];
  if (!text.includes("|") && /scholarly consensus|carries no per-hadith grading/i.test(text)) {
    return [];
  }
  const graders: Grader[] = [];
  for (const part of text.split("|")) {
    const idx = part.indexOf(":");
    if (idx === -1) continue;
    const name = part.slice(0, idx).trim();
    const verdict = part.slice(idx + 1).trim();
    if (!name || !verdict) continue;
    // Ignore the explanatory consensus prose, not a grader.
    if (/scholarly consensus|source edition/i.test(name)) continue;
    graders.push({ name, verdict });
  }
  return graders;
}

/**
 * Combine named verdicts conservatively. A weak verdict from any recognised
 * grader wins; otherwise Sahih outranks Hasan Sahih outranks Hasan.
 */
export function assessGrades(graders: Grader[]): GradeAssessment {
  if (!graders || graders.length === 0) {
    return {
      grade: "Unknown",
      detail: "Unknown",
      graders: [],
      conservative: false,
    };
  }

  const classified = graders.map((grader) => ({
    grader,
    ...classifyVerdict(grader.verdict),
  }));
  const known = classified.filter((c) => c.canonical !== "Unknown");

  if (known.length === 0) {
    return {
      grade: "Unknown",
      detail: "Unknown",
      graders,
      conservative: false,
    };
  }

  // Any weakness wins. Pick the most severe weak verdict for the detail.
  const weak = known.filter((c) => c.severity >= 3);
  if (weak.length > 0) {
    const worst = [...weak].sort((a, b) => b.severity - a.severity)[0]!;
    return {
      grade: worst.canonical,
      detail: worst.detail,
      graders,
      conservative: true,
    };
  }

  const sahihCount = known.filter((c) => c.canonical === "Sahih").length;
  const hasanSahihCount = known.filter((c) => c.detail === "Hasan Sahih").length;

  if (sahihCount > 0 && sahihCount >= hasanSahihCount) {
    return { grade: "Sahih", detail: "Sahih", graders, conservative: false };
  }
  if (hasanSahihCount > 0) {
    return {
      grade: "Hasan",
      detail: "Hasan Sahih",
      graders,
      conservative: false,
    };
  }
  return { grade: "Hasan", detail: "Hasan", graders, conservative: false };
}

function canonicalFromStored(stored: string): CanonicalGrade {
  const g = normaliseVerdict(stored);
  if (g === "sahih" || g === "saheeh") return "Sahih";
  if (g === "hasan") return "Hasan";
  if (g === "da'if" || g === "daif") return "Da'if";
  if (g === "mawdu'" || g === "mawdu" || g === "mawdhu") return "Mawdu'";
  if (g === "munkar") return "Munkar";
  return "Unknown";
}

/**
 * Derive the assessment for a stored row. When the source edition carries no
 * named graders, fall back to the stored canonical grade (e.g. the Bukhari and
 * Muslim consensus default).
 */
export function assessStoredGrade(
  storedGrade: string,
  gradeReason: string | null | undefined,
): GradeAssessment {
  const graders = parseGraders(gradeReason);
  if (graders.length === 0) {
    const canonical = canonicalFromStored(storedGrade);
    return {
      grade: canonical,
      detail: canonical,
      graders: [],
      conservative: false,
    };
  }
  return assessGrades(graders);
}

/**
 * True when named graders reach different canonical verdicts, e.g. Al-Albani
 * says Da'if while another says Munkar. The UI must not flatten that to one
 * label; it shows "Disputed" and lists every verdict.
 */
export function gradersDisagree(graders: Grader[] | null | undefined): boolean {
  if (!graders || graders.length < 2) return false;
  const verdicts = new Set(graders.map((grader) => classifyVerdict(grader.verdict).canonical));
  return verdicts.size > 1;
}

/** Collections whose authenticity is established at collection level. */
export const CONSENSUS_COLLECTIONS = ["bukhari", "muslim"] as const;

export function isConsensusCollection(collectionId: string | null | undefined): boolean {
  return (CONSENSUS_COLLECTIONS as readonly string[]).includes(collectionId ?? "");
}

