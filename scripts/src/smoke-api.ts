/**
 * API smoke test that runs with and without a database.
 *
 * Starts the Express app on an ephemeral port and checks the contract the
 * frontend depends on: JSON everywhere, /api/status is honest about the data
 * mode, and the no-database path serves the attributed demo snapshot instead
 * of crashing or returning the SPA HTML shell.
 *
 * Run: pnpm --filter @workspace/scripts run smoke-api
 */
import assert from "node:assert/strict";
import type { AddressInfo } from "node:net";
import app from "../../artifacts/api-server/src/app";

const server = app.listen(0);
await new Promise<void>((resolve) => server.once("listening", resolve));
const port = (server.address() as AddressInfo).port;
const base = `http://127.0.0.1:${port}`;

const failures: string[] = [];

async function request(path: string) {
  const response = await fetch(`${base}${path}`);
  const contentType = response.headers.get("content-type") ?? "";
  const text = await response.text();
  let body: unknown = null;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`${path} returned non-JSON: ${text.slice(0, 120)}`);
  }
  return { response, contentType, body };
}

async function check(
  path: string,
  expectedStatus: number,
  validate: (body: unknown) => void,
): Promise<void> {
  const { response, contentType, body } = await request(path);
  assert.equal(response.status, expectedStatus, `${path} status`);
  assert.match(contentType, /application\/json/, `${path} content-type`);
  validate(body);
  console.log(`ok  ${response.status} ${path}  ${contentType.split(";")[0]}`);
}

try {
  await check("/api/status", 200, (body) => {
    const data = body as {
      status?: string;
      mode?: string;
      database?: boolean;
      ai?: boolean;
      demo?: { label?: string; coverage?: { ayahs?: number } } | null;
    };
    assert.equal(data.status, "ok");
    assert.ok(["database", "demo"].includes(String(data.mode)), "mode is known");
    assert.equal(typeof data.database, "boolean");
    assert.equal(typeof data.ai, "boolean");
    if (data.mode === "demo") {
      assert.equal(data.demo?.label, "Demo subset", "demo label is honest");
      assert.ok((data.demo?.coverage?.ayahs ?? 0) > 0, "demo has ayahs");
    }
  });

  await check("/api/healthz", 200, (body) => {
    const data = body as { status?: string; database?: boolean; ai?: boolean };
    assert.equal(data.status, "ok");
    assert.equal(typeof data.database, "boolean");
    assert.equal(typeof data.ai, "boolean");
  });

  await check("/api/does-not-exist", 404, (body) => {
    assert.equal((body as { code?: string }).code, "not_found");
  });

  const { body: statusBody } = await request("/api/status");
  const status = statusBody as { database?: boolean };

  if (!status.database) {
    // Demo mode: real, attributed content, never an empty shell.
    const surahs = await check("/api/quran/surahs", 200, (body) => {
      assert.ok(Array.isArray(body), "surah list is an array");
      assert.equal((body as unknown[]).length, 114, "all 114 surah metadata");
    });
    void surahs;

    await check("/api/quran/surahs/1/ayahs", 200, (body) => {
      assert.ok(Array.isArray(body));
      assert.equal((body as unknown[]).length, 7, "Al-Fatihah has 7 ayahs");
      const first = (body as Array<{ arabicText?: string; translation?: string }>)[0];
      assert.ok(first?.arabicText, "arabic text preserved");
      assert.ok(first?.translation, "translation present");
    });

    await check("/api/hadith/summary", 200, (body) => {
      const data = body as { totalHadiths?: number; demo?: boolean };
      assert.equal(data.demo, true);
      assert.ok((data.totalHadiths ?? 0) > 0);
    });

    await check("/api/hadith/collections", 200, (body) => {
      assert.ok(Array.isArray(body));
      assert.equal((body as unknown[]).length, 1);
    });

    await check("/api/hadith/collections/hadeethenc/hadiths", 200, (body) => {
      const data = body as { hadiths?: unknown[]; total?: number };
      assert.ok((data.hadiths?.length ?? 0) > 0);
      assert.ok((data.total ?? 0) > 0);
    });

    await check("/api/search?q=mercy", 200, (body) => {
      const data = body as { ayahs?: unknown[]; hadiths?: unknown[] };
      assert.ok(Array.isArray(data.ayahs));
      assert.ok(Array.isArray(data.hadiths));
    });

    const { response } = await request("/api/quran/surahs");
    assert.equal(
      response.headers.get("x-al-muhandis-data-mode"),
      "demo",
      "demo header present",
    );

    // Outside the snapshot: honest limited response, not invented data.
    await check("/api/quran/surahs/3/ayahs", 404, (body) => {
      assert.equal((body as { code?: string }).code, "demo_subset_limited");
    });

    // AI routes must fail clearly, not crash.
    await check("/api/ai/chat", 503, (body) => {
      assert.equal((body as { code?: string }).code, "ai_unavailable");
    });
  } else {
    await check("/api/quran/surahs", 200, (body) => {
      assert.ok(Array.isArray(body), "surah list is an array");
    });
    await check("/api/hadith/summary", 200, (body) => {
      assert.equal(typeof body, "object");
    });
  }
} catch (error) {
  failures.push(error instanceof Error ? error.message : String(error));
  console.error("FAIL", failures.at(-1));
} finally {
  server.close();
}

if (failures.length > 0) {
  process.exit(1);
}
console.log("\nAPI smoke test passed.");
