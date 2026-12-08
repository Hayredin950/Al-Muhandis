import { createHash } from "node:crypto";
import { pool } from "@workspace/db";
import { buildChunks } from "./chunking";
import { embedTexts, embeddingsAvailable, getEmbeddingDim, vectorLiteral } from "./embeddings";
import type {
  IngestResult,
  RagDocumentInput,
  RagStats,
} from "./types";

export interface IngestOptions {
  force?: boolean;
  concurrency?: number;
  embed?: boolean;
}

export interface IngestFailure {
  sourceType: string;
  sourceId: string;
  error: string;
}

function hashDocument(input: RagDocumentInput): string {
  return createHash("sha256")
    .update(
      [
        input.sourceType,
        input.sourceId,
        input.title,
        input.text,
        input.arabic ?? "",
        JSON.stringify(input.metadata ?? {}),
      ].join("\u0000"),
    )
    .digest("hex");
}

function chunkMetadata(
  input: RagDocumentInput,
  localId: number,
  parentLocalId: number | null,
): Record<string, unknown> {
  return {
    ...(input.metadata ?? {}),
    localId,
    parentLocalId,
    sourceType: input.sourceType,
    sourceId: input.sourceId,
  };
}

/**
 * Upsert one document, rebuild its chunks, embed child chunks, and create
 * intra-document edges (part_of + adjacent).
 */
export async function upsertDocument(
  input: RagDocumentInput,
  options: IngestOptions = {},
): Promise<IngestResult> {
  if (!input.text.trim()) {
    throw new Error(`Document ${input.sourceType}:${input.sourceId} has no text`);
  }

  const contentHash = hashDocument(input);
  const existing = await pool.query<{ id: number; content_hash: string }>(
    `SELECT id, content_hash FROM rag_documents
      WHERE source_type = $1 AND source_id = $2`,
    [input.sourceType, input.sourceId],
  );

  if (existing.rows[0] && existing.rows[0].content_hash === contentHash && !options.force) {
    return {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      documentId: existing.rows[0].id,
      chunks: 0,
      skipped: true,
      embedded: false,
    };
  }

  const documentResult = await pool.query<{ id: number }>(
    `INSERT INTO rag_documents
       (source_type, source_id, title, language, content_hash, metadata, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, now())
     ON CONFLICT (source_type, source_id)
     DO UPDATE SET title = EXCLUDED.title,
                   language = EXCLUDED.language,
                   content_hash = EXCLUDED.content_hash,
                   metadata = EXCLUDED.metadata,
                   updated_at = now()
     RETURNING id`,
    [
      input.sourceType,
      input.sourceId,
      input.title,
      input.language ?? "en",
      contentHash,
      JSON.stringify(input.metadata ?? {}),
    ],
  );
  const documentId = documentResult.rows[0]!.id;

  await pool.query(`DELETE FROM rag_chunks WHERE document_id = $1`, [documentId]);

  const built = buildChunks(input);
  if (built.length === 0) {
    return {
      sourceType: input.sourceType,
      sourceId: input.sourceId,
      documentId,
      chunks: 0,
      skipped: false,
      embedded: false,
    };
  }

  const children = built.filter((chunk) => chunk.role === "child");
  let vectors: number[][] = [];
  let embedded = false;

  if (options.embed !== false && embeddingsAvailable() && children.length > 0) {
    try {
      vectors = await embedTexts(
        children.map((chunk) =>
          [input.title, chunk.content, chunk.contentArabic].filter(Boolean).join("\n"),
        ),
      );
      embedded = vectors.length === children.length;
    } catch {
      embedded = false;
      vectors = [];
    }
  }

  const vectorByLocalId = new Map<number, number[]>();
  if (embedded) {
    children.forEach((chunk, index) => {
      const vector = vectors[index];
      if (vector) vectorByLocalId.set(chunk.localId, vector);
    });
  }

  const insertedIds = new Map<number, number>();
  const BATCH = 50;

  for (let start = 0; start < built.length; start += BATCH) {
    const batch = built.slice(start, start + BATCH);
    const params: unknown[] = [];
    const placeholders: string[] = [];

    batch.forEach((chunk, index) => {
      const base = index * 9;
      const vector = vectorByLocalId.get(chunk.localId);
      params.push(
        documentId,
        chunk.role,
        chunk.order,
        chunk.content,
        chunk.contentArabic,
        chunk.searchText,
        chunk.tokenCount,
        vector ? vectorLiteral(vector) : null,
        JSON.stringify(chunkMetadata(input, chunk.localId, chunk.parentLocalId)),
      );
      placeholders.push(
        `($${base + 1}, $${base + 2}, $${base + 3}, $${base + 4}, $${base + 5}, $${base + 6}, $${base + 7}, $${base + 8}::halfvec(${getEmbeddingDim()}), $${base + 9}::jsonb)`,
      );
    });

    const result = await pool.query<{ id: number; local_id: string }>(
      `INSERT INTO rag_chunks
         (document_id, role, chunk_index, content, content_arabic, search_text,
          token_count, embedding, metadata)
       VALUES ${placeholders.join(", ")}
       RETURNING id, (metadata->>'localId') AS local_id`,
      params,
    );
    for (const row of result.rows) {
      insertedIds.set(Number(row.local_id), row.id);
    }
  }

  // Resolve parent references now that all chunk ids exist.
  await pool.query(
    `UPDATE rag_chunks c
        SET parent_id = p.id
       FROM rag_chunks p
      WHERE c.document_id = $1
        AND p.document_id = $1
        AND p.role = 'parent'
        AND (p.metadata->>'localId')::int = (c.metadata->>'parentLocalId')::int
        AND c.parent_id IS NULL`,
    [documentId],
  );

  await pool.query(
    `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
     SELECT c.id, p.id, 'part_of', 1
       FROM rag_chunks c
       JOIN rag_chunks p ON p.id = c.parent_id
      WHERE c.document_id = $1
     ON CONFLICT DO NOTHING`,
    [documentId],
  );

  await pool.query(
    `WITH ordered AS (
       SELECT id, LEAD(id) OVER (ORDER BY chunk_index) AS next_id
         FROM rag_chunks
        WHERE document_id = $1 AND role = 'child'
     )
     INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
     SELECT id, next_id, 'adjacent', 0.8
       FROM ordered
      WHERE next_id IS NOT NULL
     ON CONFLICT DO NOTHING`,
    [documentId],
  );

  return {
    sourceType: input.sourceType,
    sourceId: input.sourceId,
    documentId,
    chunks: built.length,
    skipped: false,
    embedded,
  };
}

export async function ingestMany(
  documents: RagDocumentInput[],
  options: IngestOptions = {},
): Promise<{ results: IngestResult[]; failures: IngestFailure[] }> {
  const results: IngestResult[] = [];
  const failures: IngestFailure[] = [];
  const concurrency = Math.min(Math.max(options.concurrency ?? 4, 1), 12);
  let cursor = 0;

  async function worker(): Promise<void> {
    while (cursor < documents.length) {
      const index = cursor;
      cursor += 1;
      const document = documents[index];
      if (!document) continue;
      try {
        results.push(await upsertDocument(document, options));
      } catch (error) {
        failures.push({
          sourceType: document.sourceType,
          sourceId: document.sourceId,
          error: error instanceof Error ? error.message : String(error),
        });
      }
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, documents.length) }, () => worker()),
  );

  return { results, failures };
}

const EDGE_STATEMENTS: Array<{ name: string; sql: string }> = [
  {
    name: "tafsir_of",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT tc.id, qc.id, 'tafsir_of', 1
            FROM rag_documents td
            JOIN rag_chunks tc ON tc.document_id = td.id AND tc.role = 'child'
            JOIN rag_documents qd
              ON qd.source_type = 'quran'
             AND qd.source_id = 'quran:' || (td.metadata->>'ayahId')
            JOIN rag_chunks qc ON qc.document_id = qd.id AND qc.role = 'child'
           WHERE td.source_type = 'tafsir'
          ON CONFLICT DO NOTHING`,
  },
  {
    name: "ayah_hadith",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT qc.id, hc.id, 'ayah_hadith', 1
            FROM ayah_hadith_links l
            JOIN rag_documents qd
              ON qd.source_type = 'quran'
             AND qd.source_id = 'quran:' || l.ayah_id::text
            JOIN rag_chunks qc ON qc.document_id = qd.id AND qc.role = 'child'
            JOIN rag_documents hd
              ON hd.source_type = 'hadith'
             AND hd.source_id = 'hadith:' || l.hadith_id::text
            JOIN rag_chunks hc ON hc.document_id = hd.id AND hc.role = 'child'
          ON CONFLICT DO NOTHING`,
  },
  {
    name: "adjacent_ayah",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT a.id, b.id, 'adjacent_ayah', 0.7
            FROM rag_documents da
            JOIN rag_chunks a ON a.document_id = da.id AND a.role = 'child'
            JOIN rag_documents db
              ON db.source_type = 'quran'
             AND db.metadata->>'surah' = da.metadata->>'surah'
             AND (db.metadata->>'ayah')::int = (da.metadata->>'ayah')::int + 1
            JOIN rag_chunks b ON b.document_id = db.id AND b.role = 'child'
           WHERE da.source_type = 'quran'
          ON CONFLICT DO NOTHING`,
  },
  {
    name: "hadith_topic",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT hc.id, ec.id, 'hadith_topic', 0.6
            FROM rag_documents hd
            JOIN rag_chunks hc ON hc.document_id = hd.id AND hc.role = 'child'
            CROSS JOIN LATERAL jsonb_array_elements_text(
              COALESCE(hd.metadata->'topics', '[]'::jsonb)
            ) AS topic(name)
            JOIN rag_documents ed
              ON ed.source_type = 'entity-topic'
             AND lower(ed.title) = lower(topic.name)
            JOIN rag_chunks ec ON ec.document_id = ed.id AND ec.role = 'child'
           WHERE hd.source_type = 'hadith'
          ON CONFLICT DO NOTHING`,
  },
  {
    name: "hadith_narrator",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT hc.id, ec.id, 'hadith_narrator', 0.55
            FROM rag_documents hd
            JOIN rag_chunks hc ON hc.document_id = hd.id AND hc.role = 'child'
            JOIN rag_documents ed
              ON ed.source_type = 'entity-narrator'
             AND lower(ed.title) = lower(COALESCE(hd.metadata->>'narrator', ''))
            JOIN rag_chunks ec ON ec.document_id = ed.id AND ec.role = 'child'
           WHERE hd.source_type = 'hadith'
             AND COALESCE(hd.metadata->>'narrator', '') <> ''
          ON CONFLICT DO NOTHING`,
  },
  {
    name: "hadeethenc_topic",
    sql: `INSERT INTO rag_edges (from_chunk_id, to_chunk_id, relation, weight)
          SELECT hc.id, ec.id, 'hadeethenc_topic', 0.6
            FROM rag_documents hd
            JOIN rag_chunks hc ON hc.document_id = hd.id AND hc.role = 'child'
            CROSS JOIN LATERAL jsonb_array_elements_text(
              COALESCE(hd.metadata->'topics', '[]'::jsonb)
            ) AS topic(name)
            JOIN rag_documents ed
              ON ed.source_type = 'entity-topic'
             AND lower(ed.title) = lower(topic.name)
            JOIN rag_chunks ec ON ec.document_id = ed.id AND ec.role = 'child'
           WHERE hd.source_type = 'hadeethenc'
          ON CONFLICT DO NOTHING`,
  },
];

export async function buildCrossSourceEdges(): Promise<{
  created: Record<string, number | string>;
}> {
  const created: Record<string, number | string> = {};
  for (const statement of EDGE_STATEMENTS) {
    try {
      const result = await pool.query(statement.sql);
      created[statement.name] = result.rowCount ?? 0;
    } catch (error) {
      created[statement.name] = `skipped: ${error instanceof Error ? error.message.slice(0, 120) : String(error)}`;
    }
  }
  return { created };
}

export async function deleteSource(sourceType: string): Promise<number> {
  const result = await pool.query(`DELETE FROM rag_documents WHERE source_type = $1`, [
    sourceType,
  ]);
  return result.rowCount ?? 0;
}

export async function getRagStats(): Promise<RagStats> {
  try {
    const [documents, chunks, edges, embeddings, bySource] = await Promise.all([
      pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM rag_documents`),
      pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM rag_chunks`),
      pool.query<{ count: string }>(`SELECT count(*)::text AS count FROM rag_edges`),
      pool.query<{ count: string }>(
        `SELECT count(*)::text AS count FROM rag_chunks WHERE embedding IS NOT NULL`,
      ),
      pool.query<{ source_type: string; count: string }>(
        `SELECT source_type, count(*)::text AS count
           FROM rag_documents
          GROUP BY source_type
          ORDER BY count(*) DESC`,
      ),
    ]);

    return {
      ready: true,
      documents: Number(documents.rows[0]?.count ?? 0),
      chunks: Number(chunks.rows[0]?.count ?? 0),
      edges: Number(edges.rows[0]?.count ?? 0),
      embeddings: Number(embeddings.rows[0]?.count ?? 0),
      bySource: bySource.rows.map((row) => ({
        sourceType: row.source_type,
        count: Number(row.count),
      })),
      embeddingsAvailable: embeddingsAvailable(),
    };
  } catch {
    return {
      ready: false,
      documents: 0,
      chunks: 0,
      edges: 0,
      embeddings: 0,
      bySource: [],
      embeddingsAvailable: embeddingsAvailable(),
    };
  }
}
