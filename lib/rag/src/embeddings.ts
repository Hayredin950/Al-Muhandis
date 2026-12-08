import { createHash } from "node:crypto";
import {
  embedTextsWithFallback,
  embeddingConfigured,
  selectedEmbeddingModel,
  type EmbeddingInputType,
} from "@workspace/integrations-openai-ai-server";

const BATCH_SIZE = 64;
const MAX_CACHE = 500;

const cache = new Map<string, number[]>();
const cacheModels = new Map<string, string>();

/**
 * The embedding model is selected by the provider registry:
 *   - RAG_EMBEDDING_PROVIDER=nvidia|openai forces the order
 *   - otherwise OpenAI is preferred when configured, NVIDIA NIM second
 *
 * Cross-model fallback is intentionally not performed. The column and the
 * request share one output dimension (`RAG_EMBEDDING_DIM`, default 768), so
 * NVIDIA Nemotron (Matryoshka) and OpenAI text-embedding-3 produce comparable
 * vectors of exactly the width stored in pgvector.
 */
export function getEmbeddingModel(): string {
  return selectedEmbeddingModel()?.model ?? process.env.RAG_EMBEDDING_MODEL ?? "text-embedding-3-small";
}

export function getEmbeddingDim(): number {
  return selectedEmbeddingModel()?.dim ?? Number(process.env.RAG_EMBEDDING_DIM ?? 768);
}

export function embeddingsAvailable(): boolean {
  return embeddingConfigured();
}

function cacheKey(text: string, inputType: EmbeddingInputType): string {
  return `${getEmbeddingModel()}:${inputType}:${createHash("sha256").update(text).digest("hex")}`;
}

function remember(key: string, vector: number[], model: string): void {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) {
      cache.delete(oldest);
      cacheModels.delete(oldest);
    }
  }
  cache.set(key, vector);
  cacheModels.set(key, model);
}

async function postBatch(
  inputs: string[],
  inputType: EmbeddingInputType,
): Promise<number[][]> {
  const result = await embedTextsWithFallback(inputs, inputType);
  return result.vectors;
}

/**
 * Embed texts in batches. Throws when embeddings are not configured; callers
 * should check `embeddingsAvailable()` and degrade to lexical search.
 *
 * Passages (documents) and queries use different NVIDIA modes, so the cache
 * key includes `inputType`.
 */
export async function embedTexts(
  texts: string[],
  inputType: EmbeddingInputType = "passage",
): Promise<number[][]> {
  if (!embeddingsAvailable()) {
    throw new Error(
      "Embeddings are not configured. Set NVIDIA_API_KEY (preferred for Arabic) or OPENAI_API_KEY.",
    );
  }

  const results: number[][] = new Array(texts.length);
  const unknown: Array<{ index: number; text: string }> = [];
  const model = getEmbeddingModel();

  texts.forEach((text, index) => {
    const key = cacheKey(text, inputType);
    const cached = cache.get(key);
    if (cached && cacheModels.get(key) === model) results[index] = cached;
    else unknown.push({ index, text });
  });

  for (let start = 0; start < unknown.length; start += BATCH_SIZE) {
    const batch = unknown.slice(start, start + BATCH_SIZE);
    const vectors = await postBatch(
      batch.map((item) => item.text),
      inputType,
    );
    vectors.forEach((vector, offset) => {
      const item = batch[offset];
      if (!item) return;
      results[item.index] = vector;
      remember(cacheKey(item.text, inputType), vector, model);
    });
  }

  return results;
}

export async function embedQuery(text: string): Promise<number[] | null> {
  if (!embeddingsAvailable()) return null;
  try {
    const [vector] = await embedTexts([text], "query");
    return vector ?? null;
  } catch {
    return null;
  }
}

export function vectorLiteral(vector: number[]): string {
  return `[${vector.map((value) => Number(value.toFixed(8))).join(",")}]`;
}
