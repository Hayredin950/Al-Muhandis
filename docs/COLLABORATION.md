# Collaboration — one brain, many hands

This document explains how several people (or agents) work on Al-Muhandis in
parallel without stepping on each other, losing context, or asking the
maintainer “where were we?”.

The short version:

> **Git is the shared brain. Tasks are the queue. Claims are the locks.
> Checkpoints are the memory. PRs are the conversation. CI is the immune
> system.**

---

## 1. Sources of truth

| Question | File | Rule |
| --- | --- | --- |
| What exists and what is next? | `TASKS.md` | Update status; never delete tasks. |
| What was actually done, and what is the next step? | `SESSION.md` | Append-only, newest first. |
| What is the current pointer? | `.agent/state.json` | Update at every checkpoint. |
| Who is doing what, on which branch, until when? | `.agent/claims.json` | Claim before editing; release after merge. |
| Is a feature real? | `docs/STATUS.md` | Verified / Demo / Blocked, with evidence. |
| What did the code do? | git history | Commits are small and conventional. |
| Why was a choice made? | `docs/DECISIONS.md`, `docs/RESEARCH.md` | Record trade-offs. |

If two sources disagree, **git wins**, then the current `SESSION.md` checkpoint,
then `TASKS.md`, then chat.

## 2. The loop

```
suggest → claim → branch → implement → checkpoint → PR → CI → review → merge → release → done
```

1. `pnpm session:brief` — absorb context.
2. `pnpm task suggest` — pick unclaimed work.
3. `pnpm task claim T-0xx --touches <paths>` — take the lock; commit it.
4. `git switch -c feat/t0xx-…` — isolate the work.
5. Implement in small commits.
6. Checkpoint (`TASKS.md`, `SESSION.md`, `.agent/state.json`) and push.
7. Open a PR using the template; CI must be green.
8. Rebase, merge, release the claim, mark the task done.

## 3. Work distribution without a manager

The queue is ordered and machine-readable enough that anyone can distribute work:

- **`pnpm task suggest`** lists unclaimed, actionable tasks in backlog order and
  warns when a task’s areas overlap an active claim.
- A contributor takes the first task they can do, or the one matching their
  skill, and claims it.
- If a task is too large, **split it in `TASKS.md` first** (child IDs), then claim
  one child each.
- If a task is blocked, it stays visible but is not suggested.
- If someone finishes early, they run `pnpm task suggest` again and take the next
  free task. No permission needed.

**Prefer vertical slices over layers.** “Quran reader end-to-end for one surah”
is easier to parallelise than “one person does all database code, another all
UI”, because the second creates a long integration tail and constant rebases.

## 4. Concurrency rules

### Claims

- One claim per task; one branch per claim.
- A claim records owner, branch, start, expiry, base commit, and `touches`.
- Claims are **advisory locks**: git cannot enforce them, but the CLI refuses to
  claim an active task held by someone else, and warns on overlapping paths.
- Default lease is 6 hours. Renew by re-running `claim` (same owner) or by
  pushing a checkpoint. Stale claims can be taken over; mention the original
  owner in the PR.
- Release immediately after merge. A claim on a Done task shows as a warning in
  `pnpm session:brief`.

### Paths

- `--touches` is a coarse lock: `scripts`, `lib/rag`, `artifacts/al-muhandis/src/pages`.
- Overlap on a directory is a **conversation**, not a hard stop. Agree on a split,
  then re-claim with `--force` and a note.
- The lockfile (`pnpm-lock.yaml`) and shared schemas (`lib/db`, `lib/api-spec`) are
  high-contention. Land dependency changes alone, early, and rebase others onto
  them.

### Branches and merges

- `main` is always deployable; the static site auto-deploys from it.
- Never force-push `main`.
- Rebase your branch on `origin/main` before requesting review.
- Merge small PRs quickly. A long-lived branch is a future conflict.
- If two PRs touch the same area, merge the smaller one first, then ask the other
  to rebase. Do not merge both in the same window without a re-run of CI.

### CI

`.github/workflows/ci.yml` runs typecheck and the frontend build on every push
and PR. A red CI is not merged. Run the same commands locally:

```bash
pnpm run typecheck
pnpm --filter @workspace/al-muhandis run build
```

## 5. Handoff: you stop, a collaborator continues

Your laptop closes. Your friend opens theirs. They need **no message from you**.

```bash
git clone https://github.com/Hayredin950/Al-Muhandis.git
cd Al-Muhandis
corepack enable && pnpm install --frozen-lockfile
pnpm session:brief
```

They see:

- the latest checkpoint and its exact **Next step**,
- the task status and acceptance criteria,
- active claims (including yours, with an expiry),
- blockers and missing env var names,
- the last verified commit and how many commits landed since.

Then:

```bash
pnpm task status
git log --oneline -10
git status
```

If your claim is still active and they want to continue *your* task, they can
wait for the lease, or you release it from your machine:

```bash
pnpm task release T-018 && git add .agent/claims.json && git commit -m "chore(claim): release T-018" && git push
```

If your machine is gone and the claim is active, they can take it over once it
expires (or immediately with `--force`, noting it in the PR). Any uncommitted
work on your dead machine is lost; the checkpoint ritual is what keeps that
window small.

Environment values and the local database are **not** in git. They recreate
`.env` from `.env.example` and the provider dashboards. The brief tells them
which names are missing.

## 6. Parallel work, same day

Two contributors, two tasks:

| Contributor A | Contributor B |
| --- | --- |
| Claims `T-018` with `--touches scripts,docs` | Claims `T-017` with `--touches artifacts/al-muhandis/public,artifacts/al-muhandis/index.html` |
| Branch `feat/t018-demo` | Branch `feat/t017-brand` |
| Touches the snapshot loader and docs | Touches icons and metadata |
| Opens PR, CI green, rebase, merge | Opens PR, CI green, rebase, merge |
| Releases claim, marks Done | Releases claim, marks Done |

They never edit the same files, so merges are trivial. If a third task needs both
areas, it waits for both to merge, then claims the integrated result.

**Daily sync is asynchronous and written:** each checkpoint is the stand-up. No
meeting is required to know status. A PR comment is the conversation; a commit is
the decision.

## 7. Fork-only and external contributors

1. Fork; clone the fork; `pnpm install`; `pnpm session:brief`.
2. Add your claim in a **draft PR** to upstream (or open an issue saying which
   task you are taking) so the lock is visible.
3. Work on a branch in your fork.
4. Open a PR against `upstream/main`; CI runs on the PR.
5. Keep synced:

```bash
git remote add upstream https://github.com/Hayredin950/Al-Muhandis.git
git fetch upstream
git rebase upstream/main
```

## 8. Definition of done

A task is Done only when:

- [ ] acceptance criteria in `TASKS.md` are met,
- [ ] `pnpm run typecheck` passes,
- [ ] the relevant build passes,
- [ ] a test, live check, or cited source is recorded in `docs/STATUS.md`,
- [ ] `SESSION.md` has a checkpoint with the next step,
- [ ] the claim is released,
- [ ] the commit uses `Hayredin950 <hayredin.950@gmail.com>` for maintainer work
      (contributors use their own identity),
- [ ] the change is pushed and, for UI work, the live route still renders.

## 9. Scaling past a handful of people

- **Area owners:** add `CODEOWNERS` for `lib/rag`, `lib/db`, `artifacts/api-server`,
  and content/licensing. Review is still async.
- **Merge window:** one person per day is the “merge captain” for contentious
  areas; everyone else keeps PRs rebased.
- **Release captain:** watches the Vercel deployment after merges and updates
  `docs/STATUS.md` if the live state changes.
- **Content review:** any change to Quran/hadith text, grading, or attribution
  needs a second reviewer with domain knowledge. This is the one area where
  “move fast” is forbidden.
- **Metrics that matter:** open tasks vs done per week, stale claims, CI green
  rate, time-to-merge. Not lines of code.

## 10. Anti-patterns

- Two people on one claim “because it is faster”.
- A week-long branch.
- Editing `TASKS.md` status without a checkpoint, or vice versa.
- Claiming a task and disappearing for a day (the lease handles this; still rude).
- Mixing dependency bumps, refactors, and features in one PR.
- Saying “it works” without a `docs/STATUS.md` row.
- Committing `.env`, keys, or generated output.
