import dns from "node:dns";
import net from "node:net";
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

// Neon (and some other managed Postgres hosts) publish both A and AAAA
// records. Node 20+ also enables Happy Eyeballs, which can stall the handshake
// on networks where only IPv4 egress works. Prefer IPv4 and let the driver
// connect to the resolved address directly; TLS still verifies the hostname.
try {
  dns.setDefaultResultOrder("ipv4first");
} catch {
  // Older runtimes without the helper keep their default order.
}
try {
  net.setDefaultAutoSelectFamily?.(false);
} catch {
  // Older runtimes without Happy Eyeballs need no change.
}

const { Pool } = pg;

/**
 * The API must be importable on a static/serverless deployment with no
 * database. Previously this module threw at import time, which crashed the
 * whole Vercel function at cold start. Now:
 *
 * - `hasDatabase` tells routes and /api/status whether a real DB exists.
 * - `db` is a proxy that throws a typed error when used without a DB, so the
 *   Express error middleware can return a clean 503 JSON instead of a crash.
 * - `pool` is a real pool either way; direct SQL callers get a normal
 *   connection error that the middleware also maps to 503.
 */
export const databaseUrl = process.env.DATABASE_URL;
export const hasDatabase = Boolean(databaseUrl);

export class DatabaseUnavailableError extends Error {
  readonly code = "database_unavailable";

  constructor() {
    super(
      "DATABASE_URL is not configured. Set it to enable full content and RAG features.",
    );
    this.name = "DatabaseUnavailableError";
  }
}

function envInt(name: string, fallback: number, min: number, max: number): number {
  const raw = Number(process.env[name]);
  if (!Number.isFinite(raw)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(raw)));
}

export const pool = new Pool(
  databaseUrl
    ? {
        connectionString: databaseUrl,
        // Serverless: never hold an invocation open on a dead database.
        // Seeding scripts can raise these with DB_CONNECT_TIMEOUT_MS /
        // DB_QUERY_TIMEOUT_MS.
        connectionTimeoutMillis: envInt("DB_CONNECT_TIMEOUT_MS", 5_000, 1_000, 120_000),
        idleTimeoutMillis: 10_000,
        max: envInt("DB_POOL_MAX", 3, 1, 20),
        query_timeout: envInt("DB_QUERY_TIMEOUT_MS", 5_000, 1_000, 300_000),
      }
    : {
        // Never connected when hasDatabase is false. A short timeout keeps a
        // stray direct query from holding a serverless invocation open.
        connectionString:
          "postgresql://al-muhandis:unavailable@127.0.0.1:1/al_muhandis",
        connectionTimeoutMillis: 1_000,
        max: 1,
      },
);

pool.on("error", (error) => {
  // Idle-client errors must not crash the process.
  console.error("[db] idle pool error:", error.message);
});

const realDb = drizzle(pool, { schema });

export const db: typeof realDb = hasDatabase
  ? realDb
  : new Proxy({} as typeof realDb, {
      get() {
        throw new DatabaseUnavailableError();
      },
    });

export * from "./schema";
export * from "./grades";
