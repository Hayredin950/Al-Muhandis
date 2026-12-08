/**
 * Backfill missing pgvector embeddings in resumable batches.
 *
 * Requires an embedding key on the machine running it:
 *   NVIDIA_API_KEY=... pnpm --filter @workspace/scripts run rag-embed
 *
 * In production the same work can be driven through
 * `POST /api/rag/backfill` when the server holds the provider key but the
 * operator does not. See docs/RAG.md.
 *
 * Usage:
 *   pnpm --filter @workspace/scripts run rag-embed -- --limit=64
 *   pnpm --filter @workspace/scripts run rag-embed -- --source=quran
 *   pnpm --filter @workspace/scripts run rag-embed -- --once
 */
import {
  backfillEmbeddings,
  embeddingsAvailable,
  getEmbeddingDim,
  getEmbeddingModel,
} from "@workspace/rag";

function flag(name: string): string | undefined {
  const prefix = `--${name}=`;
  return process.argv.find((arg) => arg.startsWith(prefix))?.slice(prefix.length);
}

const has = (name: string): boolean => process.argv.includes(`--${name}`);

async function main(): Promise<void> {
  if (!embeddingsAvailable()) {
    console.error(
      "Embeddings are not configured. Set NVIDIA_API_KEY (preferred) or OPENAI_API_KEY.",
    );
    process.exitCode = 1;
    return;
  }

  const limit = Number(flag("limit") ?? 64);
  const sourceType = flag("source");
  const once = has("once");
  console.log(
    `Embedding backfill — model=${getEmbeddingModel()} dim=${getEmbeddingDim()} ` +
      `limit=${limit}${sourceType ? ` source=${sourceType}` : ""}`,
  );

  for (;;) {
    const result = await backfillEmbeddings({ limit, sourceType });
    if (result.busy) {
      await new Promise((resolve) => setTimeout(resolve, 2_000));
      continue;
    }
    console.log(
      `processed=${result.processed} embedded=${result.embedded} ` +
        `remaining=${result.remaining}/${result.total}`,
    );
    if (once || result.remaining === 0 || result.processed === 0) break;
  }
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
