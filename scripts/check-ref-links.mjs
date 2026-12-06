#!/usr/bin/env node
/**
 * Guard: every reader link must come from src/lib/refs.ts.
 *
 * Fails on hand-built reader URLs in JSX `href`/`to` props, `navigate()` calls
 * and template literals that point at /surah, /quran, /hadith or /narrators.
 *
 * Files that legitimately define the scheme (the helper itself and the router
 * that declares legacy redirects) are allow-listed by path, not by pattern.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";

const ROOT = process.cwd();
const SRC = join(ROOT, "artifacts", "al-muhandis", "src");

const ALLOW_FILES = new Set([
  "artifacts/al-muhandis/src/lib/refs.ts",
  "artifacts/al-muhandis/src/App.tsx",
]);

// Sub-routes that are not the /hadith/:collection/:number reader.
const HADITH_SUBROUTES = /^\/hadith\/(?:grade|weak|flashcards|hadeethenc|search|summary)(?:\/|$)/;

const RULES = [
  {
    id: "legacy-surah",
    re: /["'`]\/surah(?:\/|["'`])/,
    why: "/surah links are legacy; use quranHref/refToUrl.",
  },
  {
    id: "quran-query-ayah",
    re: /\/quran\/[^\s"'`]*\?ayah=/,
    why: "?ayah= is legacy; use quranHref(surah, ayah).",
  },
  {
    id: "quran-template",
    re: /["'`]\/quran\/\$\{/,
    why: "Hand-built /quran path; use quranHref/refToUrl.",
  },
  {
    id: "hadith-reader-template",
    re: /["'`]\/hadith\/\$\{[^}]+\}\/\$\{/,
    why: "Hand-built /hadith/:collection/:number; use hadithHref.",
  },
  {
    id: "hadith-collection-template",
    re: /["'`]\/hadith\/\$\{[^}]+\}["'`]/,
    why: "Hand-built /hadith/:collection; use collectionHref.",
  },
  {
    id: "narrator-template",
    re: /["'`]\/narrators\/\$\{/,
    why: "Hand-built /narrators/:id; use narratorHref.",
  },
];

// Only inspect places that produce a link. API fetches in lib/*.ts are fine.
const LINK_CONTEXT = /(?:\bhref\s*=|\bto\s*=|navigate\s*\(|redirect\s*\(|setLocation\s*\(|window\.location(?:\.href)?\s*=)/;

function walk(dir) {
  const out = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    const stat = statSync(full);
    if (stat.isDirectory()) out.push(...walk(full));
    else if (/\.(ts|tsx)$/.test(entry)) out.push(full);
  }
  return out;
}

const failures = [];
for (const file of walk(SRC)) {
  const rel = relative(ROOT, file).split(sep).join("/");
  if (ALLOW_FILES.has(rel)) continue;
  const text = readFileSync(file, "utf8");
  const lines = text.split(/\r?\n/);
  lines.forEach((line, index) => {
    if (!LINK_CONTEXT.test(line)) return;
    for (const rule of RULES) {
      const match = line.match(rule.re);
      if (!match) continue;
      const snippet = (match[0] ?? "").replace(/^[\s"'`]+/, "");
      if (rule.id.startsWith("hadith-") && HADITH_SUBROUTES.test(snippet)) continue;
      failures.push({ rel, line: index + 1, rule: rule.id, why: rule.why, text: line.trim() });
    }
  });
}

if (failures.length > 0) {
  console.error("Hand-built reader links found:\n");
  for (const f of failures) {
    console.error(`  ${f.rel}:${f.line}  [${f.rule}]`);
    console.error(`    ${f.text}`);
    console.error(`    → ${f.why}\n`);
  }
  console.error(`${failures.length} violation(s). Use src/lib/refs.ts.`);
  process.exit(1);
}

console.log("check-ref-links: no hand-built reader URLs found.");
