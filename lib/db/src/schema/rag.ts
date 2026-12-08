import {
  index,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
  halfvec,
} from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

/**
 * RAG document registry. One row per logical source record
 * (an ayah, a tafsir entry, a hadith, an entity, ...).
 */
export const ragDocumentsTable = pgTable(
  "rag_documents",
  {
    id: serial("id").primaryKey(),
    sourceType: text("source_type").notNull(),
    sourceId: text("source_id").notNull(),
    title: text("title").notNull(),
    language: text("language").notNull().default("en"),
    contentHash: text("content_hash").notNull(),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("rag_documents_source_uidx").on(table.sourceType, table.sourceId),
    index("rag_documents_type_idx").on(table.sourceType),
  ],
);

/**
 * Retrievable chunks. `role` is `parent` for the wide context window used by
 * long mode and `child` for the fine-grained retrieval unit used by light mode.
 * The embedding column requires the pgvector extension (see docs/RAG.md).
 */
export const ragChunksTable = pgTable(
  "rag_chunks",
  {
    id: serial("id").primaryKey(),
    documentId: integer("document_id")
      .notNull()
      .references(() => ragDocumentsTable.id, { onDelete: "cascade" }),
    parentId: integer("parent_id"),
    role: text("role").notNull().default("child"),
    chunkIndex: integer("chunk_index").notNull(),
    content: text("content").notNull(),
    contentArabic: text("content_arabic").notNull().default(""),
    searchText: text("search_text").notNull(),
    tokenCount: integer("token_count").notNull().default(0),
    // 768-d Matryoshka truncation of the provider embedding, stored as
    // half-precision (`halfvec`) so the full corpus fits in the storage budget.
    // `RAG_EMBEDDING_DIM` must match this value; see docs/RAG.md.
    embedding: halfvec("embedding", { dimensions: 768 }),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index("rag_chunks_document_idx").on(table.documentId),
    index("rag_chunks_parent_idx").on(table.parentId),
    index("rag_chunks_role_idx").on(table.role),
  ],
);

/** Chunk-to-chunk edges used by graph mode (adjacency, tafsir, ayah↔hadith, entities). */
export const ragEdgesTable = pgTable(
  "rag_edges",
  {
    id: serial("id").primaryKey(),
    fromChunkId: integer("from_chunk_id")
      .notNull()
      .references(() => ragChunksTable.id, { onDelete: "cascade" }),
    toChunkId: integer("to_chunk_id")
      .notNull()
      .references(() => ragChunksTable.id, { onDelete: "cascade" }),
    relation: text("relation").notNull(),
    weight: real("weight").notNull().default(1),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .notNull()
      .default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex("rag_edges_uidx").on(
      table.fromChunkId,
      table.toChunkId,
      table.relation,
    ),
    index("rag_edges_from_idx").on(table.fromChunkId),
    index("rag_edges_to_idx").on(table.toChunkId),
  ],
);

/** Lightweight retrieval telemetry. Never stores the model's answer. */
export const ragQueryLogTable = pgTable(
  "rag_query_log",
  {
    id: serial("id").primaryKey(),
    query: text("query").notNull(),
    mode: text("mode").notNull(),
    routeReason: text("route_reason").notNull().default(""),
    latencyMs: integer("latency_ms").notNull().default(0),
    resultCount: integer("result_count").notNull().default(0),
    degraded: integer("degraded").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("rag_query_log_created_idx").on(table.createdAt)],
);

/** User feedback for evaluation and reranking experiments. */
export const ragFeedbackTable = pgTable(
  "rag_feedback",
  {
    id: serial("id").primaryKey(),
    queryLogId: integer("query_log_id"),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index("rag_feedback_query_idx").on(table.queryLogId)],
);

/**
 * Short-lived, revocable tokens for operational maintenance (currently only the
 * embedding backfill). Tokens are stored as SHA-256 hashes, never plaintext,
 * and are only consulted when `RAG_ADMIN_TOKEN` is not configured.
 */
export const ragMaintenanceTokensTable = pgTable("rag_maintenance_tokens", {
  tokenHash: text("token_hash").primaryKey(),
  label: text("label").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }),
  revokedAt: timestamp("revoked_at", { withTimezone: true }),
});

export const insertRagDocumentSchema = createInsertSchema(ragDocumentsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type InsertRagDocument = z.infer<typeof insertRagDocumentSchema>;
export type RagDocument = typeof ragDocumentsTable.$inferSelect;
export type RagChunk = typeof ragChunksTable.$inferSelect;
export type RagEdge = typeof ragEdgesTable.$inferSelect;
export type RagQueryLog = typeof ragQueryLogTable.$inferSelect;
export type RagFeedback = typeof ragFeedbackTable.$inferSelect;
