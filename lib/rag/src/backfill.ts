import { randomUUID } from "node:crypto";
import { pool } from "@workspace/db";
import {
  embedTexts,
  embeddingsAvailable,
  getEmbeddingDim,
  getEmbeddingModel,
  vectorLiteral,
} from "./embeddings";

/**
 * Incremental embedding backfill.
 *
 * The production server owns the provider key, so the backfill runs inside the
 * API process in small, resumable batches rather than requiring the key on the
 * operator's machine. Each call embeds at most `limit` child chunks whose
 * `embedding` is still NULL, so a timeout never loses completed work.
 *
 * Concurrency safety uses an expiring lease row, not a Postgres advisory lock.
 * Advisory locks are session-scoped, and a serverless instance can be frozen
 * or reused in ways that strand the lock for hours; a lease with `locked_until`
 * always frees itself, and takeover after the lease expires is safe because
 * re-embedding a chunk is idempotent.
 */
export interface BackfillOptions {
  limit?: number;
  sourceType?: string;
}

export interface BackfillResult {
  processed: number;
  embedded: number;
  remaining: number;
  total: number;
  dimension: number;
  model: string;
  busy?: boolean;
  reason?: string;
}

const MAX_BATCH = 256;
// A batch of 256 chunks is a few provider calls; two minutes leaves ample
// margin while keeping a crashed worker from blocking for long.
const LEASE_SECONDS = 120;

export interface EmbeddingColumnInfo {
  type: string;
  dimension: number | null;
}

let leaseReady = false;

async function ensureLeaseTable(): Promise<void> {
  if (leaseReady) return;
  await pool.query(
    `CREATE TABLE IF NOT EXISTS rag_backfill_lease (
       id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
       holder text,
       locked_until timestamptz NOT NULL DEFAULT '-infinity'
     )`,
  );
  await pool.query(
    `INSERT INTO rag_backfill_lease (id) VALUES (1) ON CONFLICT (id) DO NOTHING`,
  );
  leaseReady = true;
}

async function acquireLease(holder: string): Promise<boolean> {
  await ensureLeaseTable();
  const result = await pool.query(
    `UPDATE rag_backfill_lease
        SET holder = $1,
            locked_until = now() + make_interval(secs => $2)
      WHERE id = 1
        AND locked_until < now()
      RETURNING holder`,
    [holder, LEASE_SECONDS],
  );
  return result.rowCount === 1;
}

async function releaseLease(holder: string): Promise<void> {
  await pool
    .query(
      `UPDATE rag_backfill_lease
          SET holder = NULL,
              locked_until = '-infinity'
        WHERE id = 1 AND holder = $1`,
      [holder],
    )
    .catch(() => undefined);
}

export async function embeddingColumn(): Promise<EmbeddingColumnInfo> {
  const result = await pool.query<{ type: string }>(
    `SELECT format_type(a.atttypid, a.atttypmod) AS type
       FROM pg_attribute a
       JOIN pg_class c ON c.oid = a.attrelid
      WHERE c.relname = 'rag_chunks'
        AND a.attname = 'embedding'
        AND NOT a.attisdropped`,
  );
  const type = result.rows[0]?.type ?? "";
  const match = /^halfvec\((\d+)\)$/.exec(type);
  return { type, dimension: match ? Number(match[1]) : null };
}

/**
 * Make the physical column match the configured provider dimension. This is
 * only allowed while the column is empty; real vectors are never discarded.
 */
export async function ensureEmbeddingColumn(): Promise<EmbeddingColumnInfo> {
  const dim = getEmbeddingDim();
  const current = await embeddingColumn();
  if (current.type === `halfvec(${dim})`) return current;

  const nonNull = await pool.query<{ count: string }>(
    `SELECT count(*)::text AS count FROM rag_chunks WHERE embedding IS NOT NULL`,
  );
  if (Number(nonNull.rows[0]?.count ?? 0) > 0) {
    throw new Error(
      `rag_chunks.embedding is ${current.type || "missing"}, but embeddings already exist. ` +
        `Refusing to change it to halfvec(${dim}) automatically.`,
    );
  }

  await pool.query(`DROP INDEX IF EXISTS rag_chunks_embedding_hnsw`);
  await pool.query(
    `ALTER TABLE rag_chunks
       ALTER COLUMN embedding TYPE halfvec(${dim}) USING embedding::halfvec(${dim})`,
  );
  await pool.query(
    `CREATE INDEX IF NOT EXISTS rag_chunks_embedding_hnsw
       ON rag_chunks
       USING hnsw (embedding halfvec_cosine_ops)
       WITH (m = 16, ef_construction = 64)`,
  );
  return { type: `halfvec(${dim})`, dimension: dim };
}

export async function backfillEmbeddings(
  options: BackfillOptions = {},
): Promise<BackfillResult> {
  const dim = getEmbeddingDim();
  const model = getEmbeddingModel();
  const limit = Math.min(
    Math.max(Number.isFinite(options.limit) ? Number(options.limit) : 64, 1),
    MAX_BATCH,
  );

  if (!embeddingsAvailable()) {
    return {
      processed: 0,
      embedded: 0,
      remaining: 0,
      total: 0,
      dimension: dim,
      model,
      reason: "Embeddings are not configured on this deployment.",
    };
  }

  const holder = randomUUID();
  if (!(await acquireLease(holder))) {
    // Report the real backlog so callers can tell "another worker is ahead"
    // apart from "nothing left to do".
    return {
      processed: 0,
      embedded: 0,
      ...(await counts()),
      dimension: dim,
      model,
      busy: true,
      reason: "Another backfill batch is already running.",
    };
  }

  try {
    await ensureEmbeddingColumn();

    const filter = options.sourceType ? `AND d.source_type = $2` : "";
    const params: unknown[] = [limit];
    if (options.sourceType) params.push(options.sourceType);

    const rows = await pool.query<{
      id: number;
      title: string;
      content: string;
      content_arabic: string;
    }>(
      `SELECT c.id, d.title, c.content, c.content_arabic
         FROM rag_chunks c
         JOIN rag_documents d ON d.id = c.document_id
        WHERE c.role = 'child'
          AND c.embedding IS NULL
          ${filter}
        ORDER BY c.id
        LIMIT $1`,
      params,
    );

    const batch = rows.rows;
    if (batch.length === 0) {
      const totals = await counts();
      return {
        processed: 0,
        embedded: 0,
        ...totals,
        dimension: dim,
        model,
      };
    }

    const vectors = await embedTexts(
      batch.map((row) =>
        [row.title, row.content, row.content_arabic].filter(Boolean).join("\n"),
      ),
    );

    let embedded = 0;
    for (let index = 0; index < batch.length; index += 1) {
      const vector = vectors[index];
      if (!vector || vector.length !== dim) continue;
      await pool.query(
        `UPDATE rag_chunks SET embedding = $2::halfvec(${dim}) WHERE id = $1`,
        [batch[index]!.id, vectorLiteral(vector)],
      );
      embedded += 1;
    }

    const totals = await counts();
    return {
      processed: batch.length,
      embedded,
      ...totals,
      dimension: dim,
      model,
    };
  } finally {
    await releaseLease(holder);
  }
}

async function counts(): Promise<{ remaining: number; total: number }> {
  const result = await pool.query<{ total: string; remaining: string }>(
    `SELECT count(*)::text AS total,
            count(*) FILTER (WHERE embedding IS NULL)::text AS remaining
       FROM rag_chunks
      WHERE role = 'child'`,
  );
  return {
    total: Number(result.rows[0]?.total ?? 0),
    remaining: Number(result.rows[0]?.remaining ?? 0),
  };
}
