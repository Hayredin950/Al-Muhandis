import { hasDatabase, pool } from "@workspace/db";

export interface DatabaseHealth {
  /** DATABASE_URL is present in the environment. */
  configured: boolean;
  /** A connection and a trivial query succeeded. */
  reachable: boolean;
  /** The core content tables exist (migrations have run). */
  schemaReady: boolean;
  /** Postgres SQLSTATE, when a probe failed. Never contains the URL. */
  errorCode?: string;
  checkedAt: string;
}

const CACHE_TTL_MS = 30_000;

let cached: { at: number; value: DatabaseHealth } | null = null;
let inflight: Promise<DatabaseHealth> | null = null;

function now(): string {
  return new Date().toISOString();
}

function unconfigured(): DatabaseHealth {
  return {
    configured: false,
    reachable: false,
    schemaReady: false,
    checkedAt: now(),
  };
}

async function probe(): Promise<DatabaseHealth> {
  if (!hasDatabase) return unconfigured();

  try {
    const result = await pool.query(
      `SELECT
         to_regclass('public.surahs')  AS surahs,
         to_regclass('public.ayahs')   AS ayahs,
         to_regclass('public.hadiths') AS hadiths`,
    );
    const row = result.rows[0] as
      | { surahs: string | null; ayahs: string | null; hadiths: string | null }
      | undefined;
    return {
      configured: true,
      reachable: true,
      schemaReady: Boolean(row?.surahs && row?.ayahs && row?.hadiths),
      checkedAt: now(),
    };
  } catch (error: unknown) {
    const candidate = error as { code?: string };
    return {
      configured: true,
      reachable: false,
      schemaReady: false,
      errorCode: candidate?.code ?? "unknown",
      checkedAt: now(),
    };
  }
}

/**
 * Cached, non-secret database probe.
 *
 * Serverless functions are short-lived and Neon may be asleep, so a probe on
 * every request would be wasteful and would amplify cold starts. A 30 s cache
 * is enough to keep `/api/status` honest without slowing the reader.
 */
export async function getDatabaseHealth(force = false): Promise<DatabaseHealth> {
  if (!hasDatabase) return unconfigured();
  if (!force && cached && Date.now() - cached.at < CACHE_TTL_MS) {
    return cached.value;
  }
  if (inflight) return inflight;

  inflight = probe()
    .then((value) => {
      cached = { at: Date.now(), value };
      return value;
    })
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** True only when the database is configured, reachable, and migrated. */
export async function databaseUsable(): Promise<boolean> {
  const health = await getDatabaseHealth();
  return health.reachable && health.schemaReady;
}

/** Test helper: forget the cached result. */
export function resetDatabaseHealthCache(): void {
  cached = null;
  inflight = null;
}
