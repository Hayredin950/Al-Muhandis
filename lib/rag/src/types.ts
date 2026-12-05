export type RagMode = "light" | "long" | "graph";
export type RagRequestedMode = RagMode | "auto";
export type RagRole = "parent" | "child";

export type RagSourceType =
  | "quran"
  | "tafsir"
  | "hadith"
  | "hadeethenc"
  | "islamhouse"
  | "entity-topic"
  | "entity-narrator"
  | "note";

export const AI_DISCLAIMER =
  "AI-assisted answer. Not a fatwa. Verify with the cited sources.";

export const RAG_MODES: Array<{
  id: RagMode;
  label: string;
  description: string;
  latency: string;
}> = [
  {
    id: "light",
    label: "Light",
    description:
      "Fast passage retrieval for direct questions. Best for lookups such as “What does the Quran say about patience?”",
    latency: "fast",
  },
  {
    id: "long",
    label: "Long",
    description:
      "Small-to-big retrieval that expands each hit with its parent passage and neighbours. Best for explanations and multi-part questions.",
    latency: "balanced",
  },
  {
    id: "graph",
    label: "Graph",
    description:
      "Walks the knowledge graph — ayah ↔ hadith ↔ tafsir ↔ topic ↔ narrator — to surface connected evidence. Best for “how are these related?” questions.",
    latency: "thorough",
  },
];

export interface RagDocumentInput {
  sourceType: RagSourceType;
  sourceId: string;
  title: string;
  language?: string;
  text: string;
  arabic?: string;
  metadata?: Record<string, unknown>;
  chunking?: "ayah" | "hadith" | "section" | "entity" | "auto";
}

export interface RagChunkHit {
  id: number;
  documentId: number;
  parentId: number | null;
  role: RagRole;
  chunkIndex: number;
  content: string;
  contentArabic: string;
  searchText: string;
  tokenCount: number;
  metadata: Record<string, unknown>;
  sourceType: string;
  sourceId: string;
  title: string;
  score: number;
  vectorScore: number;
  lexicalScore: number;
  graphDepth?: number;
}

export interface RagCitation {
  ref: string;
  sourceType: string;
  sourceId: string;
  title: string;
  snippet: string;
  url?: string;
  grade?: string;
}

export interface RagRetrieval {
  mode: RagMode;
  requestedMode: RagRequestedMode;
  reason: string;
  confidence: number;
  chunks: RagChunkHit[];
  citations: RagCitation[];
  context: string;
  latencyMs: number;
  degraded: boolean;
  degradedReason?: string;
  queryLogId?: number;
}

export interface RetrieveOptions {
  mode?: RagRequestedMode;
  limit?: number;
  maxDepth?: number;
  useCache?: boolean;
}

export interface IngestResult {
  sourceType: string;
  sourceId: string;
  documentId: number;
  chunks: number;
  skipped: boolean;
  embedded: boolean;
}

export interface RagStats {
  ready: boolean;
  documents: number;
  chunks: number;
  edges: number;
  embeddings: number;
  bySource: Array<{ sourceType: string; count: number }>;
  embeddingsAvailable: boolean;
}
