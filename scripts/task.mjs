#!/usr/bin/env node
/**
 * Task claims — the coordination lock for parallel contributors.
 *
 * The backlog lives in TASKS.md. This script keeps a small, committed claim
 * file (`.agent/claims.json`) so two people never pick the same task, and so a
 * newcomer can see who is doing what, on which branch, until when.
 *
 *   pnpm task status
 *   pnpm task suggest
 *   pnpm task claim T-018 --branch feat/t018-demo --touches scripts,docs
 *   pnpm task release T-018
 *
 * Claims are advisory locks, not permissions: they work because contributors
 * commit and push them, and because stale claims expire.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
process.chdir(ROOT);

const CLAIMS_PATH = ".agent/claims.json";
const TASKS_PATH = "TASKS.md";
const now = Date.now();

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

function fail(message) {
  console.error(`\n✗ ${message}\n`);
  process.exit(1);
}

/* ------------------------------------------------------------------ args */

const argv = process.argv.slice(2);
const command = argv.find((arg) => !arg.startsWith("-")) ?? "status";
const positionals = argv.filter((arg) => !arg.startsWith("-") && arg !== command);
const flag = (name) => argv.includes(`--${name}`);
const option = (name, fallback = undefined) => {
  const index = argv.indexOf(`--${name}`);
  if (index === -1) return fallback;
  return argv[index + 1] && !argv[index + 1].startsWith("--") ? argv[index + 1] : fallback;
};

/* ----------------------------------------------------------------- tasks */

const taskText = read(TASKS_PATH);
if (!taskText) fail("TASKS.md is missing.");
const taskBlocks = taskText.split(/^### /m).filter((block) => /^T-\d+/.test(block));
const tasks = taskBlocks.map((block) => {
  const title = block.split("\n", 1)[0].trim();
  const id = /^(T-\d+)/.exec(title)?.[1] ?? title;
  const rawStatus = (/\*\*Status:\*\*\s*(.+)/.exec(block)?.[1] ?? "unknown").trim();
  const lower = rawStatus.toLowerCase();
  const status = lower.startsWith("done")
    ? "done"
    : lower.startsWith("blocked")
      ? "blocked"
      : lower.startsWith("in progress")
        ? "in progress"
        : "not started";
  const touches = (/\*\*Touches:\*\*\s*(.+)/.exec(block)?.[1] ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  return { id, title: title.replace(/^T-\d+\s*—\s*/, ""), status, rawStatus, touches };
});

const taskById = new Map(tasks.map((task) => [task.id, task]));

/* ---------------------------------------------------------------- claims */

let board = { schemaVersion: 1, updatedAt: new Date(now).toISOString(), claims: [] };
if (existsSync(resolve(ROOT, CLAIMS_PATH))) {
  try {
    board = { ...board, ...JSON.parse(read(CLAIMS_PATH)) };
  } catch {
    fail(".agent/claims.json is not valid JSON.");
  }
}
board.claims = Array.isArray(board.claims) ? board.claims : [];

const isStale = (claim) => !claim.expiresAt || Date.parse(claim.expiresAt) < now;
const owner = option("owner") || git(["config", "user.name"]) || "unknown";
const short = (value) => (value ? value.slice(0, 7) : "?");

function save() {
  board.updatedAt = new Date().toISOString();
  writeFileSync(resolve(ROOT, CLAIMS_PATH), `${JSON.stringify(board, null, 2)}\n`);
}

function activeClaims() {
  return board.claims.filter((claim) => !isStale(claim));
}

function normalizeTouch(value) {
  return value.trim().toLowerCase().replace(/^\.?\//, "").replace(/\/+$/, "");
}

function touchesOverlap(a, b) {
  const left = normalizeTouch(a);
  const right = normalizeTouch(b);
  if (!left || !right) return false;
  return (
    left === right ||
    left.startsWith(`${right}/`) ||
    right.startsWith(`${left}/`) ||
    left.split("/")[0] === right.split("/")[0]
  );
}

function conflictsFor(touches, exceptTask) {
  const conflicts = [];
  for (const claim of activeClaims()) {
    if (claim.task === exceptTask) continue;
    for (const mine of touches) {
      for (const theirs of claim.touches ?? []) {
        if (touchesOverlap(mine, theirs)) {
          conflicts.push({ task: claim.task, owner: claim.owner, mine, theirs });
        }
      }
    }
  }
  return conflicts;
}

/* --------------------------------------------------------------- output */

function printClaims() {
  const claims = [...board.claims].sort((a, b) => a.task.localeCompare(b.task));
  if (claims.length === 0) {
    console.log("No claims. Everything is free to pick up.\n");
    return;
  }
  console.log("TASK      OWNER              BRANCH                    EXPIRES     STATE");
  for (const claim of claims) {
    const expires = claim.expiresAt ? new Date(claim.expiresAt).toISOString().slice(0, 16).replace("T", " ") : "never";
    console.log(
      `${claim.task.padEnd(9)} ${String(claim.owner).padEnd(18)} ${String(claim.branch ?? "?").padEnd(25)} ${expires.padEnd(11)} ${isStale(claim) ? "STALE" : "active"}`,
    );
  }
  console.log("");
}

function printTaskLine(task) {
  const claim = board.claims.find((entry) => entry.task === task.id);
  const claimText = claim ? `  ← ${claim.owner}${isStale(claim) ? " (STALE)" : ""}` : "";
  const icon =
    task.status === "in progress" ? "▶" : task.status === "blocked" ? "■" : task.status === "done" ? "✓" : "○";
  console.log(`  ${icon} ${task.id}  ${task.title.padEnd(52)} ${task.status}${claimText}`);
}

/* --------------------------------------------------------------- commands */

if (command === "status" || command === "list") {
  console.log(`\nTasks — ${git(["rev-parse", "--short", "HEAD"]) || "no git"} · owner ${owner}\n`);
  for (const task of tasks) printTaskLine(task);
  console.log("");
  printClaims();
  const orphans = board.claims.filter((claim) => taskById.get(claim.task)?.status === "done");
  if (orphans.length > 0) {
    console.log(`⚠  Claims on completed tasks (release them): ${orphans.map((c) => c.task).join(", ")}\n`);
  }
  const unclaimed = tasks.filter(
    (task) => task.status === "in progress" && !board.claims.some((claim) => claim.task === task.id),
  );
  if (unclaimed.length > 0) {
    console.log(`⚠  In progress with no claim (possible orphan): ${unclaimed.map((t) => t.id).join(", ")}\n`);
  }
  process.exit(0);
}

if (command === "who") {
  const byOwner = new Map();
  for (const claim of activeClaims()) {
    byOwner.set(claim.owner, [...(byOwner.get(claim.owner) ?? []), claim]);
  }
  if (byOwner.size === 0) console.log("No active claims.\n");
  for (const [name, list] of byOwner) {
    console.log(`\n${name}`);
    for (const claim of list) {
      console.log(`  ${claim.task}  ${claim.branch ?? ""}  until ${claim.expiresAt ?? "never"}`);
      if (claim.note) console.log(`    ${claim.note}`);
    }
  }
  console.log("");
  process.exit(0);
}

if (command === "suggest") {
  const claimed = new Set(board.claims.map((claim) => claim.task));
  const candidates = tasks
    .filter((task) => task.status === "not started" || task.status === "in progress")
    .filter((task) => !claimed.has(task.id))
    .map((task) => {
      const claim = board.claims.find((entry) => entry.task === task.id);
      return { task, touches: claim?.touches ?? task.touches ?? [] };
    });

  console.log("\nUnclaimed tasks, in backlog order:\n");
  if (candidates.length === 0) console.log("  (none — claim something or add a task)\n");
  for (const { task } of candidates) {
    const conflicts = conflictsFor(task.touches ?? [], task.id);
    const note =
      conflicts.length > 0
        ? `  ⚠ shares area with ${[...new Set(conflicts.map((c) => `${c.task} (${c.owner})`))].join(", ")}`
        : "";
    console.log(`  ${task.id}  ${task.title}${note}`);
  }
  console.log("\nClaim one:  pnpm task claim <ID> --branch <branch> --touches <paths>\n");
  process.exit(0);
}

if (command === "claim") {
  const id = positionals[0];
  const task = taskById.get(id);
  if (!task) fail(`Unknown task "${id ?? ""}". Run \`pnpm task status\` for the list.`);
  if (task.status === "done" || task.status === "blocked") {
    fail(`${id} is ${task.status}. Pick an actionable task, or reopen it in TASKS.md first.`);
  }
  const existing = board.claims.find((claim) => claim.task === id);
  if (existing && !isStale(existing) && existing.owner !== owner) {
    fail(`${id} is claimed by ${existing.owner} until ${existing.expiresAt}. Ask them, or wait for it to expire.`);
  }
  if (existing && !isStale(existing) && existing.owner === owner && !flag("force")) {
    console.log(`\nYou already hold ${id}. Updating the claim.\n`);
  }

  const branch = option("branch") || git(["rev-parse", "--abbrev-ref", "HEAD"]) || "main";
  const hours = Number(option("hours", "6"));
  const touches = (option("touches", "") ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (touches.length === 0) touches.push(...task.touches);
  const conflicts = conflictsFor(touches, id);
  if (conflicts.length > 0) {
    console.log("\n⚠  Overlapping areas with active claims:");
    for (const conflict of conflicts) {
      console.log(`   ${conflict.task} (${conflict.owner}): ${conflict.mine} ↔ ${conflict.theirs}`);
    }
    console.log("   Coordinate in the PR/issue before editing the same files. Claims are advisory.\n");
    if (!flag("force")) {
      console.log("   Re-run with --force if you have agreed on a split.\n");
      process.exit(1);
    }
  }

  const claim = {
    task: id,
    owner,
    branch,
    startedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + hours * 3600_000).toISOString(),
    baseCommit: git(["rev-parse", "--short", "HEAD"]) || null,
    touches,
    note: option("note", null),
  };
  board.claims = board.claims.filter((entry) => entry.task !== id).concat(claim);
  save();
  console.log(`\n✓ Claimed ${id} (${task.title}) for ${owner}.`);
  console.log(`  Branch:  ${branch}`);
  console.log(`  Expires: ${claim.expiresAt}`);
  console.log(`  Touches: ${touches.join(", ") || "(unspecified)"}`);
  console.log(`\nNext: commit the claim so teammates see it, then push a small checkpoint often.`);
  console.log(`  git add ${CLAIMS_PATH} && git commit -m "chore(claim): ${id} ${owner}" && git push\n`);
  process.exit(0);
}

if (command === "release") {
  const id = positionals[0];
  if (!id) fail("Usage: pnpm task release <T-ID> [--force]");
  const claim = board.claims.find((entry) => entry.task === id);
  if (!claim) {
    console.log(`\n${id} is not claimed.\n`);
    process.exit(0);
  }
  if (claim.owner !== owner && !flag("force")) {
    fail(`${id} is held by ${claim.owner}. Use --force only after they agree.`);
  }
  board.claims = board.claims.filter((entry) => entry.task !== id);
  save();
  console.log(`\n✓ Released ${id} from ${claim.owner}.`);
  console.log(`  Commit it: git add ${CLAIMS_PATH} && git commit -m "chore(claim): release ${id}"\n`);
  process.exit(0);
}

fail(`Unknown command "${command}". Use: status | suggest | claim | release | who`);
