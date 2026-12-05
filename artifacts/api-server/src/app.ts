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

const clerkPublishableKey =
  process.env.CLERK_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
const hasClerkKeys = Boolean(process.env.CLERK_SECRET_KEY && clerkPublishableKey);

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
        clerkPublishableKey,
      ),
    })),
  );
}

app.use("/api", router);

// Unknown API paths must return JSON, never the SPA shell.
app.use("/api", (_req: Request, res: Response) => {
  res.status(404).json({ error: "API route not found", code: "not_found" });
});

function databaseErrorCode(error: unknown): string | undefined {
  const candidate = error as { code?: string; cause?: { code?: string } };
  return candidate?.code ?? candidate?.cause?.code;
}

function isDatabaseError(error: unknown): boolean {
  if (error instanceof DatabaseUnavailableError) return true;
  const code = databaseErrorCode(error);
  return (
    code === "database_unavailable" ||
    code === "ECONNREFUSED" ||
    code === "ENOTFOUND" ||
    code === "ETIMEDOUT" ||
    code === "EHOSTUNREACH" ||
    code === "28P01" || // invalid_password
    code === "28000" || // invalid_authorization_specification
    code === "3D000" || // invalid_catalog_name (database does not exist)
    code === "3F000" || // invalid_schema_name
    code === "42P01" || // undefined_table (migrations not run)
    code === "42703" || // undefined_column (schema drift)
    code === "42501" || // insufficient_privilege
    code === "57P03" // cannot_connect_now
  );
}

function isSchemaError(code: string | undefined): boolean {
  return code === "42P01" || code === "42703" || code === "3F000";
}

app.use((error: unknown, req: Request, res: Response, _next: NextFunction) => {
  const log = (req as Request & { log?: typeof logger }).log ?? logger;

  if (error instanceof AIUnavailableError) {
    res.status(503).json({
      error: error.message,
      code: "ai_unavailable",
      hint: "Set NVIDIA_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY (Production) and redeploy. Reading, search, and demo content still work.",
    });
    return;
  }

  if (isDatabaseError(error)) {
    const code = databaseErrorCode(error);
    const schemaMissing = isSchemaError(code);
    res.status(503).json({
      error: schemaMissing
        ? "The database is reachable but its schema is not initialized."
        : hasDatabase
          ? "The database is unreachable."
          : "The database is not configured for this deployment.",
      code: "database_unavailable",
      hint: schemaMissing
        ? "Run `pnpm --filter @workspace/db push` and `pnpm --filter @workspace/scripts seed`. Until then the API serves the attributed demo subset for covered routes."
        : hasDatabase
          ? "Check DATABASE_URL and the database status. Until then the API serves the attributed demo subset for covered routes."
          : "Set DATABASE_URL and redeploy. Sourced demo content remains available.",
    });
    return;
  }

  log.error({ err: error }, "Unhandled request error");
  res.status(500).json({ error: "Internal server error", code: "internal_error" });
});

export default app;
