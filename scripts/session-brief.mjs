#!/usr/bin/env node
/**
 * One-command resume brief for Al-Muhandis.
 *
 * Combines the committed project memory (TASKS.md, SESSION.md,
 * .agent/state.json) with live git state so a new session, a compacted
 * session, or a fresh clone on another machine can land in the right place
 * without replaying the conversation.
 *
 * No dependencies. Safe to run before `pnpm install`.
 *
 *   node scripts/session-brief.mjs
 *   pnpm session:brief
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);

const line = (char = "─") => char.repeat(72);
const out = [];
const say = (value = "") => out.push(value);

function git(args) {
  try {
    return execFileSync("git", args, {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }).trim();
  } catch {
    return "";
  }
}

function read(path) {
  try {
    return readFileSync(resolve(ROOT, path), "utf8");
  } catch {
    return "";
  }
}

function section(text, heading) {
  const pattern = new RegExp(`^## ${heading}\\s*$`, "m");
  const match = pattern.exec(text);
  if (!match) return "";
  const start = match.index + match[0].length;
  const rest = text.slice(start);
  const end = rest.search(/^##\s/m);
  return (end === -1 ? rest : rest.slice(0, end)).replace(/^[\s-]+|[\s-]+$/g, "");
}

/* ------------------------------------------------------------------ state */

let state = {};
try {
  state = JSON.parse(read(".agent/state.json") || "{}");
} catch {
  say("⚠  .agent/state.json is not valid JSON — falling back to git + markdown.");
}

const author = state.author ?? { name: "Hayredin950", email: "hayredin.950@gmail.com" };
const liveUrl = state.live?.url ?? "https://al-muhandis.vercel.app/";
const repoUrl = state.repo?.url ?? "https://github.com/Hayredin950/Al-Muhandis";

/* -------------------------------------------------------------------- git */

const branch = git(["rev-parse", "--abbrev-ref", "HEAD"]) || "(unknown)";
const head = git(["rev-parse", "--short", "HEAD"]) || "(no commits)";
const headFull = git(["rev-parse", "HEAD"]);
const subject = git(["log", "-1", "--format=%s"]);
const lastCommits = git(["log", "-5", "--format=%h %ad %s", "--date=short"]);
const dirty = git(["status", "--porcelain"]);
const remote = git(["remote", "get-url", "origin"]);
const configName = git(["config", "user.name"]);
const configEmail = git(["config", "user.email"]);
const aheadBehind = git(["rev-list", "--left-right", "--count", "HEAD...@{u}"]);
const upstream = git(["rev-parse", "--abbrev-ref", "--symbolic-full-name", "@{u}"]);

/* ------------------------------------------------------------------ tasks */

const tasks = read("TASKS.md");
const taskBlocks = tasks.split(/^### /m).filter((block) => /^T-\d+/.test(block));
const parsed = taskBlocks.map((block) => {
  const title = block.split("\n", 1)[0].trim();
  const status = (/\*\*Status:\*\*\s*(.+)/.exec(block)?.[1] ?? "unknown").trim();
  const id = /^(T-\d+)/.exec(title)?.[1] ?? "T-???";
  return { id, title, status };
});
const statusOf = (task) => {
  const s = task.status.toLowerCase();
  if (s.startsWith("done")) return "done";
  if (s.startsWith("blocked")) return "blocked";
  if (s.startsWith("in progress")) return "in progress";
  return "not started";
};
const groups = { "in progress": [], blocked: [], "not started": [], done: [] };
for (const task of parsed) groups[statusOf(task)].push(task);

// The `## Done` section keeps one-line bullets instead of full `###` blocks.
const doneSection = section(tasks, "Done");
const seen = new Set(parsed.map((task) => task.id));
for (const match of doneSection.matchAll(/^- \*\*(T-\d+)\*\*\s*(.*)$/gm)) {
  const [, id, title] = match;
  if (seen.has(id)) continue;
  seen.add(id);
  groups.done.push({ id, title: `${id} — ${title.replace(/^—\s*/, "")}`, status: "Done" });
}

/* -------------------------------------------------------------- checkpoints */

const session = read("SESSION.md");
const checkpointMatches = [...session.matchAll(/^## (\d{4}-\d{2}-\d{2}.*)$/gm)];
let latest = "";
if (checkpointMatches.length > 0) {
  const start = checkpointMatches[0].index;
  const after = session.slice(start + checkpointMatches[0][0].length);
  const end = after.search(/\n##\s|\n---\s*\n##\s/);
  latest = (end === -1 ? after : after.slice(0, end)).trim();
  const maxLines = 34;
  const lines = latest.split("\n");
  if (lines.length > maxLines) {
    latest = `${lines.slice(0, maxLines).join("\n")}\n… (full entry in SESSION.md)`;
  }
}

/* --------------------------------------------------------------- user asks */

const asksText = read("USER-ASKS.md");
const askRows = [...asksText.matchAll(/^\|\s*(A-\d+)\s*\|([^|]*)\|([^|]*)\|([^|]*)\|/gm)]
  .map((match) => {
    const [, id, ask, status, tracked] = match;
    const raw = status.replace(/[*`]/g, "").trim();
    const lower = raw.toLowerCase();
    let state = "pending";
    if (lower.includes("deferred")) state = "deferred";
    else if (lower.includes("blocked")) state = "blocked";
    else if (lower.includes("in progress")) state = "in progress";
    else if (lower.includes("pending")) state = "pending";
    else if (lower.includes("answered")) state = "answered";
    else if (lower.includes("done")) state = "done";
    return {
      id,
      ask: ask.replace(/[*`]/g, "").trim(),
      raw,
      state,
      tracked: tracked.replace(/[*`]/g, "").trim(),
    };
  });
const openAsks = askRows.filter((row) =>
  ["pending", "in progress", "blocked"].includes(row.state),
);

/* --------------------------------------------------------------- env names */

function envNamesFromFile(path) {
  const text = read(path);
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#") && l.includes("="))
    .map((l) => l.split("=")[0].trim());
}

const present = new Set(Object.keys(process.env));
for (const name of envNamesFromFile(".env")) present.add(name);

const envGroups = state.envRequired ?? {};
const envNames = [...new Set(Object.values(envGroups).flat())];
const envStatus = envNames.map((name) => ({
  name,
  present: present.has(name),
  group: Object.entries(envGroups)
    .filter(([, list]) => list.includes(name))
    .map(([group]) => group)
    .join(", "),
}));

/* ----------------------------------------------------------------- output */

say(line("═"));
say(`  ${state.project ?? "Al-Muhandis"} — session brief`);
say(`  ${new Date().toISOString().replace("T", " ").slice(0, 19)} UTC`);
say(line("═"));
say();
say(`Live:   ${liveUrl}`);
say(`Repo:   ${repoUrl}`);
say(`Deploy: ${state.live?.deployMode === "github-push" ? "git push to main → Vercel auto-deploy" : "see AGENTS.md § Deployment"}`);
say();

say("GIT");
say(line());
say(`Branch:   ${branch}${upstream ? `  (upstream ${upstream})` : "  (no upstream)"}`);
say(`HEAD:     ${head}  ${subject}`);
if (aheadBehind) {
  const [ahead, behind] = aheadBehind.split(/\s+/);
  if (ahead !== "0" || behind !== "0") say(`Sync:     ${ahead} ahead, ${behind} behind upstream`);
}
say(`Identity: ${configName || "(unset)"} <${configEmail || "(unset)"}>`);
if (`${configName} <${configEmail}>` !== `${author.name} <${author.email}>`) {
  say(`⚠  Expected ${author.name} <${author.email}>. Fix with:`);
  say(`   git config user.name "${author.name}" && git config user.email "${author.email}"`);
}
if (!remote) say("⚠  No `origin` remote configured.");
say();
say("Recent commits:");
say(lastCommits ? lastCommits.replace(/^/gm, "  ") : "  (none)");
say();
if (dirty) {
  const files = dirty.split("\n");
  say(`⚠  Working tree has ${files.length} uncommitted change(s):`);
  for (const file of files.slice(0, 12)) say(`  ${file}`);
  if (files.length > 12) say(`  … and ${files.length - 12} more`);
} else {
  say("Working tree: clean");
}
say();

if (state.verified?.commit) {
  if (headFull && !headFull.startsWith(state.verified.commit)) {
    const since = git(["rev-list", "--count", `${state.verified.commit}..HEAD`]);
    say(`Last verified: ${state.verified.commit} (${since || "?"} commit(s) since).`);
    say(`  Inspect what changed: git log --oneline ${state.verified.commit}..HEAD`);
    say();
  } else if (headFull) {
    say(`Last verified: HEAD (${state.verified.commit}).`);
    say();
  }
}

say("FOCUS");
say(line());
const focus = state.currentFocus || section(tasks, "Current focus") || "(not recorded)";
say(focus);
say();
say(
  `Tasks: ${groups["in progress"].length} in progress · ${groups.blocked.length} blocked · ` +
    `${groups["not started"].length} not started · ${groups.done.length} done`,
);
for (const task of groups["in progress"].slice(0, 5)) say(`  ▶ ${task.id}  ${task.title.replace(/^T-\d+ — /, "")}`);
for (const task of groups.blocked.slice(0, 5)) say(`  ■ ${task.id}  ${task.title.replace(/^T-\d+ — /, "")} — ${task.status}`);
for (const task of groups["not started"].slice(0, 4)) say(`  ○ ${task.id}  ${task.title.replace(/^T-\d+ — /, "")}`);
if (groups["not started"].length > 4) say(`  … ${groups["not started"].length - 4} more in TASKS.md`);
say();

/* ------------------------------------------------------------ user asks */

say("USER ASKS");
say(line());
if (askRows.length === 0) {
  say("  ⚠  USER-ASKS.md missing or unparsable — log every request there.");
} else if (openAsks.length === 0) {
  say(`  All ${askRows.length} recorded asks are Done, Answered, or Deferred.`);
} else {
  say(
    `  ${openAsks.length} open of ${askRows.length} recorded — answer or defer each before stopping:`,
  );
  for (const row of openAsks.slice(0, 8)) {
    const ask = row.ask.length > 64 ? `${row.ask.slice(0, 61)}…` : row.ask;
    say(`  ! ${row.id}  [${row.raw}]  ${ask}`);
  }
  if (openAsks.length > 8) say(`  … ${openAsks.length - 8} more in USER-ASKS.md`);
}
say();

/* --------------------------------------------------------------- claims */

let claims = [];
try {
  claims = JSON.parse(read(".agent/claims.json") || "{}").claims ?? [];
} catch {
  say("⚠  .agent/claims.json is not valid JSON.");
}
if (claims.length > 0) {
  say("CLAIMS (active unless marked STALE)");
  say(line());
  const now = Date.now();
  for (const claim of [...claims].sort((a, b) => a.task.localeCompare(b.task))) {
    const stale = !claim.expiresAt || Date.parse(claim.expiresAt) < now;
    const expires = claim.expiresAt
      ? new Date(claim.expiresAt).toISOString().slice(0, 16).replace("T", " ")
      : "never";
    say(
      `  ${claim.task}  ${claim.owner}  ${claim.branch ?? ""}  until ${expires}${stale ? "  STALE" : ""}`,
    );
  }
  const orphaned = claims.filter((claim) => {
    const task = parsed.find((entry) => entry.id === claim.task);
    return task && statusOf(task) === "done";
  });
  if (orphaned.length > 0) {
    say(`  ⚠  claims on completed tasks: ${orphaned.map((c) => c.task).join(", ")} — release them.`);
  }
  const uncovered = parsed.filter(
    (task) => statusOf(task) === "in progress" && !claims.some((claim) => claim.task === task.id),
  );
  if (uncovered.length > 0) {
    say(`  ⚠  in progress with no claim: ${uncovered.map((t) => t.id).join(", ")} — claim or release.`);
  }
  say();
} else {
  say("CLAIMS");
  say(line());
  say("  none — everything is free; claim before you edit.");
  say();
}

if (latest) {
  say("LATEST CHECKPOINT");
  say(line());
  say(latest);
  say();
}

if (Array.isArray(state.nextActions) && state.nextActions.length > 0) {
  say("NEXT ACTIONS");
  say(line());
  state.nextActions.forEach((action, index) => say(`${index + 1}. ${action}`));
  say();
}

if (Array.isArray(state.blockers) && state.blockers.length > 0) {
  say("BLOCKERS");
  say(line());
  for (const blocker of state.blockers) say(`- ${blocker}`);
  say();
}

if (envStatus.length > 0) {
  say("ENVIRONMENT (names only — values are never printed)");
  say(line());
  for (const env of envStatus) {
    say(`  ${env.present ? "✓" : "·"} ${env.name}${env.group ? `  (${env.group})` : ""}`);
  }
  const missing = envStatus.filter((env) => !env.present).length;
  say(`  ${missing === 0 ? "All listed variables are present." : `${missing} of ${envStatus.length} missing — features that need them stay disabled.`}`);
  say();
}

say("RESUME PROTOCOL");
say(line());
say("1. Read USER ASKS above — every open row is owed to the user, even if the newest message did not mention it.");
say("2. Read the LATEST CHECKPOINT above.");
say("3. Read `TASKS.md` for the full task + acceptance criteria.");
say("4. Confirm live state with `git log -3` and `git status`; trust git over any summary.");
say(`5. Continue NEXT ACTIONS. Commit as ${author.name} <${author.email}> and push.`);
say("6. Before stopping, reconcile USER-ASKS.md, append a SESSION.md checkpoint, update .agent/state.json and TASKS.md, then commit.");
say();
say(line("═"));

process.stdout.write(`${out.join("\n")}\n`);
