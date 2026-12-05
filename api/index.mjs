// Vercel entry point for the Express API.
//
// Vercel's Git integration deploys `api/index.mjs` as the single function that
// serves every `/api/*` request. `vercel.json` rewrites `/api/:path*` to
// `/api?path=:path*`, so the original API path arrives as the `path` query
// parameter. Restore it before handing the request to Express.
//
// The Express app is bundled to `dist/vercel.mjs` by the api-server build step,
// which runs before Vercel builds functions. Keeping this wrapper as plain
// JavaScript avoids Vercel's TypeScript entrypoint typecheck, which does not
// resolve pnpm's transitive type dependencies correctly.
import app from "../artifacts/api-server/dist/vercel.mjs";

export default function handler(request, response) {
  const url = new URL(request.url ?? "/api", "http://localhost");
  const apiPath = url.searchParams.get("path") ?? "";
  url.searchParams.delete("path");

  const suffix = apiPath.replace(/^\/+/, "");
  request.url = `/api${suffix ? `/${suffix}` : ""}${url.search}`;

  return app(request, response);
}
