# Contributing to Al-Muhandis

Anyone should be able to clone this repo, run two commands, and know exactly
what is happening, what is free to work on, and where the last session stopped.
No private context, no “ask the maintainer what I was doing”.

Read this once, then follow the loop. The deeper model is in
[`docs/COLLABORATION.md`](./docs/COLLABORATION.md).

---

## 1. Set up (5 minutes)

```bash
git clone https://github.com/Hayredin950/Al-Muhandis.git
cd Al-Muhandis
corepack enable
pnpm install --frozen-lockfile
pnpm session:brief
```

- Node is pinned in `.nvmrc` (22). `nvm use` if you use nvm.
- pnpm is pinned in `package.json` (`packageManager`); `corepack enable` uses it.
- Environment variables are optional for the static UI. Copy `.env.example` to
  `.env` only when you need the API, database, Clerk, or AI features. Never
  commit `.env`.

`pnpm session:brief` prints the current focus, the latest checkpoint, active
claims, blockers, git state, and which env vars are present. **Read it before
touching code.**

## 2. Find work

```bash
pnpm task status     # every task + who holds it
pnpm task suggest    # unclaimed, actionable tasks in backlog order
```

The backlog is [`TASKS.md`](./TASKS.md). Each task has acceptance criteria.
`docs/STATUS.md` records what is actually verified, demo-only, or blocked.

## 3. Claim the task before editing

Claims prevent two people from editing the same area. They live in
`.agent/claims.json` and are committed, so they sync through git.

```bash
pnpm task claim T-018 \
  --branch feat/t018-demo-mode \
  --touches scripts,docs,artifacts/al-muhandis/src/lib \
  --hours 6 \
  --note "Snapshot + fallback chain"
```

Then commit the claim immediately:

```bash
git add .agent/claims.json
git commit -m "chore(claim): T-018 Hayredin950"
git push
```

`--touches` is a comma-separated list of paths you expect to change. The CLI
warns when they overlap another active claim. **If it warns, coordinate in the
PR/issue before proceeding** — or split the task. Claims expire after
`--hours` (default 6) so a vanished contributor cannot block work forever.

If you do not have push access, open a **draft PR** that adds your claim and say
which task you are taking; a maintainer merges just that file.

## 4. Work on a branch

```bash
git switch -c feat/t018-demo-mode
```

- One task per branch. Keep PRs small and reviewable.
- Do not edit another contributor's claimed paths. If you must, message them and
  re-run the claim with an agreed split (`--force` only after agreement).
- Lockfile changes (`pnpm-lock.yaml`) are coordination points: mention them in
  the PR so merges are ordered.
- Run `pnpm run typecheck` and the relevant build before pushing.

## 5. Checkpoint before you stop — even for lunch

This is the rule that makes cross-machine, cross-person handoff work:

1. Update the task status in `TASKS.md`.
2. Prepend a `SESSION.md` entry: what changed, what you verified, the exact next
   step, open questions.
3. Update `.agent/state.json` (`updatedAt`, `currentFocus`, `nextActions`,
   `verified`).
4. Commit the three files together and push.

```bash
git add TASKS.md SESSION.md .agent/state.json
git commit -m "chore(session): checkpoint — T-018 snapshot loader"
git push
```

If it is not pushed, it does not exist to anyone else. See
[`docs/CONTINUITY.md`](./docs/CONTINUITY.md) for the full ritual.

## 6. Open the pull request

Use the PR template. A mergeable PR has:

- the task ID and claim,
- what changed and why,
- the commands you ran and their result,
- a `docs/STATUS.md` update when a feature changes from Blocked → Demo or
  Verified,
- no secrets, no generated build output.

CI runs typecheck and the frontend build on every PR. A red CI is not merged.

## 7. Merge and release

- Rebase on `main` (`git rebase origin/main`), re-run the checks, merge.
- Release the claim:

```bash
pnpm task release T-018
git add .agent/claims.json
git commit -m "chore(claim): release T-018"
git push
```

- Mark the task `Done` with the date and commit hash in `TASKS.md`.
- Add a one-line `SESSION.md` checkpoint if the merge changes the next step.

## 8. Working in parallel without breaking each other

| Rule | Why |
| --- | --- |
| One task per claim, one branch per task | No two people on the same wheel. |
| Disjoint `--touches` | Textual git conflicts are cheap; semantic conflicts are not. |
| Small, frequent pushes | Others see progress; a lost laptop loses minutes, not days. |
| Claims expire | Abandoned work unblocks itself. |
| Rebase before merge, never force-push `main` | Keeps history readable across time zones. |
| `TASKS.md` is the queue, `docs/STATUS.md` is the truth | Anyone can distribute work without asking a person. |
| PR review for anything touching RAG, content licensing, auth, or deployment | These are the expensive-to-reverse areas. |

If two tasks must touch the same file, split the file by responsibility, land the
smaller change first, and have the second contributor rebase immediately.

## 9. Fork-only contributors

1. Fork on GitHub.
2. Clone your fork; `pnpm install && pnpm session:brief`.
3. Claim in a draft PR (`.agent/claims.json`) or open an issue saying which task
   you are taking.
4. Push your branch to your fork and open a PR against `main`.
5. Keep your fork’s `main` synced with `git remote add upstream …` and
   `git pull --rebase upstream main`.

## 10. Never commit

- API keys, tokens, passwords, OTPs, `.env` files, or database dumps.
- Build output (`dist/`, `.vercel/`).
- Third-party text you have not verified the licence for.
- An AI answer presented as a fatwa or as a publisher’s words.

The AI disclaimer is mandatory wherever AI text appears:
`AI-assisted answer. Not a fatwa. Verify with the cited sources.`
