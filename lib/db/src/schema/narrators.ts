import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const narratorsTable = pgTable("narrators", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  nameArabic: text("name_arabic").notNull(),
  birthYear: integer("birth_year"),
  deathYear: integer("death_year"),
  location: text("location").notNull().default(""),
  reliability: text("reliability").notNull(),
  grade: text("grade").notNull(),
  heardFrom: text("heard_from").array().notNull().default([]),
  /** hadith-kg rawi id; null for curated-only entries. */
  externalId: integer("external_id"),
  nickname: text("nickname").notNull().default(""),
  laqab: text("laqab").notNull().default(""),
  /** Verdict term exactly as recorded by the source corpus. */
  rank: text("rank").notNull().default(""),
  tabaqa: integer("tabaqa"),
  isCompanion: boolean("is_companion").notNull().default(false),
  isStub: boolean("is_stub").notNull().default(false),
  chainCount: integer("chain_count").notNull().default(0),
  statementCount: integer("statement_count").notNull().default(0),
  sourceId: text("source_id").notNull().default("hadith-kg"),
  /** Curated study-entry id when this corpus row backs a hand-written bio. */
  curatedId: text("curated_id"),
});

export const insertNarratorSchema = createInsertSchema(narratorsTable).omit({ id: true });
export type InsertNarrator = z.infer<typeof insertNarratorSchema>;
export type Narrator = typeof narratorsTable.$inferSelect;

export const narratorAliasesTable = pgTable("narrator_aliases", {
  id: serial("id").primaryKey(),
  narratorId: integer("narrator_id").notNull(),
  alias: text("alias").notNull(),
  normalized: text("normalized").notNull(),
  kind: text("kind").notNull().default("name"),
});

export const narratorRelationsTable = pgTable("narrator_relations", {
  id: serial("id").primaryKey(),
  teacherId: integer("teacher_id").notNull(),
  studentId: integer("student_id").notNull(),
  chainCount: integer("chain_count").notNull().default(0),
  sourceId: text("source_id").notNull().default("hadith-kg"),
});

export const narratorStatementsTable = pgTable("narrator_statements", {
  id: serial("id").primaryKey(),
  narratorId: integer("narrator_id").notNull(),
  critic: text("critic").notNull(),
  quote: text("quote").notNull(),
  verdict: text("verdict").notNull().default(""),
  sourceBook: text("source_book").notNull().default(""),
  sourcePage: text("source_page").notNull().default(""),
  sourceId: text("source_id").notNull().default("hadith-kg"),
});
