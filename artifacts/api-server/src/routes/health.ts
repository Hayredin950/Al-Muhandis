import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import type { PgTable } from "drizzle-orm/pg-core";
import {
  db,
  hasGraphDatabase,
  surahsTable,
  ayahsTable,
  hadithsTable,
  narratorsTable,
} from "@workspace/db";
import { HealthCheckResponse } from "@workspace/api-zod";
import { hasOpenAI, getAIStatus } from "@workspace/integrations-openai-ai-server";
import { demoInfo } from "../demo";
import { getDatabaseHealth } from "../lib/database-health";

const router: IRouter = Router();

async function contentCounts() {
  const count = async (table: PgTable) => {
    const [row] = await db.select({ n: sql<number>`cast(count(*) as int)` }).from(table);
    return row?.n ?? 0;
  };
  const [surahs, ayahs, hadiths, collections, narrators] = await Promise.all([
    count(surahsTable),
    count(ayahsTable),
    count(hadithsTable),
    db
      .select({
        n: sql<number>`cast(count(distinct ${hadithsTable.collectionId}) as int)`,
      })
      .from(hadithsTable)
      .then((rows) => rows[0]?.n ?? 0),
    count(narratorsTable),
  ]);
  return { surahs, ayahs, hadiths, hadithCollections: collections, narrators };
}

router.get("/healthz", async (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  const database = await getDatabaseHealth();
  res.json({
    ...data,
    database: database.reachable && database.schemaReady,
    databaseConfigured: database.configured,
    ai: hasOpenAI || getAIStatus().configured,
  });
});

/**
 * Public, non-secret status. It reports what is configured and what is
 * actually usable; it never prints a connection string, a key, or an email.
 */
router.get("/status", async (_req, res) => {
  const database = await getDatabaseHealth();
  const usingDatabase = database.reachable && database.schemaReady;
  const ai = getAIStatus();
  const content = usingDatabase
    ? await contentCounts().catch(() => null)
    : null;

  res.json({
    status: "ok",
    service: "al-muhandis-api",
    mode: usingDatabase ? "database" : "demo",
    database: usingDatabase,
    databaseConfigured: database.configured,
    graphDatabase: hasGraphDatabase,
    databaseHealth: database,
    content,
    ai: hasOpenAI || ai.configured,
    aiProviders: ai,
    demo: usingDatabase
      ? null
      : {
          label: demoInfo.label,
          reason: database.configured ? "database_not_ready" : "no_database",
          coverage: demoInfo.coverage,
          sources: demoInfo.sources,
          generatedAt: demoInfo.generatedAt,
        },
    runtime: process.env.VERCEL ? "vercel" : "node",
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
    commit:
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ??
      process.env.GIT_COMMIT?.slice(0, 7) ??
      "unknown",
    time: new Date().toISOString(),
  });
});

export default router;
