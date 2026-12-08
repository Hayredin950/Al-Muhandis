import { pool } from "@workspace/db";
import {
  escapeLike,
  normalizeSearchText,
  truncate,
} from "./arabic";
import { embedQuery, embeddingsAvailable, getEmbeddingDim, vectorLiteral } from "./embeddings";
import { routeQuery } from "./router";
import type {
  RagChunkHit,
  RagCitation,
  RagMode,
  RagRequestedMode,
  RagRetrieval,
} from "./types";

const RRF_K = 60;
const MAX_PER_DOCUMENT = 3;
const RETRIEVAL_CACHE_TTL_MS = 10 * 60 * 1000;
const RETRIEVAL_CACHE_MAX = 200;

const CONTEXT_BUDGET: Record<RagMode, number> = {
  light: 9_000,
  long: 22_000,
  graph: 18_000,
};

interface RawRow {
  id: number;
  document_id: number;
  parent_id: number | null;
  role: string;
  chunk_index: number;
  content: string;
  content_arabic: string;
  search_text: string;
  token_count: number;
  metadata: Record<string, unknown> | null;
  source_type: string;
  source_id: string;
  title: string;
  vector_score?: number | string | null;
  lexical_score?: number | string | null;
  depth?: number | string | null;
  path_weight?: number | string | null;
}

interface ScoredRow {
  row: RawRow;
  score: number;
  vectorScore: number;
  lexicalScore: number;
}

interface CacheEntry {
  value: RagRetrieval;
  expiresAt: number;
}

const retrievalCache = new Map<string, CacheEntry>();

class StageError extends Error {
  constructor(
    public stage: string,
    message: string,
  ) {
    super(message);
    this.name = "StageError";
  }
}

function numeric(value: number | string | null | undefined): number {
  if (typeof value === "number") return value;
  if (typeof value === "string") return Number(value) || 0;
  return 0;
}

function toHit(row: RawRow, score: number, vectorScore: number, lexicalScore: number): RagChunkHit {
  return {
    id: row.id,
    documentId: row.document_id,
    parentId: row.parent_id,
    role: row.role === "parent" ? "parent" : "child",
    chunkIndex: row.chunk_index,
    content: row.content,
    contentArabic: row.content_arabic ?? "",
    searchText: row.search_text,
    tokenCount: row.token_count,
    metadata: row.metadata ?? {},
    sourceType: row.source_type,
    sourceId: row.source_id,
    title: row.title,
    score,
    vectorScore,
    lexicalScore,
    graphDepth: row.depth == null ? undefined : numeric(row.depth),
  };
}

async function vectorSearch(
  query: string,
  limit: number,
): Promise<{ rows: RawRow[]; degradedReason?: string }> {
  if (!embeddingsAvailable()) {
    return {
      rows: [],
      degradedReason: "Embeddings are not configured; using lexical retrieval only.",
    };
  }
  const vector = await embedQuery(query);
  if (!vector) {
    return {
      rows: [],
      degradedReason: "Query embedding failed; using lexical retrieval only.",
    };
  }

  try {
    const result = await pool.query(
      `SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
              c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
              d.source_type, d.source_id, d.title,
              1 - (c.embedding <=> $1::halfvec(${getEmbeddingDim()})) AS vector_score,
              0::real AS lexical_score
         FROM rag_chunks c
         JOIN rag_documents d ON d.id = c.document_id
        WHERE c.role = 'child' AND c.embedding IS NOT NULL
        ORDER BY c.embedding <=> $1::halfvec(${getEmbeddingDim()})
        LIMIT $2`,
      [vectorLiteral(vector), limit],
    );
    return { rows: result.rows as RawRow[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      rows: [],
      degradedReason: `Vector search unavailable (${message.slice(0, 140)}); using lexical retrieval.`,
    };
  }
}

async function lexicalSearch(
  query: string,
  limit: number,
): Promise<{ rows: RawRow[]; degradedReason?: string }> {
  const normalized = normalizeSearchText(query);
  if (!normalized) return { rows: [] };

  try {
    const result = await pool.query(
      `WITH tsq AS (SELECT websearch_to_tsquery('simple', $1) AS q)
       SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
              c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
              d.source_type, d.source_id, d.title,
              0::real AS vector_score,
              ts_rank_cd(to_tsvector('simple', c.search_text), tsq.q) AS lexical_score
         FROM rag_chunks c
         JOIN rag_documents d ON d.id = c.document_id
         CROSS JOIN tsq
        WHERE c.role = 'child'
          AND to_tsvector('simple', c.search_text) @@ tsq.q
        ORDER BY lexical_score DESC
        LIMIT $2`,
      [normalized, limit],
    );
    if (result.rows.length > 0) return { rows: result.rows as RawRow[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    // Fall through to ILIKE.
    void message;
  }

  try {
    const tokens = normalized.split(" ").slice(0, 4).map(escapeLike);
    if (tokens.length === 0) return { rows: [] };
    const patterns = tokens.map((token) => `%${token}%`);
    const result = await pool.query(
      `SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
              c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
              d.source_type, d.source_id, d.title,
              0::real AS vector_score,
              0.25::real AS lexical_score
         FROM rag_chunks c
         JOIN rag_documents d ON d.id = c.document_id
        WHERE c.role = 'child'
          AND c.search_text ILIKE ANY($1::text[])
        LIMIT $2`,
      [patterns, limit],
    );
    return { rows: result.rows as RawRow[] };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new StageError("lexical", message);
  }
}

function fuseRows(
  vectorRows: RawRow[],
  lexicalRows: RawRow[],
  limit: number,
): ScoredRow[] {
  const merged = new Map<
    number,
    { row: RawRow; score: number; vectorScore: number; lexicalScore: number }
  >();

  const add = (row: RawRow, rank: number, weight: number, kind: "vector" | "lexical") => {
    const current = merged.get(row.id) ?? {
      row,
      score: 0,
      vectorScore: numeric(row.vector_score),
      lexicalScore: numeric(row.lexical_score),
    };
    current.score += weight / (RRF_K + rank + 1);
    if (kind === "vector") current.vectorScore = Math.max(current.vectorScore, numeric(row.vector_score));
    else current.lexicalScore = Math.max(current.lexicalScore, numeric(row.lexical_score));
    merged.set(row.id, current);
  };

  vectorRows.forEach((row, index) => add(row, index, 0.62, "vector"));
  lexicalRows.forEach((row, index) => add(row, index, 0.38, "lexical"));

  // Small relevance floor from the raw cosine similarity helps when one list
  // is empty and RRF alone gives every hit the same rank-based score.
  for (const item of merged.values()) {
    item.score += Math.max(0, item.vectorScore) * 0.15;
    item.score += Math.min(1, item.lexicalScore) * 0.05;
  }

  const sorted = [...merged.values()].sort((a, b) => b.score - a.score);
  const perDocument = new Map<number, number>();
  const diversified: ScoredRow[] = [];

  for (const item of sorted) {
    const used = perDocument.get(item.row.document_id) ?? 0;
    if (used >= MAX_PER_DOCUMENT) continue;
    perDocument.set(item.row.document_id, used + 1);
    diversified.push(item);
    if (diversified.length >= limit) break;
  }

  return diversified;
}

async function hydrateParentsAndNeighbours(
  hits: RagChunkHit[],
  limit: number,
): Promise<RagChunkHit[]> {
  const parentIds = [...new Set(hits.map((hit) => hit.parentId).filter((id): id is number => typeof id === "number"))];
  const documentIds = [...new Set(hits.map((hit) => hit.documentId))];

  const extra: RagChunkHit[] = [];

  if (parentIds.length > 0) {
    try {
      const result = await pool.query(
        `SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
                c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
                d.source_type, d.source_id, d.title,
                0::real AS vector_score, 0::real AS lexical_score
           FROM rag_chunks c
           JOIN rag_documents d ON d.id = c.document_id
          WHERE c.id = ANY($1::int[])`,
        [parentIds],
      );
      for (const row of result.rows as RawRow[]) {
        extra.push(toHit(row, 0.35, 0, 0));
      }
    } catch {
      // Parent expansion is best-effort.
    }
  }

  if (documentIds.length > 0) {
    try {
      const indexes = hits.map((hit) => hit.chunkIndex);
      const docIds = hits.map((hit) => hit.documentId);
      const result = await pool.query(
        `SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
                c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
                d.source_type, d.source_id, d.title,
                0::real AS vector_score, 0::real AS lexical_score
           FROM rag_chunks c
           JOIN rag_documents d ON d.id = c.document_id
          WHERE c.role = 'child'
            AND EXISTS (
              SELECT 1
                FROM unnest($1::int[], $2::int[]) AS seed(doc_id, idx)
               WHERE seed.doc_id = c.document_id
                 AND c.chunk_index BETWEEN seed.idx - 1 AND seed.idx + 1
            )
          LIMIT $3`,
        [docIds, indexes, limit],
      );
      for (const row of result.rows as RawRow[]) {
        extra.push(toHit(row, 0.2, 0, 0));
      }
    } catch {
      // Neighbour expansion is best-effort.
    }
  }

  const byId = new Map<number, RagChunkHit>();
  for (const hit of [...hits, ...extra]) {
    const current = byId.get(hit.id);
    if (!current || current.score < hit.score) byId.set(hit.id, hit);
  }
  return [...byId.values()].sort((a, b) => b.score - a.score);
}

async function graphExpand(
  seeds: RagChunkHit[],
  limit: number,
  maxDepth: number,
): Promise<{ hits: RagChunkHit[]; degradedReason?: string }> {
  if (seeds.length === 0) return { hits: [] };
  try {
    const result = await pool.query(
      `WITH RECURSIVE walk AS (
         SELECT c.id AS chunk_id, 0 AS depth, 1.0::real AS path_weight
           FROM rag_chunks c
          WHERE c.id = ANY($1::int[])
         UNION ALL
         SELECT CASE WHEN e.from_chunk_id = w.chunk_id THEN e.to_chunk_id ELSE e.from_chunk_id END,
                w.depth + 1,
                w.path_weight * e.weight
           FROM walk w
           JOIN rag_edges e
             ON e.from_chunk_id = w.chunk_id OR e.to_chunk_id = w.chunk_id
          WHERE w.depth < $2
            AND CASE WHEN e.from_chunk_id = w.chunk_id THEN e.to_chunk_id ELSE e.from_chunk_id END <> w.chunk_id
       )
       SELECT c.id, c.document_id, c.parent_id, c.role, c.chunk_index,
              c.content, c.content_arabic, c.search_text, c.token_count, c.metadata,
              d.source_type, d.source_id, d.title,
              0::real AS vector_score, 0::real AS lexical_score,
              MIN(w.depth) AS depth,
              MAX(w.path_weight) AS path_weight
         FROM walk w
         JOIN rag_chunks c ON c.id = w.chunk_id
         JOIN rag_documents d ON d.id = c.document_id
        GROUP BY c.id, d.id
        ORDER BY depth ASC, path_weight DESC
        LIMIT $3`,
      [seeds.map((seed) => seed.id), maxDepth, limit],
    );

    const seedScores = new Map(seeds.map((seed) => [seed.id, seed.score]));
    const hits = (result.rows as RawRow[]).map((row) => {
      const depth = numeric(row.depth);
      const pathWeight = numeric(row.path_weight);
      const graphScore = 0.55 / (1 + depth) + 0.45 * Math.max(0, Math.min(1, pathWeight));
      const seedScore = seedScores.get(row.id) ?? 0;
      return toHit(row, graphScore + seedScore * 0.5, 0, 0);
    });
    return { hits: hits.sort((a, b) => b.score - a.score).slice(0, limit) };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      hits: seeds,
      degradedReason: `Graph walk unavailable (${message.slice(0, 120)}); using hybrid retrieval.`,
    };
  }
}

export function citationRef(hit: RagChunkHit): string {
  const meta = hit.metadata;
  if (typeof meta.ref === "string" && meta.ref) return meta.ref;
  const surah = meta.surah;
  const ayah = meta.ayah;
  switch (hit.sourceType) {
    case "quran":
      return `Quran ${surah ?? "?"}:${ayah ?? "?"}`;
    case "tafsir":
      return `Tafsir As-Sa'di ${surah ?? "?"}:${ayah ?? "?"}`;
    case "hadith":
      return `${String(meta.collectionName ?? "Hadith")} #${String(meta.hadithNumber ?? "?")}`;
    case "hadeethenc":
      return `HadeethEnc #${String(meta.id ?? hit.sourceId.replace(/^hadeethenc:/, ""))}`;
    case "islamhouse":
      return `IslamHouse: ${hit.title}`;
    case "entity-topic":
      return `Topic: ${hit.title}`;
    case "entity-narrator":
      return `Narrator: ${hit.title}`;
    default:
      return hit.title;
  }
}

export function citationUrl(hit: RagChunkHit): string | undefined {
  const meta = hit.metadata;
  if (typeof meta.url === "string" && meta.url) return meta.url;
  const surah = meta.surah;
  const ayah = meta.ayah;
  switch (hit.sourceType) {
    case "quran":
    case "tafsir":
      return surah && ayah ? `/quran/${surah}/${ayah}` : "/quran";
    case "hadith":
      return meta.collectionId
        ? `/hadith/${String(meta.collectionId)}/${String(meta.hadithNumber ?? "")}`
        : "/hadith";
    case "hadeethenc":
      return `/hadith/hadeethenc/${String(meta.id ?? "")}`;
    case "islamhouse":
      return "/sources";
    default:
      return undefined;
  }
}

function formatContext(hits: RagChunkHit[], budget: number): string {
  const seen = new Set<string>();
  const blocks: string[] = [];
  let used = 0;

  for (const hit of hits) {
    const ref = citationRef(hit);
    const key = `${ref}:${hit.content.slice(0, 120)}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const meta = hit.metadata;
    const lines: string[] = [`[${ref}] ${hit.title}`];
    if (meta.grade) lines.push(`Grade: ${String(meta.grade)}`);
    if (meta.narrator) lines.push(`Narrator: ${String(meta.narrator)}`);
    if (meta.sourceName) {
      const version = meta.sourceVersion ? `, v${String(meta.sourceVersion)}` : "";
      lines.push(`Source: ${String(meta.sourceName)}${version}`);
    }
    if (hit.contentArabic) lines.push(`Arabic: ${hit.contentArabic}`);
    lines.push(`Text: ${hit.content}`);

    const block = lines.join("\n");
    if (used + block.length > budget) break;
    blocks.push(block);
    used += block.length + 2;
  }

  return blocks.join("\n\n");
}

function toCitations(hits: RagChunkHit[]): RagCitation[] {
  const seen = new Set<string>();
  const citations: RagCitation[] = [];
  for (const hit of hits) {
    const ref = citationRef(hit);
    if (seen.has(ref)) continue;
    seen.add(ref);
    citations.push({
      ref,
      sourceType: hit.sourceType,
      sourceId: hit.sourceId,
      title: hit.title,
      snippet: truncate(hit.content.replace(/\s+/g, " ").trim(), 240),
      url: citationUrl(hit),
      grade: typeof hit.metadata.grade === "string" ? hit.metadata.grade : undefined,
    });
    if (citations.length >= 14) break;
  }
  return citations;
}

async function logQuery(
  query: string,
  mode: RagMode,
  reason: string,
  latencyMs: number,
  resultCount: number,
  degraded: boolean,
): Promise<number | undefined> {
  try {
    const result = await pool.query(
      `INSERT INTO rag_query_log
         (query, mode, route_reason, latency_ms, result_count, degraded)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [query.slice(0, 1000), mode, reason.slice(0, 500), latencyMs, resultCount, degraded ? 1 : 0],
    );
    return (result.rows[0] as { id?: number } | undefined)?.id;
  } catch {
    return undefined;
  }
}

function modeLimit(mode: RagMode, override?: number): number {
  if (override && override > 0) return Math.min(override, 30);
  if (mode === "light") return 8;
  if (mode === "long") return 12;
  return 14;
}

/**
 * Retrieve grounded context for a query.
 *
 * - light: hybrid child-chunk retrieval.
 * - long: hybrid retrieval + parent passages + neighbouring chunks.
 * - graph: hybrid seeds + a bounded walk over the chunk knowledge graph.
 */
export async function retrieve(
  query: string,
  options: {
    mode?: RagRequestedMode;
    limit?: number;
    maxDepth?: number;
    useCache?: boolean;
  } = {},
): Promise<RagRetrieval> {
  const started = Date.now();
  const requestedMode: RagRequestedMode = options.mode ?? "auto";
  const decision = routeQuery(query, requestedMode);
  const limit = modeLimit(decision.mode, options.limit);
  const maxDepth = Math.min(Math.max(options.maxDepth ?? 2, 1), 3);
  const cacheKey = `${decision.mode}:${limit}:${maxDepth}:${normalizeSearchText(query)}`;

  if (options.useCache !== false) {
    const cached = retrievalCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      const latencyMs = Date.now() - started;
      const queryLogId = await logQuery(
        query,
        cached.value.mode,
        `${cached.value.reason} (cache hit)`,
        latencyMs,
        cached.value.chunks.length,
        cached.value.degraded,
      );
      return { ...cached.value, latencyMs, queryLogId };
    }
  }

  const degradedReasons: string[] = [];
  const searchLimit = decision.mode === "light" ? limit * 2 : limit * 3;

  const [vector, lexical] = await Promise.all([
    vectorSearch(query, searchLimit),
    lexicalSearch(query, searchLimit),
  ]);

  if (vector.degradedReason) degradedReasons.push(vector.degradedReason);
  if (lexical.degradedReason) degradedReasons.push(lexical.degradedReason);

  let scored = fuseRows(vector.rows, lexical.rows, searchLimit);
  let hits = scored.map((item) =>
    toHit(item.row, item.score, item.vectorScore, item.lexicalScore),
  );

  if (hits.length === 0) {
    degradedReasons.push("No lexical or vector matches were found.");
  }

  if (decision.mode === "long" && hits.length > 0) {
    hits = await hydrateParentsAndNeighbours(hits, limit * 4);
  } else if (decision.mode === "graph" && hits.length > 0) {
    const expanded = await graphExpand(hits.slice(0, Math.max(6, limit / 2)), limit * 3, maxDepth);
    if (expanded.degradedReason) degradedReasons.push(expanded.degradedReason);
    hits = expanded.hits.length > 0 ? expanded.hits : hits;
  }

  hits = hits.slice(0, limit * (decision.mode === "light" ? 1 : 3));
  const context = formatContext(hits, CONTEXT_BUDGET[decision.mode]);
  const latencyMs = Date.now() - started;
  const degraded = degradedReasons.length > 0;

  const retrieval: RagRetrieval = {
    mode: decision.mode,
    requestedMode,
    reason: decision.reason,
    confidence: decision.confidence,
    chunks: hits,
    citations: toCitations(hits),
    context,
    latencyMs,
    degraded,
    degradedReason: degradedReasons[0],
  };

  if (options.useCache !== false) {
    if (retrievalCache.size >= RETRIEVAL_CACHE_MAX) {
      const oldest = retrievalCache.keys().next().value;
      if (oldest) retrievalCache.delete(oldest);
    }
    retrievalCache.set(cacheKey, {
      value: retrieval,
      expiresAt: Date.now() + RETRIEVAL_CACHE_TTL_MS,
    });
  }

  const queryLogId = await logQuery(
    query,
    retrieval.mode,
    retrieval.reason,
    retrieval.latencyMs,
    retrieval.chunks.length,
    retrieval.degraded,
  );
  retrieval.queryLogId = queryLogId;

  return retrieval;
}
