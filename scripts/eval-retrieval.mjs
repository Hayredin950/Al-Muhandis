#!/usr/bin/env node
/**
 * Retrieval evaluation for Al-Muhandis.
 *
 * Reads scripts/eval/questions.json, calls the live (or local) search API, and
 * reports recall@k and mean reciprocal rank for the expected Quran reference.
 * This is a retrieval gate, not a religious-accuracy certificate: the expected
 * verse is the canonical one for each question, and the dataset still needs a
 * domain reviewer before it can block a release.
 *
 * Usage:
 *   node scripts/eval-retrieval.mjs
 *   node scripts/eval-retrieval.mjs --base http://localhost:5173 --k 10
 *   node scripts/eval-retrieval.mjs --dry            # validate the dataset only
 *   node scripts/eval-retrieval.mjs --json eval.json
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const here = path.dirname(fileURLToPath(import.meta.url));

function parseArgs(argv) {
  const args = {
    base: "https://al-muhandis.vercel.app",
    k: 10,
    minRecall: 0.5,
    concurrency: 2,
    delayMs: 150,
    dry: false,
    json: null,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = () => argv[++i];
    if (arg === "--base") args.base = next();
    else if (arg === "--k") args.k = Number(next());
    else if (arg === "--min-recall") args.minRecall = Number(next());
    else if (arg === "--concurrency") args.concurrency = Math.max(1, Number(next()));
    else if (arg === "--delay") args.delayMs = Math.max(0, Number(next()));
    else if (arg === "--json") args.json = next();
    else if (arg === "--dry") args.dry = true;
    else if (arg === "--help" || arg === "-h") {
      console.log("See the header of scripts/eval-retrieval.mjs for usage.");
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      process.exit(2);
    }
  }
  return args;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchTopK(base, question, k) {
  const url = `${base.replace(/\/$/, "")}/api/search?type=quran&q=${encodeURIComponent(question)}`;
  const response = await fetch(url, { headers: { accept: "application/json" } });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} for "${question}"`);
  }
  const data = await response.json();
  return (data.ayahs ?? []).slice(0, k).map((ayah) => ({
    surah: Number(ayah.surahId),
    ayah: Number(ayah.ayahNumber),
    translation: String(ayah.translation ?? ""),
  }));
}

function rankOf(expected, rows) {
  const index = rows.findIndex(
    (row) => row.surah === expected.surah && row.ayah === expected.ayah,
  );
  return index === -1 ? 0 : index + 1;
}

async function evaluateRow(row, args) {
  const rows = await fetchTopK(args.base, row.question, args.k);
  const rank = rankOf(row, rows);
  return {
    id: row.id,
    question: row.question,
    expected: `${row.surah}:${row.ayah}`,
    rank,
    hit: rank > 0,
    top: rows.slice(0, 3).map((r) => `${r.surah}:${r.ayah}`),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const datasetPath = path.join(here, "eval", "questions.json");
  const dataset = JSON.parse(await readFile(datasetPath, "utf8"));
  const questions = dataset.questions ?? [];

  if (questions.length === 0) {
    console.error("No questions found in scripts/eval/questions.json");
    process.exit(2);
  }

  const ids = new Set();
  for (const row of questions) {
    if (!row.id || ids.has(row.id)) {
      console.error(`Duplicate or missing id: ${row.id}`);
      process.exit(2);
    }
    ids.add(row.id);
    if (!row.question || !Number.isInteger(row.surah) || !Number.isInteger(row.ayah)) {
      console.error(`Malformed row ${row.id}: needs question, surah, ayah`);
      process.exit(2);
    }
  }

  console.log(`Dataset: ${questions.length} questions (${dataset.reviewStatus ?? "no review note"})`);
  if (args.dry) {
    console.log("Dry run only; dataset validated, no network calls made.");
    process.exit(0);
  }

  console.log(`Target: ${args.base} · k=${args.k} · concurrency=${args.concurrency}`);
  const results = new Array(questions.length);
  let cursor = 0;

  async function worker() {
    while (cursor < questions.length) {
      const index = cursor;
      cursor += 1;
      const row = questions[index];
      try {
        results[index] = await evaluateRow(row, args);
      } catch (error) {
        results[index] = {
          id: row.id,
          question: row.question,
          expected: `${row.surah}:${row.ayah}`,
          rank: 0,
          hit: false,
          top: [],
          error: error instanceof Error ? error.message : String(error),
        };
      }
      if (args.delayMs > 0) await sleep(args.delayMs);
    }
  }

  await Promise.all(Array.from({ length: args.concurrency }, worker));

  const hits = results.filter((r) => r.hit);
  const recall = hits.length / results.length;
  const mrr =
    results.reduce((total, r) => total + (r.rank > 0 ? 1 / r.rank : 0), 0) /
    results.length;
  const top1 = results.filter((r) => r.rank === 1).length / results.length;

  for (const failure of results.filter((r) => !r.hit)) {
    console.log(
      `MISS ${failure.id} ${failure.expected} · ${failure.question}` +
        (failure.top?.length ? ` · got ${failure.top.join(", ")}` : "") +
        (failure.error ? ` · ${failure.error}` : ""),
    );
  }

  console.log("");
  console.log(`Questions: ${results.length}`);
  console.log(`Recall@${args.k}: ${(recall * 100).toFixed(1)}%  (${hits.length}/${results.length})`);
  console.log(`Top-1 accuracy: ${(top1 * 100).toFixed(1)}%`);
  console.log(`MRR: ${mrr.toFixed(3)}`);
  console.log(`Gate: recall@${args.k} >= ${(args.minRecall * 100).toFixed(0)}%`);

  if (args.json) {
    const { writeFile } = await import("node:fs/promises");
    await writeFile(
      args.json,
      JSON.stringify({ args, dataset: datasetPath, results, recall, mrr, top1 }, null, 2),
    );
    console.log(`Wrote ${args.json}`);
  }

  if (recall < args.minRecall) {
    console.error(`FAILED retrieval gate (${(recall * 100).toFixed(1)}% < ${(args.minRecall * 100).toFixed(0)}%)`);
    process.exit(1);
  }
  console.log("PASSED retrieval gate.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
