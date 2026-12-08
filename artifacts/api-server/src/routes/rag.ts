import { createHash, timingSafeEqual } from "node:crypto";
import { Router, type IRouter, type Request, type Response } from "express";
import { pool } from "@workspace/db";
import {
  AI_DISCLAIMER,
  RAG_MODES,
  answeringAvailable,
  backfillEmbeddings,
  buildCrossSourceEdges,
  citationRef,
  embeddingColumn,
  embeddingsAvailable,
  getGraphNeighbourhood,
  getRagStats,
  ingestMany,
  retrieve,
  streamRagAnswer,
  type RagRequestedMode,
  type RagSourceType,
} from "@workspace/rag";

const router: IRouter = Router();

const VALID_MODES: RagRequestedMode[] = ["auto", "light", "long", "graph"];
const VALID_SOURCES: RagSourceType[] = [
  "quran",
  "tafsir",
  "hadith",
  "hadeethenc",
  "islamhouse",
  "entity-topic",
  "entity-narrator",
  "note",
];

function normalizeMode(value: unknown): RagRequestedMode | null {
  if (typeof value !== "string") return "auto";
  const mode = value.toLowerCase() as RagRequestedMode;
  return VALID_MODES.includes(mode) ? mode : null;
}

function adminAuthorized(req: Request): { ok: boolean; reason?: string } {
  const expected = process.env.RAG_ADMIN_TOKEN;
  if (!expected) {
    return {
      ok: false,
      reason:
        "RAG_ADMIN_TOKEN is not configured on the server. Set it to enable ingest and graph maintenance endpoints.",
    };
  }
  const header = req.get("x-rag-admin-token") ?? "";
  const bearer = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
  const supplied = header || bearer;
  if (!supplied) return { ok: false, reason: "Missing admin token." };

  const expectedBuf = Buffer.from(expected);
  const suppliedBuf = Buffer.from(supplied);
  if (expectedBuf.length !== suppliedBuf.length) {
    return { ok: false, reason: "Invalid admin token." };
  }
  return timingSafeEqual(expectedBuf, suppliedBuf)
    ? { ok: true }
    : { ok: false, reason: "Invalid admin token." };
}

function requireAdmin(req: Request, res: Response): boolean {
  const auth = adminAuthorized(req);
  if (!auth.ok) {
    res.status(auth.reason?.startsWith("RAG_ADMIN_TOKEN") ? 503 : 401).json({
      error: auth.reason ?? "Unauthorized",
    });
    return false;
  }
  return true;
}

/**
 * Maintenance authorisation for the embedding backfill.
 *
 * Prefers the long-lived `RAG_ADMIN_TOKEN`. When that env var is absent (the
 * current production project is managed outside this repository's Vercel
 * scope), a short-lived token stored as a SHA-256 hash in
 * `rag_maintenance_tokens` is accepted. The token only unlocks the backfill
 * endpoint, never ingest/edge maintenance, and can be revoked in one SQL
 * statement. See docs/RAG.md.
 */
async function maintenanceAuthorized(req: Request): Promise<boolean> {
  const envToken = process.env.RAG_ADMIN_TOKEN;
  if (envToken) {
    const header = req.get("x-rag-admin-token") ?? "";
    const bearer = req.get("authorization")?.replace(/^Bearer\s+/i, "") ?? "";
    const supplied = header || bearer;
    if (!supplied) return false;
    const a = Buffer.from(envToken);
    const b = Buffer.from(supplied);
    return a.length === b.length && timingSafeEqual(a, b);
  }

  const supplied =
    req.get("x-rag-admin-token") ??
    req.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!supplied) return false;
  const hash = createHash("sha256").update(supplied).digest("hex");
  try {
    const result = await pool.query(
      `SELECT 1
         FROM rag_maintenance_tokens
        WHERE token_hash = $1
          AND revoked_at IS NULL
          AND (expires_at IS NULL OR expires_at > now())
        LIMIT 1`,
      [hash],
    );
    return result.rowCount === 1;
  } catch {
    return false;
  }
}

async function requireMaintenance(req: Request, res: Response): Promise<boolean> {
  if (await maintenanceAuthorized(req)) return true;
  res.status(401).json({
    error:
      "Unauthorized. Set RAG_ADMIN_TOKEN or add a valid rag_maintenance_tokens row.",
  });
  return false;
}

/* -------------------------------------------------------------------------- */
/*                                  Metadata                                  */
/* -------------------------------------------------------------------------- */

router.get("/rag/modes", (_req, res) => {
  res.json({
    modes: RAG_MODES,
    disclaimer: AI_DISCLAIMER,
    answeringAvailable: answeringAvailable(),
    embeddingsAvailable: embeddingsAvailable(),
  });
});

router.get("/rag/stats", async (_req, res) => {
  const stats = await getRagStats();
  res.status(stats.ready ? 200 : 503).json(stats);
});

/* -------------------------------------------------------------------------- */
/*                                   Query                                    */
/* -------------------------------------------------------------------------- */

interface QueryBody {
  query?: unknown;
  mode?: unknown;
  limit?: unknown;
  maxDepth?: unknown;
  history?: unknown;
  stream?: unknown;
}

function parseHistory(value: unknown): Array<{ role: string; content: string }> {
  if (!Array.isArray(value)) return [];
  return value
    .filter(
      (item): item is { role: string; content: string } =>
        Boolean(item) &&
        typeof item === "object" &&
        typeof (item as { content?: unknown }).content === "string",
    )
    .slice(-8);
}

router.post("/rag/query", async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as QueryBody;
  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) {
    res.status(400).json({ error: "A non-empty `query` string is required." });
    return;
  }
  if (query.length > 2000) {
    res.status(400).json({ error: "Query is too long (max 2000 characters)." });
    return;
  }

  const mode = normalizeMode(body.mode);
  if (!mode) {
    res.status(400).json({
      error: `Unknown mode. Use one of: ${VALID_MODES.join(", ")}.`,
    });
    return;
  }

  const limit = typeof body.limit === "number" ? body.limit : undefined;
  const maxDepth = typeof body.maxDepth === "number" ? body.maxDepth : undefined;
  const history = parseHistory(body.history);
  const stream = body.stream !== false;

  let retrieval;
  try {
    retrieval = await retrieve(query, { mode, limit, maxDepth });
  } catch (error) {
    res.status(503).json({
      error: "Retrieval is unavailable. Check DATABASE_URL and the RAG schema migration.",
      detail: error instanceof Error ? error.message.slice(0, 400) : String(error),
    });
    return;
  }

  const meta = {
    mode: retrieval.mode,
    requestedMode: retrieval.requestedMode,
    reason: retrieval.reason,
    confidence: retrieval.confidence,
    latencyMs: retrieval.latencyMs,
    degraded: retrieval.degraded,
    degradedReason: retrieval.degradedReason ?? null,
    citations: retrieval.citations,
    queryLogId: retrieval.queryLogId ?? null,
    disclaimer: AI_DISCLAIMER,
  };

  if (!stream) {
    let answer = "";
    for await (const delta of streamRagAnswer({ query, retrieval, history })) {
      answer += delta;
    }
    res.json({ ...meta, answer, answerMode: answeringAvailable() ? "model" : "digest" });
    return;
  }

  res.setHeader("Content-Type", "text/event-stream");
  res.setHeader("Cache-Control", "no-cache, no-transform");
  res.setHeader("Connection", "keep-alive");
  res.setHeader("X-Accel-Buffering", "no");

  let aborted = false;
  req.on("close", () => {
    aborted = true;
  });

  const send = (event: string, data: unknown) => {
    if (aborted) return;
    res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
  };

  send("meta", meta);

  try {
    for await (const delta of streamRagAnswer({ query, retrieval, history })) {
      if (aborted) break;
      send("delta", { content: delta });
    }
    send("citations", { citations: retrieval.citations });
    send("done", {
      done: true,
      mode: retrieval.mode,
      latencyMs: retrieval.latencyMs,
      degraded: retrieval.degraded,
      queryLogId: retrieval.queryLogId ?? null,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (error) {
    send("error", {
      error: error instanceof Error ? error.message : "RAG answer failed.",
    });
  } finally {
    res.end();
  }
});

/* -------------------------------------------------------------------------- */
/*                                  Feedback                                  */
/* -------------------------------------------------------------------------- */

router.post("/rag/feedback", async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as {
    queryLogId?: unknown;
    rating?: unknown;
    comment?: unknown;
  };
  const rating = typeof body.rating === "number" ? Math.trunc(body.rating) : NaN;
  if (!Number.isFinite(rating) || rating < -1 || rating > 5) {
    res.status(400).json({ error: "`rating` must be an integer between -1 and 5." });
    return;
  }
  const queryLogId =
    typeof body.queryLogId === "number" && Number.isFinite(body.queryLogId)
      ? Math.trunc(body.queryLogId)
      : null;
  const comment = typeof body.comment === "string" ? body.comment.slice(0, 1000) : "";

  try {
    const result = await pool.query<{
      id: number;
      queryLogId: number | null;
      rating: number;
      comment: string;
      createdAt: string;
    }>(
      `INSERT INTO rag_feedback (query_log_id, rating, comment)
       VALUES ($1, $2, $3)
       RETURNING id, query_log_id AS "queryLogId", rating, comment, created_at AS "createdAt"`,
      [queryLogId, rating, comment],
    );
    res.status(201).json({ feedback: result.rows[0] });
  } catch (error) {
    res.status(503).json({
      error: "Feedback could not be stored.",
      detail: error instanceof Error ? error.message.slice(0, 300) : String(error),
    });
  }
});

router.get("/rag/queries", async (req: Request, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 200);
  try {
    const result = await pool.query(
      `SELECT id, query, mode, route_reason AS "routeReason", latency_ms AS "latencyMs",
              result_count AS "resultCount", degraded, created_at AS "createdAt"
         FROM rag_query_log
        ORDER BY id DESC
        LIMIT $1`,
      [limit],
    );
    res.json({ queries: result.rows });
  } catch (error) {
    res.status(503).json({
      error: "Query telemetry is unavailable.",
      detail: error instanceof Error ? error.message.slice(0, 300) : String(error),
    });
  }
});

/* -------------------------------------------------------------------------- */
/*                                  Graph                                     */
/* -------------------------------------------------------------------------- */

router.get("/rag/graph/:chunkId", async (req: Request, res: Response): Promise<void> => {
  const chunkId = Number(req.params.chunkId);
  if (!Number.isInteger(chunkId) || chunkId <= 0) {
    res.status(400).json({ error: "Invalid chunk id." });
    return;
  }
  const depth = Math.min(Math.max(Number(req.query.depth) || 1, 1), 3);
  try {
    const graph = await getGraphNeighbourhood(chunkId, depth);
    res.json(graph);
  } catch (error) {
    res.status(503).json({
      error: "Graph lookup is unavailable.",
      detail: error instanceof Error ? error.message.slice(0, 300) : String(error),
    });
  }
});

/* -------------------------------------------------------------------------- */
/*                                  Ingest                                    */
/* -------------------------------------------------------------------------- */

function normalizeDocument(raw: unknown): {
  document?: {
    sourceType: RagSourceType;
    sourceId: string;
    title: string;
    text: string;
    arabic?: string;
    language?: string;
    metadata?: Record<string, unknown>;
  };
  error?: string;
} {
  if (!raw || typeof raw !== "object") return { error: "Document must be an object." };
  const item = raw as Record<string, unknown>;
  const sourceType = item.sourceType as RagSourceType;
  if (!VALID_SOURCES.includes(sourceType)) {
    return { error: `Invalid sourceType. Use one of: ${VALID_SOURCES.join(", ")}.` };
  }
  if (typeof item.sourceId !== "string" || !item.sourceId.trim()) {
    return { error: "`sourceId` must be a non-empty string." };
  }
  if (typeof item.title !== "string" || !item.title.trim()) {
    return { error: "`title` must be a non-empty string." };
  }
  if (typeof item.text !== "string" || !item.text.trim()) {
    return { error: "`text` must be a non-empty string." };
  }
  return {
    document: {
      sourceType,
      sourceId: item.sourceId.slice(0, 300),
      title: item.title.slice(0, 500),
      text: item.text,
      arabic: typeof item.arabic === "string" ? item.arabic : undefined,
      language: typeof item.language === "string" ? item.language : "en",
      metadata:
        item.metadata && typeof item.metadata === "object"
          ? (item.metadata as Record<string, unknown>)
          : {},
    },
  };
}

router.get("/rag/backfill/status", async (_req: Request, res: Response): Promise<void> => {
  try {
    const [column, stats] = await Promise.all([embeddingColumn(), getRagStats()]);
    res.json({
      column,
      chunks: stats.chunks,
      embeddings: stats.embeddings,
      remaining: Math.max(stats.chunks - stats.embeddings, 0),
      embeddingsAvailable: stats.embeddingsAvailable,
    });
  } catch (error) {
    res.status(503).json({
      error: "Backfill status is unavailable.",
      detail: error instanceof Error ? error.message.slice(0, 300) : String(error),
    });
  }
});

router.post("/rag/backfill", async (req: Request, res: Response): Promise<void> => {
  if (!(await requireMaintenance(req, res))) return;

  const body = (req.body ?? {}) as { limit?: unknown; sourceType?: unknown };
  const limit = Number(body.limit ?? 64);
  const sourceType =
    typeof body.sourceType === "string" && body.sourceType.trim()
      ? body.sourceType.trim()
      : undefined;

  try {
    const result = await backfillEmbeddings({ limit, sourceType });
    res.status(result.busy ? 409 : 200).json(result);
  } catch (error) {
    res.status(503).json({
      error: "Embedding backfill failed.",
      detail: error instanceof Error ? error.message.slice(0, 400) : String(error),
    });
  }
});

router.post("/rag/ingest", async (req: Request, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;

  const body = (req.body ?? {}) as { documents?: unknown; force?: unknown };
  if (!Array.isArray(body.documents) || body.documents.length === 0) {
    res.status(400).json({ error: "`documents` must be a non-empty array." });
    return;
  }
  if (body.documents.length > 500) {
    res.status(413).json({ error: "Send at most 500 documents per request." });
    return;
  }

  const documents: Array<{
    sourceType: RagSourceType;
    sourceId: string;
    title: string;
    text: string;
    arabic?: string;
    language?: string;
    metadata?: Record<string, unknown>;
  }> = [];
  const rejected: Array<{ index: number; error: string }> = [];
  body.documents.forEach((raw, index) => {
    const parsed = normalizeDocument(raw);
    if (parsed.document) documents.push(parsed.document);
    else rejected.push({ index, error: parsed.error ?? "Invalid document." });
  });

  const { results, failures } = await ingestMany(documents, {
    force: body.force === true,
    concurrency: 4,
  });

  res.status(rejected.length > 0 ? 207 : 200).json({
    accepted: documents.length,
    rejected,
    results,
    failures,
    stats: await getRagStats(),
  });
});

router.post("/rag/edges", async (req: Request, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;
  try {
    const created = await buildCrossSourceEdges();
    res.json({ ...created, stats: await getRagStats() });
  } catch (error) {
    res.status(503).json({
      error: "Edge build failed.",
      detail: error instanceof Error ? error.message.slice(0, 400) : String(error),
    });
  }
});

/* -------------------------------------------------------------------------- */
/*                         Citation helper (debugging)                        */
/* -------------------------------------------------------------------------- */

router.get("/rag/citation/:chunkId", async (req: Request, res: Response): Promise<void> => {
  const chunkId = Number(req.params.chunkId);
  if (!Number.isInteger(chunkId) || chunkId <= 0) {
    res.status(400).json({ error: "Invalid chunk id." });
    return;
  }
  try {
    const result = await pool.query(
      `SELECT c.id, c.document_id AS "documentId", c.parent_id AS "parentId",
              c.chunk_index AS "chunkIndex", c.metadata,
              d.source_type AS "sourceType", d.source_id AS "sourceId", d.title
         FROM rag_chunks c
         JOIN rag_documents d ON d.id = c.document_id
        WHERE c.id = $1`,
      [chunkId],
    );
    const row = result.rows[0] as
      | {
          id: number;
          documentId: number;
          parentId: number | null;
          chunkIndex: number;
          metadata: Record<string, unknown>;
          sourceType: string;
          sourceId: string;
          title: string;
        }
      | undefined;
    if (!row) {
      res.status(404).json({ error: "Chunk not found." });
      return;
    }
    res.json({
      chunk: row,
      ref: citationRef({
        id: row.id,
        documentId: row.documentId,
        parentId: row.parentId,
        role: "child",
        chunkIndex: row.chunkIndex,
        content: "",
        contentArabic: "",
        searchText: "",
        tokenCount: 0,
        metadata: row.metadata ?? {},
        sourceType: row.sourceType,
        sourceId: row.sourceId,
        title: row.title,
        score: 0,
        vectorScore: 0,
        lexicalScore: 0,
      }),
    });
  } catch (error) {
    res.status(503).json({
      error: "Citation lookup is unavailable.",
      detail: error instanceof Error ? error.message.slice(0, 300) : String(error),
    });
  }
});

export default router;
