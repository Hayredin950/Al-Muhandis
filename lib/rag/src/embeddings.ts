import { createHash } from "node:crypto";

const DEFAULT_MODEL = "text-embedding-3-small";
const DEFAULT_DIM = 1536;
const BATCH_SIZE = 64;
const MAX_CACHE = 500;

interface EmbeddingConfig {
  baseUrl: string;
  apiKey: string;
}

interface EmbeddingResponse {
  data: Array<{ embedding: number[]; index: number }>;
  model: string;
}

const cache = new Map<string, number[]>();

export function getEmbeddingModel(): string {
  return process.env.RAG_EMBEDDING_MODEL ?? DEFAULT_MODEL;
}

export function getEmbeddingDim(): number {
  return Number(process.env.RAG_EMBEDDING_DIM ?? DEFAULT_DIM);
}

function getConfig(): EmbeddingConfig | null {
  const baseUrl =
    process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ??
    process.env.OPENAI_BASE_URL ??
    (process.env.OPENAI_API_KEY ? "https://api.openai.com/v1" : undefined);
  const apiKey =
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;

  if (!baseUrl || !apiKey) return null;
  return { baseUrl: baseUrl.replace(/\/+$/, ""), apiKey };
}

export function embeddingsAvailable(): boolean {
  return getConfig() !== null;
}

function cacheKey(text: string): string {
  return `${getEmbeddingModel()}:${createHash("sha256").update(text).digest("hex")}`;
}

function remember(key: string, vector: number[]): void {
  if (cache.size >= MAX_CACHE) {
    const oldest = cache.keys().next().value;
    if (oldest) cache.delete(oldest);
  }
  cache.set(key, vector);
}

async function postBatch(
  config: EmbeddingConfig,
  inputs: string[],
): Promise<number[][]> {
  let lastError: unknown;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const body: Record<string, unknown> = {
        model: getEmbeddingModel(),
        input: inputs,
      };
      if (getEmbeddingModel().startsWith("text-embedding-3")) {
        body.dimensions = getEmbeddingDim();
      }

      const response = await fetch(`${config.baseUrl}/embeddings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${config.apiKey}`,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      });

      if (!response.ok) {
        const detail = await response.text().catch(() => "");
        throw new Error(
          `Embedding request failed (${response.status}): ${detail.slice(0, 300)}`,
        );
      }

      const payload = (await response.json()) as EmbeddingResponse;
      const ordered = [...(payload.data ?? [])].sort((a, b) => a.index - b.index);
      if (ordered.length !== inputs.length) {
        throw new Error("Embedding response length mismatch");
      }
      return ordered.map((item) => item.embedding);
    } catch (error) {
      lastError = error;
      if (attempt < 2) {
        await new Promise((resolve) => setTimeout(resolve, 750 * 2 ** attempt));
      }
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Embedding request failed");
}

/**
 * Embed texts in batches. Throws when embeddings are not configured; callers
 * should check `embeddingsAvailable()` and degrade to lexical search.
 */
export async function embedTexts(texts: string[]): Promise<number[][]> {
  const config = getConfig();
  if (!config) {
    throw new Error(
      "Embeddings are not configured. Set AI_INTEGRATIONS_OPENAI_API_KEY and AI_INTEGRATIONS_OPENAI_BASE_URL (or OPENAI_API_KEY).",
    );
  }

  const results: number[][] = new Array(texts.length);
  const unknown: Array<{ index: number; text: string }> = [];

  texts.forEach((text, index) => {
    const cached = cache.get(cacheKey(text));
    if (cached) results[index] = cached;
    else unknown.push({ index, text });
  });

  for (let start = 0; start < unknown.length; start += BATCH_SIZE) {
    const batch = unknown.slice(start, start + BATCH_SIZE);
    const vectors = await postBatch(
      config,
      batch.map((item) => item.text),
    );
    vectors.forEach((vector, offset) => {
      const item = batch[offset];
      if (!item) return;
      results[item.index] = vector;
      remember(cacheKey(item.text), vector);
    });
  }

  return results;
}

export async function embedQuery(text: string): Promise<number[] | null> {
  if (!embeddingsAvailable()) return null;
  try {
    const [vector] = await embedTexts([text]);
    return vector ?? null;
  } catch {
    return null;
  }
}

export function vectorLiteral(vector: number[]): string {
  return `[${vector.map((value) => Number(value.toFixed(8))).join(",")}]`;
}
