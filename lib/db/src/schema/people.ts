import { pgTable, text, serial, integer, doublePrecision } from "drizzle-orm/pg-core";

/**
 * Task L — lifespan, place and meeting-evidence projection.
 * Curated values live in `artifacts/api-server/src/data/people.ts`; these tables
 * make them queryable for the timeline, map and chain panels.
 */
export const personDatesTable = pgTable("person_dates", {
  id: serial("id").primaryKey(),
  personKey: text("person_key").notNull(),
  kind: text("kind").notNull(),
  fromAh: integer("from_ah").notNull(),
  toAh: integer("to_ah").notNull(),
  fromCe: integer("from_ce").notNull(),
  toCe: integer("to_ce").notNull(),
  source: text("source").notNull(),
  confidence: text("confidence").notNull().default("medium"),
});

export const placesTable = pgTable("places", {
  key: text("key").primaryKey(),
  name: text("name").notNull(),
  lat: doublePrecision("lat"),
  lng: doublePrecision("lng"),
  aliases: text("aliases").array().notNull().default([]),
});

export const personPlacesTable = pgTable("person_places", {
  id: serial("id").primaryKey(),
  personKey: text("person_key").notNull(),
  placeKey: text("place_key").notNull(),
  role: text("role").notNull(),
  fromAh: integer("from_ah"),
  toAh: integer("to_ah"),
  source: text("source").notNull(),
});

export const edgeEvidenceTable = pgTable("edge_evidence", {
  studentKey: text("student_key").notNull(),
  teacherKey: text("teacher_key").notNull(),
  tier: text("tier").notNull(),
  source: text("source").notNull(),
  confidence: text("confidence").notNull().default("medium"),
});
