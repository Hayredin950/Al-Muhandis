import { pgTable, integer, text, real, boolean, timestamp, serial } from "drizzle-orm/pg-core";

/** Our hadith record mapped to a hadith-kg record and its meaning group. */
export const hadithKgMapTable = pgTable("hadith_kg_map", {
  ourHadithId: integer("our_hadith_id").primaryKey(),
  kgHadithId: integer("kg_hadith_id").notNull(),
  kgGroupId: integer("kg_group_id").notNull(),
  method: text("method").notNull(),
  confidence: real("confidence").notNull(),
  verified: boolean("verified").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const hadithKgMapReportsTable = pgTable("hadith_kg_map_reports", {
  id: serial("id").primaryKey(),
  ourHadithId: integer("our_hadith_id").notNull(),
  kgHadithId: integer("kg_hadith_id"),
  reason: text("reason").notNull().default(""),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
