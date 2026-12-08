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
 * Concurrency safety uses a session advisory lock held by one dedicated
 * connection for the whole batch. `pool.query` hands out arbitrary connections,
 * so taking the lock on one and releasing it on another silently leaks it — on
 * a warm serverless instance that would block every later batch forever.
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

// "RAGG": a key distinct from the leaky 0x52414745 ("RAGE") used before this
// fix, so locks stranded by older warm instances cannot block new batches.
const LOCK_KEY = 0x52414747;
const MAX_BATCH = 256;

export interface EmbeddingColumnInfo {
  type: string;
  dimension: number | null;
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

  const unlocked: BackfillResult = {
    processed: 0,
    embedded: 0,
    remaining: 0,
    total: 0,
    dimension: dim,
    model,
  };

  if (!embeddingsAvailable()) {
    return { ...unlocked, reason: "Embeddings are not configured on this deployment." };
  }

  const client = await pool.connect();
  let locked = false;
  try {
    const lock = await client.query<{ locked: boolean }>(
      `SELECT pg_try_advisory_lock($1) AS locked`,
      [LOCK_KEY],
    );
    locked = lock.rows[0]?.locked === true;

    if (!locked) {
      // Report the true backlog instead of zeros so callers can tell
      // "another worker is ahead" apart from "nothing left to do".
      const totals = await counts(client);
      return {
        processed: 0,
        embedded: 0,
        ...totals,
        dimension: dim,
        model,
        busy: true,
        reason: "Another backfill batch is already running.",
      };
    }

    await ensureEmbeddingColumn();

    const filter = options.sourceType ? `AND d.source_type = $2` : "";
    const params: unknown[] = [limit];
    if (options.sourceType) params.push(options.sourceType);

    const rows = await client.query<{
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
      const totals = await counts(client);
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
      await client.query(
        `UPDATE rag_chunks SET embedding = $2::halfvec(${dim}) WHERE id = $1`,
        [batch[index]!.id, vectorLiteral(vector)],
      );
      embedded += 1;
    }

    const totals = await counts(client);
    return {
      processed: batch.length,
      embedded,
      ...totals,
      dimension: dim,
      model,
    };
  } finally {
    if (locked) {
      await client
        .query(`SELECT pg_advisory_unlock($1)`, [LOCK_KEY])
        .catch(() => undefined);
    }
    client.release();
  }
}

async function counts(client: {
  query: typeof pool.query;
}): Promise<{ remaining: number; total: number }> {
  const result = await client.query<{ total: string; remaining: string }>(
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
