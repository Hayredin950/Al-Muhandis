import type { IncomingMessage, ServerResponse } from "node:http";
import app from "./app";

/**
 * Vercel entry point for the Express app.
 *
 * @vercel/node type-checks TypeScript entrypoints with a language service that
 * does not resolve pnpm's transitive type dependencies correctly, so the
 * production handler is esbuild-bundled to `dist/vercel.mjs` and the Vercel
 * function (`api/[...path].mjs`) is a thin JavaScript wrapper around it.
 *
 * Run: pnpm --filter @workspace/api-server run build
 */
export default function handler(
  request: IncomingMessage,
  response: ServerResponse,
): void {
  (app as unknown as (req: IncomingMessage, res: ServerResponse) => void)(
    request,
    response,
  );
}
