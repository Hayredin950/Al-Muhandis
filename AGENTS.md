# Agent instructions — Al-Muhandis

This file is the contract for any AI agent or contributor working in this
repository. Read it before making changes, and follow it even when the request
arrives in several messages over time.

---

## 0. Non-negotiables

### 0.1 Author identity (always)

Every commit and push to **Hayredin950/Al-Muhandis** must use the author's
identity:

```bash
git config user.name "Hayredin950"
git config user.email "hayredin.950@gmail.com"
```

- Never commit as `Surafel (Surafel750)`, `surafelkassa253@gmail.com`, or any
  other cached GitHub account.
- The credential helper may hold another account. Set the identity locally
  before committing, and verify afterward:

```bash
git log -1 --format='%an <%ae> | %cn <%ce>'
```

- If a push authenticates as a different GitHub user, stop and report it. Do not
  silently push under someone else's account.
- Do not rewrite the author's history without explicit approval.

### 0.2 Task tracking (always)

The repository keeps a living task ledger at [`TASKS.md`](./TASKS.md).

- **Before starting work**, read `TASKS.md` and pick up any open tasks relevant
  to the request.
- **Every new user request** must be written into `TASKS.md` as a task with:
  - a short ID (`T-001`, `T-002`, …),
  - status: `Not started`, `In progress`, `Blocked`, or `Done`,
  - acceptance criteria,
  - files/areas likely affected,
  - blockers or dependencies.
- **Update the status** when work starts, when it is blocked, and when it is
  finished. For `Done`, add the date and the commit hash.
- **Never delete** completed tasks. Append new tasks; keep history.
- Keep a short `## Current focus` section at the top so a new session knows what
  to do next.
- If a request is large, split it into smaller tasks and track each one.
- If the conversation context may be lost, write a `## Checkpoint` note with the
  exact next command or file to inspect.

The mechanical version of this is the **checkpoint ritual** in
[`docs/CONTINUITY.md`](./docs/CONTINUITY.md): update `TASKS.md`, prepend a
`SESSION.md` entry, update `.agent/state.json`, commit all three, push.

### 0.2.1 Ask inbox — answer every ask, not just the newest

The newest message is not the only open request. Requests arrive on top of each
other, and the failure mode is: start the new ask, finish it well, and silently
drop the earlier one. [`USER-ASKS.md`](./USER-ASKS.md) is the inbox that prevents
that. It is **not** optional.

- **Before writing any code or docs, read `USER-ASKS.md`.** Every row whose status
  is `Pending`, `In progress`, or `Blocked` is an unanswered ask. Decide, for
  each one, whether this turn will answer it, continue it, or explicitly defer
  it with a reason. Do not let a new request hide an old one.
- **Append immediately.** The moment a new ask appears, add a row
  (`A-0xx`, the ask in the user's words, `Pending`). Do this *before* starting the
  work, even if the work is a one-line fix.
- **Promote after scoping.** If an ask needs implementation, create or link a
  `T-0xx` in `TASKS.md` and put that ID in the `Tracked in` column. Some asks are
  questions or opinions: mark them `Answered` and say where the answer lives.
  Some are dropped by the user: mark them `Deferred` with the reason.
- **Reply gate.** Before sending a final answer, stopping, or handing off,
  reconcile every row. A row may be left open only if you state its next action
  in the reply (for example, “Blocked: needs `DATABASE_URL`”). **Never end a turn
  while a ask is silently unanswered.**
- **Honest status.** `Done` requires a commit, test, or live check. Code that
  exists but cannot run is `Blocked`, not `Done`.
- **Never delete a row.** The history is the point.

`pnpm session:brief` prints the open asks, so a new session sees them before it
sees anything else. If the brief lists an open ask that the current request did
not mention, it is still owed to the user.

### 0.3 Reuse before building

Before adding a dependency, service, or large module, **research what already
exists**:

1. Search this repo first (`lib/`, `scripts/`, `artifacts/`).
2. Search npm and GitHub for maintained libraries, official APIs, and reference
   implementations.
3. Check license, maintenance activity, bundle/runtime cost, and security.
4. Prefer an existing, well-maintained solution over a bespoke one. Wrap it
   behind a small adapter so it can be replaced.
5. Record the decision in [`docs/RESEARCH.md`](./docs/RESEARCH.md): what was
   considered, what was chosen, and why.
6. Never copy code or assets without checking the license; attribute what you
   reuse.

The goal is a robust app built on the shoulders of existing work — not
reinventing Quran text, hadith grading, Arabic normalisation, graph traversal,
or UI primitives.

### 0.4 Evidence and attribution

- AI answers must be grounded in retrieved sources and show citations.
- The exact disclaimer must appear on AI surfaces:
  `AI-assisted answer. Not a fatwa. Verify with the cited sources.`
- Never present AI text as a fatwa, an official ruling, or a publisher's words.
- Keep Quran/hadith Arabic text unmodified. Store edition, publisher, version,
  grade, and narrator metadata next to it.
- Do not claim ISBN, exclusivity, partnership, or endorsement.
- Every user-visible claim — a feature, a count, a “live” badge — must map to
  evidence in [`docs/STATUS.md`](./docs/STATUS.md): a test, a live check, or a
  cited source. If it is not verified, label it `Demo` or `Blocked`. Never claim
  something is finished because the code exists.
- Secrets (API keys, tokens, passwords, OTPs) never go into commits, logs,
  screenshots, or third-party services.

---

## 1. Project map

| Area | Path | Notes |
| --- | --- | --- |
| Frontend | `artifacts/al-muhandis` | React 19 + Vite + Tailwind SPA |
| API | `artifacts/api-server` | Express 5, routes under `/api` |
| DB schema | `lib/db` | Drizzle ORM + pgvector |
| RAG | `lib/rag` | Chunking, hybrid retrieval, graph, answers |
| API client | `lib/api-client-react` | Generated hooks + `customFetch` |
| Scripts | `scripts` | Seeding, RAG indexing |
| Docs | `docs` | Architecture, research, n8n workflows |

Run `AGENTS.md`, `TASKS.md`, `SESSION.md`, `docs/CONTINUITY.md`,
`docs/STATUS.md`, `docs/RAG.md`, and `SOURCES.md` before large work.

---

## 2. Build and verification

Always run the relevant checks before committing:

```bash
pnpm run typecheck
pnpm --filter @workspace/api-server run build
pnpm --filter @workspace/al-muhandis run build
```

For UI changes, smoke-test the built app in a headless browser (Playwright is
available in the environment) on at least:

```text
/  /quran  /quran/2  /hadith  /hadith/bukhari  /search
/ask-scholar  /sources  /hadeethenc  /settings
```

A page that renders an empty state is acceptable. A blank page, uncaught
exception, or infinite spinner is a bug.

Static hosts rewrite unknown `/api/*` paths to `index.html`. The API client must
treat HTML responses as errors, never as data. Keep this guard in
`lib/api-client-react/src/custom-fetch.ts`.

---

## 3. Architecture rules

- **Retrieval modes**: `light` (fast passages), `long` (parent-child
  expansion), `graph` (chunk/narrator/topic links), `auto` (deterministic
  router). Do not add an LLM call to routing.
- **Citations**: every retrieved chunk carries a stable `ref`, source type, and
  optional URL. UI must link citations to the reader or source page.
- **Arabic**: normalise only for search (`search_text`); never mutate display
  text. Keep diacritics in the stored Arabic.
- **Incremental indexing**: content-hash documents; skip unchanged rows.
- **Degrade gracefully**: no embeddings → lexical search; no model → citation
  digest; no API → empty states with a clear message.
- **Performance**: lazy routes, no production sourcemaps, bounded context,
  caches for embeddings and retrieval.
- **No manualChunks for React internals**: splitting React/ReactDOM caused a
  runtime `Cannot set properties of undefined (setting 'Children')` error.
  Rely on Vite's default splitting plus route-level `lazy()`.

---

## 4. Content and scholarship standards

When adding Islamic content:

- Prefer official APIs and published editions (QuranEnc, HadeethEnc, IslamHouse)
  over scraped or unattributed text.
- For hadith, preserve the chain (`isnad`), narrator names, grade, grading
  scholar, and reason where available. Never upgrade or downgrade a grade
  without a cited grader.
- For Quran, preserve surah/ayah numbering and the published translation.
  Distinguish revelation history (`asbab al-nuzul`), collection history, and
  tafsir from AI-generated explanation.
- Fiqh content must name the school (Hanafi, Maliki, Shafi'i, Hanbali) and note
  disagreement rather than flattening it into one ruling.
- Label AI-assisted summaries explicitly and link the underlying sources.

---

## 5. Deployment

The Vercel project `al-muhandis` is Git-linked to `Hayredin950/Al-Muhandis`,
production branch `main`. **Deploy by pushing to `main`.** The Vercel Git
integration builds the static SPA and aliases `https://al-muhandis.vercel.app/`
automatically. Do not run `vercel deploy` for normal releases; use the CLI only
when the user explicitly asks for a manual or preview deployment.

- Never commit a Vercel token, GitHub token, or any other secret. A token pasted
  into chat should be treated as compromised and rotated.
- `vercel.json` builds the static SPA. The deployed static site has **no API**
  unless `DATABASE_URL`, Clerk, and AI env vars are provided and the API is
  deployed separately (or as a serverless function).
- Never assume the API is reachable. Test the static build with the API absent.
- After pushing, confirm the deployment came from git, not the CLI: the
  deployment should carry the pushed `githubCommitSha` and `source=git`.
- Verify:
  - `/` returns 200 and renders the shell,
  - a JS asset returns `application/javascript` (not `text/html`),
  - at least three routes render without page errors.
- Report the live URL, the deployed commit, and any missing env vars.

---

## 6. Commit style

- Small, meaningful commits. Conventional prefixes: `feat:`, `fix:`, `docs:`,
  `perf:`, `refactor:`, `chore:`.
- Include what changed and why. Do not commit generated build output.
- Before pushing: `git status` clean, typecheck/build pass, `TASKS.md` updated.
- Push to `main` only when the working tree is intentional. Use
  `--force-with-lease` if history was intentionally rebuilt, and report it.

---

## 7. Session continuity

The repository is the durable memory. The chat transcript is not. This must
survive context compaction, a closed session, and a different machine.

### Files

| File | Purpose |
| --- | --- |
| `USER-ASKS.md` | The ask inbox: every request, its status, and where it is tracked. Checked before any work. |
| `TASKS.md` | Full backlog and acceptance criteria. |
| `SESSION.md` | Append-only journal, newest checkpoint first. |
| `.agent/state.json` | Focus, next actions, blockers, env names, last verified commit. |
| `docs/CONTINUITY.md` | The human-readable protocol. |
| `scripts/session-brief.mjs` | Prints git + the above (including open asks) in one screen. |

### On every new session, compacted session, or fresh machine

```bash
git pull --ff-only
pnpm session:brief
```

Then read the **open asks** and the newest `SESSION.md` checkpoint, and follow
its **Next step**. Confirm with `git log -3` and `git status`. **Git and
`SESSION.md` outrank any conversation summary**; if they disagree, trust git,
then correct the files in the new checkpoint.

On a fresh machine without the repo:

```bash
git clone https://github.com/Hayredin950/Al-Muhandis.git
cd Al-Muhandis && pnpm install && pnpm session:brief
```

Environment values and the local database are not in git. Recreate `.env` from
`.env.example` and the provider dashboards; never commit it.

### On every stop, handoff, or completed task

1. Reconcile `USER-ASKS.md`: close answered rows, add any new ask, and make sure
   no row is silently open.
2. Update `TASKS.md` status (and add any task that appeared).
3. Prepend a `SESSION.md` checkpoint: what changed, what was verified, next step,
   open questions. Never rewrite old entries.
4. Update `.agent/state.json` (`updatedAt`, `currentFocus`, `nextActions`,
   `blockers`, `verified`).
5. Commit the four files together (`chore(session): checkpoint — …`) and push.

If work is not pushed, it is not durable. Push before you stop.

---

## 8. Collaboration

Multiple people and agents share this repo. The protocol is in
[`docs/COLLABORATION.md`](./docs/COLLABORATION.md) and
[`CONTRIBUTING.md`](./CONTRIBUTING.md). The rules that matter:

- **Claim before you edit.** `pnpm task claim T-0xx --branch <branch> --touches <paths>`
  and commit `.agent/claims.json`. Do not edit paths held by another active
  claim without agreeing on a split.
- **One task, one branch, one claim.** Keep PRs small.
- **Checkpoint before you stop** (`TASKS.md`, `SESSION.md`,
  `.agent/state.json`) and push. This is what lets a collaborator continue on
  another laptop without asking questions.
- **Release after merge.** `pnpm task release T-0xx` and commit it. A claim on a
  Done task is a bug.
- **CI is the gate.** `.github/workflows/ci.yml` runs typecheck and the frontend
  build. A red CI is never merged.
- **Fork-only contributors:** claim in a draft PR, work on a fork branch, rebase
  on `upstream/main`, and open a PR. See `CONTRIBUTING.md` §9.
- **Definition of done** is in `docs/COLLABORATION.md` §8; it includes a
  `docs/STATUS.md` evidence row. Do not mark a task Done on code existence alone.

The backlog is the queue, the claim board is the lock, and the checkpoint is the
memory. No private context should be required to continue the project.
