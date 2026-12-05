import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { hasDatabase } from "@workspace/db";
import { getAIStatus, hasOpenAI } from "@workspace/integrations-openai-ai-server";
import { demoInfo } from "../demo";

const router: IRouter = Router();

router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.json({ ...data, database: hasDatabase, ai: hasOpenAI || getAIStatus().configured });
});

/**
 * Capability probe used by the SPA banner and by deployment checks.
 * Never includes secrets or connection strings.
 */
router.get("/status", (_req, res) => {
  res.json({
    status: "ok",
    mode: hasDatabase ? "database" : "demo",
    database: hasDatabase,
    ai: hasOpenAI || getAIStatus().configured,
    aiProviders: getAIStatus(),
    demo: hasDatabase
      ? null
      : {
          label: demoInfo.label,
          generatedAt: demoInfo.generatedAt,
          coverage: demoInfo.coverage,
          sources: demoInfo.sources,
          notes: demoInfo.notes,
        },
    service: "al-muhandis-api",
    runtime: process.env.VERCEL ? "vercel" : "node",
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV ?? "development",
    commit:
      process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) ??
      process.env.GIT_COMMIT?.slice(0, 7) ??
      null,
    time: new Date().toISOString(),
  });
});

export default router;
