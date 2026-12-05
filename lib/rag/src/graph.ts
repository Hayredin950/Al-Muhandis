import { pool } from "@workspace/db";
import { slugify } from "./arabic";
import type { RagDocumentInput } from "./types";

interface TopicRow {
  topic: string;
  count: string;
  refs: string[] | null;
}

interface NarratorRow {
  name: string;
  name_arabic: string;
  reliability: string;
  grade: string;
  location: string;
  death_year: number | null;
  heard_from: string[] | null;
  count: string;
}

/** Build one entity document per hadith topic (used by graph mode). */
export async function buildTopicEntities(): Promise<RagDocumentInput[]> {
  try {
    const result = await pool.query<TopicRow>(
      `SELECT topic,
              count(*)::text AS count,
              array_agg(collection_id || ' #' || hadith_number ORDER BY collection_id, hadith_number) AS refs
         FROM hadiths, unnest(topics) AS topic
        WHERE topic IS NOT NULL AND topic <> ''
        GROUP BY topic
        ORDER BY count(*) DESC
        LIMIT 500`,
    );

    return result.rows.map((row) => ({
      sourceType: "entity-topic" as const,
      sourceId: `entity-topic:${slugify(row.topic)}`,
      title: row.topic,
      text: [
        `Topic: ${row.topic}`,
        `Indexed hadiths on this topic: ${row.count}`,
        `Example references: ${(row.refs ?? []).slice(0, 12).join(", ")}`,
      ].join("\n"),
      metadata: {
        topic: row.topic,
        count: Number(row.count),
        refs: (row.refs ?? []).slice(0, 12),
        ref: `Topic: ${row.topic}`,
      },
      chunking: "entity",
    }));
  } catch {
    return [];
  }
}

/** Build one entity document per narrator (used by graph mode). */
export async function buildNarratorEntities(): Promise<RagDocumentInput[]> {
  try {
    const result = await pool.query<NarratorRow>(
      `SELECT n.name, n.name_arabic, n.reliability, n.grade, n.location,
              n.death_year, n.heard_from,
              count(hi.hadith_id)::text AS count
         FROM narrators n
         LEFT JOIN hadith_isnad hi ON hi.narrator_id = n.id
        GROUP BY n.id
        ORDER BY count(hi.hadith_id) DESC
        LIMIT 500`,
    );

    return result.rows.map((row) => ({
      sourceType: "entity-narrator" as const,
      sourceId: `entity-narrator:${slugify(row.name)}`,
      title: row.name,
      text: [
        `Narrator: ${row.name} (${row.name_arabic})`,
        `Reliability: ${row.reliability}`,
        `Grade: ${row.grade}`,
        row.location ? `Location: ${row.location}` : "",
        row.death_year ? `Died: ${row.death_year} AH` : "",
        row.heard_from && row.heard_from.length > 0
          ? `Heard from: ${row.heard_from.slice(0, 12).join(", ")}`
          : "",
        `Indexed narrations: ${row.count}`,
      ]
        .filter(Boolean)
        .join("\n"),
      metadata: {
        narrator: row.name,
        narratorArabic: row.name_arabic,
        reliability: row.reliability,
        grade: row.grade,
        count: Number(row.count),
        ref: `Narrator: ${row.name}`,
      },
      chunking: "entity",
    }));
  } catch {
    return [];
  }
}

export interface GraphNode {
  id: number;
  role: string;
  title: string;
  sourceType: string;
  sourceId: string;
  content: string;
}

export interface GraphEdge {
  from: number;
  to: number;
  relation: string;
  weight: number;
}

/** Small neighbourhood explorer used by the graph API and future UI. */
export async function getGraphNeighbourhood(
  chunkId: number,
  depth = 1,
): Promise<{ nodes: GraphNode[]; edges: GraphEdge[] }> {
  const maxDepth = Math.min(Math.max(depth, 1), 3);
  const result = await pool.query(
    `WITH RECURSIVE walk AS (
       SELECT $1::int AS chunk_id, 0 AS depth
       UNION
       SELECT CASE WHEN e.from_chunk_id = w.chunk_id THEN e.to_chunk_id ELSE e.from_chunk_id END,
              w.depth + 1
         FROM walk w
         JOIN rag_edges e
           ON e.from_chunk_id = w.chunk_id OR e.to_chunk_id = w.chunk_id
        WHERE w.depth < $2
     )
     SELECT DISTINCT c.id, c.role, d.title, d.source_type, d.source_id,
            left(c.content, 400) AS content
       FROM walk w
       JOIN rag_chunks c ON c.id = w.chunk_id
       JOIN rag_documents d ON d.id = c.document_id
      LIMIT 120`,
    [chunkId, maxDepth],
  );

  const nodes = result.rows.map((row) => ({
    id: Number((row as { id: number }).id),
    role: String((row as { role: string }).role),
    title: String((row as { title: string }).title),
    sourceType: String((row as { source_type: string }).source_type),
    sourceId: String((row as { source_id: string }).source_id),
    content: String((row as { content: string }).content),
  }));

  const nodeIds = nodes.map((node) => node.id);
  if (nodeIds.length === 0) return { nodes: [], edges: [] };

  const edgeResult = await pool.query(
    `SELECT from_chunk_id, to_chunk_id, relation, weight
       FROM rag_edges
      WHERE from_chunk_id = ANY($1::int[]) AND to_chunk_id = ANY($1::int[])
      LIMIT 400`,
    [nodeIds],
  );

  return {
    nodes,
    edges: edgeResult.rows.map((row) => ({
      from: Number((row as { from_chunk_id: number }).from_chunk_id),
      to: Number((row as { to_chunk_id: number }).to_chunk_id),
      relation: String((row as { relation: string }).relation),
      weight: Number((row as { weight: number }).weight),
    })),
  };
}
