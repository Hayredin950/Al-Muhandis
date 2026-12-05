import express, {
  type Express,
  type NextFunction,
  type Request,
  type Response,
} from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import router from "./routes";
import { logger } from "./lib/logger";
import { DatabaseUnavailableError, hasDatabase } from "@workspace/db";
import { AIUnavailableError } from "@workspace/integrations-openai-ai-server";
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";

const app: Express = express();

const hasClerkKeys = Boolean(
  process.env.CLERK_SECRET_KEY || process.env.CLERK_PUBLISHABLE_KEY,
);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);

if (hasClerkKeys) {
  app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());
}

app.use(cors({ credentials: true, origin: true }));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (hasClerkKeys) {
  app.use(
    clerkMiddleware((req: Request) => ({
      publishableKey: publishableKeyFromHost(
        getClerkProxyHost(req) ?? "",
        process.env.CLERK_PUBLISHABLE_KEY,
      ),
    })),
  );
}

app.use("/api", router);

// Unknown API paths must return JSON, never the SPA shell.
app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API route not found", code: "not_found" });
});

function isDatabaseError(error: unknown): boolean {
  if (error instanceof DatabaseUnavailableError) return true;
  const candidate = error as { code?: string; cause?: { code?: string } };
  const code = candidate?.code ?? candidate?.cause?.code;
  return (
    code === "database_unavailable" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "EHOSTUNREACH" ||
    code === "28P01" || // invalid_password
    code === "3D000" || // invalid_catalog_name (database does not exist)
    code === "57P03" // cannot_connect_now
  );
}

app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  const log = (req as Request & { log?: typeof logger }).log ?? logger;

  if (error instanceof AIUnavailableError) {
    res.status(503).json({
      error: error.message,
      code: "ai_unavailable",
      hint: "Set OPENAI_API_KEY (or AI_INTEGRATIONS_OPENAI_API_KEY) and redeploy. Reading, search, and demo content still work.",
    });
    return;
  }

  if (isDatabaseError(error)) {
    res.status(503).json({
      error: hasDatabase
        ? "The database is unreachable."
        : "The database is not configured for this deployment.",
      code: "database_unavailable",
      hint: hasDatabase
        ? "Check DATABASE_URL and the database status."
        : "Set DATABASE_URL and redeploy. Sourced demo content remains available.",
    });
    return;
  }

  log.error({ err: error }, "Unhandled request error");
  res.status(500).json({ error: "Internal server error", code: "internal_error" });
});

export default app;
