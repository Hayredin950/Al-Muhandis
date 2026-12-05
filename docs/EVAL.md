# Retrieval evaluation

The Master Plan asks for a 100–200 question set with expected references and a
gate on recall. This directory holds the starter set and the runner.

## Files

- `scripts/eval/questions.json` — 100 natural-language Quran questions with the
  canonical expected `surah:ayah`.
- `scripts/eval-retrieval.mjs` — calls `/api/search?type=quran`, measures
  recall@k, top-1 accuracy and MRR, and exits non-zero below the gate.

## Run

```bash
pnpm eval:retrieval --dry                 # validate the dataset only
pnpm eval:retrieval --k 10                # against production
pnpm eval:retrieval --base http://localhost:3000 --k 10
pnpm eval:retrieval --json eval-report.json
```

Defaults: `--base https://al-muhandis.vercel.app`, `--k 10`, gate
`--min-recall 0.5`, concurrency 2, 150 ms between calls.

## What the score does and does not mean

- A hit means the expected verse appears in the top-k returned by the current
  token search. It is a retrieval measurement, not a claim that other verses are
  wrong or that the tafsir behind the answer is correct.
- The dataset is a **starter set**. Every expected reference is a well-known
  verse, but a domain reviewer must confirm each row before this gates a
  release. Until then, treat a failing run as a work item, not a public claim.
- Hadith questions and citation-faithfulness scoring are not in v1. They are
  listed in the Master Plan and remain pending.

## Baseline

First run against the deployed build before the ranking fix (commit `3761340`):
recall@10 **28.0%**, top-1 **12.0%**, MRR **0.182**. The old candidate query
sliced the first 120 physical rows, so any verse after the early surahs could
never be returned. The ranking fix removes that slice and weights rare terms by
inverse document frequency. Re-run after deploy and record the new numbers here
only when measured.
