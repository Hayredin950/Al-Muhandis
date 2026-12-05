import type { RagMode, RagRequestedMode } from "./types";

export interface RouteDecision {
  mode: RagMode;
  reason: string;
  confidence: number;
}

const GRAPH_CUES = [
  "related",
  "relation",
  "connection",
  "connected",
  "link between",
  "same topic",
  "compare",
  "difference between",
  "consistent",
  "contradict",
  "chain",
  "isnad",
  "narrator",
  "who narrated",
  "which companions",
  "cross-reference",
  "الاسناد",
  "الإسناد",
  "علاقة",
  "ارتباط",
  "مقارنة",
];

const LONG_CUES = [
  "explain in detail",
  "detailed",
  "comprehensive",
  "deep dive",
  "research",
  "full context",
  "background",
  "why",
  "how does",
  "walk me through",
  "list all",
  "all the",
  "commentary",
  "tafsir",
  "tafseer",
  "context of revelation",
  "asbab",
  "أسباب النزول",
  "تفسير",
  "شرح مفصل",
];

function includesAny(query: string, cues: string[]): string | null {
  const lower = query.toLowerCase();
  return cues.find((cue) => lower.includes(cue)) ?? null;
}

/**
 * Deterministic, cheap query router. The model is not called here so routing
 * adds no latency and cannot hallucinate. Users can always override the mode.
 */
export function routeQuery(
  query: string,
  requested: RagRequestedMode = "auto",
): RouteDecision {
  if (requested !== "auto") {
    return {
      mode: requested,
      reason: `User selected ${requested} mode.`,
      confidence: 1,
    };
  }

  const trimmed = query.trim();
  const graphCue = includesAny(trimmed, GRAPH_CUES);
  if (graphCue) {
    return {
      mode: "graph",
      reason: `Graph cue detected (“${graphCue}”).`,
      confidence: 0.82,
    };
  }

  const longCue = includesAny(trimmed, LONG_CUES);
  const questionMarks = (trimmed.match(/\?/g) ?? []).length;
  if (longCue || trimmed.length > 220 || questionMarks > 1) {
    return {
      mode: "long",
      reason: longCue
        ? `Long-form cue detected (“${longCue}”).`
        : trimmed.length > 220
          ? "Long, multi-clause question."
          : "Multiple questions detected.",
      confidence: longCue ? 0.78 : 0.66,
    };
  }

  return {
    mode: "light",
    reason: "Short, direct question — fast passage retrieval is sufficient.",
    confidence: 0.72,
  };
}
