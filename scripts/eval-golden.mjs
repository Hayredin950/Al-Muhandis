#!/usr/bin/env node
/**
 * Golden-query evaluation for Al-Muhandis unified search.
 *
 * Reads scripts/eval/golden-queries.json and calls the live (or local) search
 * API. A row passes when every expected reference appears within topK, and
 * when `best` is set the first result must equal it. This is a relevance gate,
 * not a religious-accuracy certificate: each expected row was checked against
 * the database text, and a domain reviewer should still confirm the framing.
 *
 * Usage:
 *   node scripts/eval-golden.mjs
 *   node scripts/eval-golden.mjs --base http://localhost:5173 --k 10
 *   node scripts/eval-golden.mjs --dry
 *   node scripts/eval-golden.mjs --json golden-eval.json
 */
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {
    base: "https://al-muhandis.vercel.app",
    k: 10,
    concurrency: 2,
    delayMs: 120,
    dry: false,
    json: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => argv[++i];
    if (arg === "--base") args.base = next();
    else if (arg === "--k") args.k = Number(next());
    else if (arg === "--concurrency") args.concurrency = Math.max(1, Number(next()));
    else if (arg === "--delay") args.delayMs = Math.max(0, Number(next()));
    else if (arg === "--json") args.json = next();
    else if (arg === "--dry") args.dry = true;
    else if (arg === "--help" || arg === "-h") {
      console.log("See the header of scripts/eval-golden.mjs for usage.");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function hadithRef(h) {
  return `${h.collectionId}:${h.hadithNumber}`;
}
function ayahRef(a) {
  return `${a.surahId}:${a.ayahNumber}`;
}

async function fetchResults(base, row, k) {
  const type = row.type ?? "all";
  const url = `${base.replace(/\/$/, "")}/api/search?type=${encodeURIComponent(type)}&q=${encodeURIComponent(row.query)}`;
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = await response.json();
  const hadiths = (data.hadiths ?? []).slice(0, k).map(hadithRef);
  const ayahs = (data.ayahs ?? []).slice(0, k).map(ayahRef);
  return { hadiths, ayahs, total: data.total ?? 0 };
}

async function evaluateRow(row, args) {
  const topK = Math.max(1, Math.min(args.k, row.topK ?? args.k));
  const observed = await fetchResults(args.base, row, topK);
  const expectedHadithAll = row.hadithAll ?? [];
  const expectedHadithAny = row.hadith ?? [];
  const expectedAyahAll = row.ayahAll ?? [];
  const expectedAyahAny = row.ayah ?? [];
  const missing = [
    ...expectedHadithAll.filter((ref) => !observed.hadiths.includes(ref)),
    ...expectedAyahAll.filter((ref) => !observed.ayahs.includes(ref)),
  ];
  if (expectedHadithAny.length > 0 && !expectedHadithAny.some((ref) => observed.hadiths.includes(ref))) {
    missing.push(`any(${expectedHadithAny.join("|")})`);
  }
  if (expectedAyahAny.length > 0 && !expectedAyahAny.some((ref) => observed.ayahs.includes(ref))) {
    missing.push(`any(${expectedAyahAny.join("|")})`);
  }
  const actualBest = observed.hadiths[0] ?? observed.ayahs[0] ?? null;
  const bestOk = row.best ? actualBest === row.best : true;
  return {
    id: row.id,
    query: row.query,
    lang: row.lang,
    expected: [...expectedHadithAll, ...expectedHadithAny, ...expectedAyahAll, ...expectedAyahAny],
    missing,
    best: row.best ?? null,
    actualBest,
    bestOk,
    hit: missing.length === 0 && bestOk,
    top: observed.hadiths.slice(0, 3),
    topAyahs: observed.ayahs.slice(0, 3),
    total: observed.total,
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const datasetPath = path.join(here, "eval", "golden-queries.json");
  const dataset = JSON.parse(await readFile(datasetPath, "utf8"));
  const rows = dataset.queries ?? [];

  if (rows.length === 0) {
    console.error("No queries found in scripts/eval/golden-queries.json");
    process.exit(2);
  }

  const ids = new Set();
  for (const row of rows) {
    if (!row.id || ids.has(row.id)) {
      console.error(`Duplicate or missing id: ${row.id}`);
      process.exit(2);
    }
    ids.add(row.id);
    if (
      !row.query ||
      (!row.hadith?.length &&
        !row.hadithAll?.length &&
        !row.ayah?.length &&
        !row.ayahAll?.length)
    ) {
      console.error(`Malformed row ${row.id}: needs query and hadith/ayah expectation`);
      process.exit(2);
    }
  }

  console.log(`Golden set: ${rows.length} queries (${dataset.reviewStatus ?? "no review note"})`);
  if (args.dry) {
    console.log("Dry run only; dataset validated, no network calls made.");
    process.exit(0);
  }

  console.log(`Target: ${args.base} · k=${args.k} · concurrency=${args.concurrency}`);
  const results = new Array(rows.length);
  let cursor = 0;

  async function worker() {
    while (cursor < rows.length) {
      const index = cursor;
      cursor += 1;
      const row = rows[index];
      try {
        results[index] = await evaluateRow(row, args);
      } catch (error) {
        results[index] = {
          id: row.id,
          query: row.query,
          lang: row.lang,
          expected: [...(row.hadith ?? []), ...(row.ayah ?? [])],
          missing: [...(row.hadith ?? []), ...(row.ayah ?? [])],
          hit: false,
          top: [],
          topAyahs: [],
          error: error instanceof Error ? error.message : String(error),
        };
      }
      if (args.delayMs > 0) await sleep(args.delayMs);
    }
  }

  await Promise.all(Array.from({ length: args.concurrency }, worker));

  const passed = results.filter((r) => r.hit);
  const recall = passed.length / results.length;

  for (const result of results) {
    const status = result.hit ? "PASS" : "FAIL";
    const detail = result.hit
      ? `best=${result.actualBest ?? "—"}`
      : `missing=${result.missing.join(",") || "—"} got=${(result.top ?? []).join(",") || "—"}` +
        (result.bestOk === false ? ` expectedBest=${result.best} actualBest=${result.actualBest}` : "") +
        (result.error ? ` error=${result.error}` : "");
    console.log(`${status} ${result.id} [${result.lang}] ${result.query} · ${detail}`);
  }

  console.log(`\nRecall (all expected refs found): ${(recall * 100).toFixed(1)}% (${passed.length}/${results.length})`);

  if (args.json) {
    await writeFile(args.json, JSON.stringify({ generatedAt: new Date().toISOString(), base: args.base, recall, results }, null, 2));
    console.log(`Wrote ${args.json}`);
  }

  if (recall < 1) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
