import type { IncomingMessage, ServerResponse } from "node:http";
import app from "../artifacts/api-server/src/app";

/**
 * Vercel catch-all function for /api/*.
 *
 * Vercel's filesystem routing maps `/api/anything` to this file and preserves
 * the original URL, so the Express app sees the same paths it sees locally.
 * The SPA fallback rewrite excludes `/api/`.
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
