import { Router, type IRouter, type Request, type Response } from "express";
import {
  AI_DISCLAIMER,
  answeringAvailable,
  embeddingsAvailable,
  getRagStats,
  ingestMany,
  retrieve,
  streamRagAnswer,
  type RagRequestedMode,
  type RagSourceType,
} from "@workspace/rag";

/**
 * n8n automation endpoints.
 *
 * These are deliberately boring HTTP + JSON endpoints so they can be called by
 * an n8n "HTTP Request" node without custom code. See docs/n8n/ for workflows.
 *
 * Auth:
 *  - `/automation/n8n/ask` is public and read-only.
 *  - every other route requires `x-rag-admin-token` (RAG_ADMIN_TOKEN).
 */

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

function adminTokenValid(req: Request): { ok: boolean; reason?: string } {
  const expected = process.env.RAG_ADMIN_TOKEN;
  if (!expected) {
    return {
      ok: false,
      reason:
        "RAG_ADMIN_TOKEN is not configured. Set it in the API environment before enabling n8n writes.",
    };
  }
  const supplied =
    req.get("x-rag-admin-token") ??
    req.get("authorization")?.replace(/^Bearer\s+/i, "") ??
    "";
  if (!supplied) return { ok: false, reason: "Missing admin token." };
  if (supplied.length !== expected.length) return { ok: false, reason: "Invalid admin token." };
  // Constant-time-ish compare without importing crypto twice.
  let mismatch = 0;
  for (let i = 0; i < expected.length; i += 1) {
    mismatch |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  }
  return mismatch === 0 ? { ok: true } : { ok: false, reason: "Invalid admin token." };
}

function requireAdmin(req: Request, res: Response): boolean {
  const auth = adminTokenValid(req);
  if (!auth.ok) {
    res.status(auth.reason?.startsWith("RAG_ADMIN_TOKEN") ? 503 : 401).json({
      error: auth.reason ?? "Unauthorized",
    });
    return false;
  }
  return true;
}

router.get("/automation/n8n/health", async (_req, res) => {
  const stats = await getRagStats();
  res.status(stats.ready ? 200 : 503).json({
    ok: stats.ready,
    service: "al-muhandis-rag",
    modes: VALID_MODES,
    answeringAvailable: answeringAvailable(),
    embeddingsAvailable: embeddingsAvailable(),
    stats,
    disclaimer: AI_DISCLAIMER,
  });
});

/** One-shot, non-streaming answer for n8n workflows. */
router.post("/automation/n8n/ask", async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as {
    query?: unknown;
    mode?: unknown;
    includeContext?: unknown;
  };
  const query = typeof body.query === "string" ? body.query.trim() : "";
  if (!query) {
    res.status(400).json({ error: "`query` is required." });
    return;
  }
  const requested =
    typeof body.mode === "string"
      ? (body.mode.toLowerCase() as RagRequestedMode)
      : "auto";
  const mode: RagRequestedMode = VALID_MODES.includes(requested) ? requested : "auto";

  try {
    const retrieval = await retrieve(query, { mode });
    let answer = "";
    for await (const delta of streamRagAnswer({ query, retrieval })) answer += delta;
    res.json({
      query,
      answer,
      answerMode: answeringAvailable() ? "model" : "digest",
      mode: retrieval.mode,
      requestedMode: retrieval.requestedMode,
      reason: retrieval.reason,
      latencyMs: retrieval.latencyMs,
      degraded: retrieval.degraded,
      degradedReason: retrieval.degradedReason ?? null,
      citations: retrieval.citations,
      context: body.includeContext === true ? retrieval.context : undefined,
      queryLogId: retrieval.queryLogId ?? null,
      disclaimer: AI_DISCLAIMER,
    });
  } catch (error) {
    res.status(503).json({
      error: "RAG query failed.",
      detail: error instanceof Error ? error.message.slice(0, 400) : String(error),
    });
  }
});

/** Batch ingest from n8n (scrapers, translation sync, editorial review). */
router.post("/automation/n8n/ingest", async (req: Request, res: Response): Promise<void> => {
  if (!requireAdmin(req, res)) return;

  const body = (req.body ?? {}) as {
    documents?: unknown;
    force?: unknown;
    buildEdges?: unknown;
  };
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
    if (!raw || typeof raw !== "object") {
      rejected.push({ index, error: "Document must be an object." });
      return;
    }
    const item = raw as Record<string, unknown>;
    const sourceType = item.sourceType as RagSourceType;
    if (!VALID_SOURCES.includes(sourceType)) {
      rejected.push({ index, error: `Invalid sourceType. Use: ${VALID_SOURCES.join(", ")}.` });
      return;
    }
    if (
      typeof item.sourceId !== "string" ||
      typeof item.title !== "string" ||
      typeof item.text !== "string" ||
      !item.sourceId.trim() ||
      !item.title.trim() ||
      !item.text.trim()
    ) {
      rejected.push({ index, error: "`sourceId`, `title`, and `text` are required strings." });
      return;
    }
    documents.push({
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
    });
  });

  const { results, failures } = await ingestMany(documents, {
    force: body.force === true,
    concurrency: 4,
  });

  res.status(rejected.length > 0 || failures.length > 0 ? 207 : 200).json({
    accepted: documents.length,
    rejected,
    results,
    failures,
    stats: await getRagStats(),
  });
});

export default router;
