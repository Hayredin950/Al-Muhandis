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

function createPool(connectionString: string, maxDefault: number): pg.Pool {
  return new Pool({
    connectionString,
    // Serverless: never hold an invocation open on a dead database.
    // Seeding scripts can raise these with DB_CONNECT_TIMEOUT_MS /
    // DB_QUERY_TIMEOUT_MS. The default query budget covers the slowest
    // full-text search paths (broad OR queries over the hadith corpus)
    // without letting a dead database pin a function for long.
    connectionTimeoutMillis: envInt("DB_CONNECT_TIMEOUT_MS", 5_000, 1_000, 120_000),
    idleTimeoutMillis: 10_000,
    max: envInt("DB_POOL_MAX", maxDefault, 1, 20),
    query_timeout: envInt("DB_QUERY_TIMEOUT_MS", 15_000, 1_000, 300_000),
  });
}

export const pool = databaseUrl
  ? createPool(databaseUrl, 3)
  : new Pool({
      // Never connected when hasDatabase is false. A short timeout keeps a
      // stray direct query from holding a serverless invocation open.
      connectionString:
        "postgresql://al-muhandis:unavailable@127.0.0.1:1/al_muhandis",
      connectionTimeoutMillis: 1_000,
      max: 1,
    });

pool.on("error", (error) => {
  // Idle-client errors must not crash the process.
  console.error("[db] idle pool error:", error.message);
});

/**
 * Optional second Postgres for the large read-only hadith-kg graph tables.
 *
 * Cross-database SQL joins are impossible, so the graph API treats this as a
 * key/value store: mapping rows stay in the main database, and graph rows are
 * fetched by `kg_group_id`. When `GRAPH_DATABASE_URL` is unset the main pool is
 * reused, so single-database deployments keep working unchanged.
 */
export const graphDatabaseUrl = process.env.GRAPH_DATABASE_URL;
export const hasGraphDatabase = Boolean(graphDatabaseUrl);
export const graphPool =
  graphDatabaseUrl && graphDatabaseUrl !== databaseUrl
    ? createPool(graphDatabaseUrl, 2)
    : pool;

if (graphPool !== pool) {
  graphPool.on("error", (error) => {
    console.error("[db] idle graph-pool error:", error.message);
  });
}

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
