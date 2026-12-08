/**
 * Multi-provider AI registry (T-021).
 *
 * All calls are server-side. Keys are read from the environment, never
 * returned, logged, or bundled into the client. The registry tries, in order:
 *
 *   provider order → model order → key pool → same-key retry with backoff
 *
 * Supported providers all speak the OpenAI-compatible chat/embeddings shape:
 *   - NVIDIA NIM   https://integrate.api.nvidia.com/v1
 *   - Gemini       https://generativelanguage.googleapis.com/v1beta/openai
 *   - OpenAI       https://api.openai.com/v1   (legacy fallback, still supported)
 *
 * NVIDIA reranking uses a different endpoint and is handled separately.
 */

import { AIUnavailableError } from "./config";

/* -------------------------------------------------------------------------- */
/*                                   Types                                    */
/* -------------------------------------------------------------------------- */

export type ProviderName = "nvidia" | "gemini" | "openai";
export type ProviderRole = "chat" | "embed" | "rerank" | "safety";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface ProviderTarget {
  id: string;
  provider: ProviderName;
  role: ProviderRole;
  baseUrl: string;
  model: string;
  /** Base environment name, e.g. NVIDIA_API_KEY. Numbered keys are expanded. */
  keyBase: string;
  timeoutMs: number;
  /** Total attempts per key (1 = no retry). */
  maxAttempts: number;
  /** Extra request fields, e.g. dimensions for OpenAI embeddings. */
  dimensions?: number;
}

export interface ChatResult {
  text: string;
  provider: ProviderName;
  model: string;
  targetId: string;
  keyIndex: number;
  attempts: number;
  latencyMs: number;
  /** Ordered list of failures before the winning target. Never contains keys. */
  fallbackPath: string[];
}

export interface ChatStreamEvent {
  delta?: string;
  done?: boolean;
  result?: ChatResult;
}

export interface EmbedResult {
  vectors: number[][];
  provider: ProviderName;
  model: string;
  dim: number;
  keyIndex: number;
  latencyMs: number;
  fallbackPath: string[];
}

/* -------------------------------------------------------------------------- */
/*                              Configuration                                 */
/* -------------------------------------------------------------------------- */

const DEFAULT_TIMEOUT_MS = clampInt(process.env.AI_REQUEST_TIMEOUT_MS, 45_000, 1_000, 120_000);
const DEFAULT_MAX_ATTEMPTS = clampInt(process.env.AI_MAX_ATTEMPTS, 2, 1, 5);
const RETRY_BASE_MS = clampInt(process.env.AI_RETRY_BASE_MS, 500, 0, 10_000);
const CIRCUIT_THRESHOLD = clampInt(process.env.AI_CIRCUIT_THRESHOLD, 5, 1, 100);
const CIRCUIT_COOLDOWN_MS = clampInt(process.env.AI_CIRCUIT_COOLDOWN_MS, 60_000, 1_000, 3_600_000);

const NVIDIA_CHAT_BASE =
  process.env.NVIDIA_BASE_URL?.replace(/\/+$/, "") ??
  "https://integrate.api.nvidia.com/v1";
const NVIDIA_RERANK_BASE =
  process.env.NVIDIA_RERANK_BASE_URL?.replace(/\/+$/, "") ??
  "https://ai.api.nvidia.com/v1/retrieval";
const GEMINI_BASE =
  process.env.GEMINI_BASE_URL?.replace(/\/+$/, "") ??
  "https://generativelanguage.googleapis.com/v1beta/openai";
const OPENAI_BASE =
  process.env.OPENAI_BASE_URL?.replace(/\/+$/, "") ?? "https://api.openai.com/v1";

function clampInt(raw: string | undefined, fallback: number, min: number, max: number): number {
  const value = Number(raw);
  if (!Number.isFinite(value)) return fallback;
  return Math.min(Math.max(Math.trunc(value), min), max);
}

function envValue(name: string): string | null {
  const value = process.env[name]?.trim();
  return value ? value : null;
}

/**
 * Expand a key base into every configured env name. Supports:
 *   BASE, BASE_2 … BASE_9  (the documented convention)
 *   BASE_KEYS              (comma-separated convenience form)
 */
export function keyEnvNames(keyBase: string): string[] {
  const names: string[] = [];
  for (let i = 1; i <= 9; i += 1) {
    const name = i === 1 ? keyBase : `${keyBase}_${i}`;
    if (envValue(name)) names.push(name);
  }
  const packed = envValue(`${keyBase}_KEYS`);
  if (packed) {
    packed
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean)
      .forEach((_, index) => names.push(`${keyBase}_KEYS#${index}`));
  }
  return names;
}

function keyValue(envName: string): string | null {
  if (envName.includes("#")) {
    const [base, rawIndex] = envName.split("#");
    const index = Number(rawIndex);
    const packed = envValue(`${base}_KEYS`) ?? "";
    return packed.split(",").map((part) => part.trim()).filter(Boolean)[index] ?? null;
  }
  return envValue(envName);
}

function configuredKeyCount(keyBase: string): number {
  return keyEnvNames(keyBase).filter((name) => keyValue(name) !== null).length;
}

function chatModels(envName: string, fallback: string[]): string[] {
  const raw = envValue(envName);
  if (!raw) return fallback;
  const models = raw.split(",").map((part) => part.trim()).filter(Boolean);
  return models.length > 0 ? models : fallback;
}

function providerOrder(): ProviderName[] {
  const raw = envValue("AI_PROVIDER_ORDER") ?? "nvidia,gemini,openai";
  const order = raw
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter((part): part is ProviderName => part === "nvidia" || part === "gemini" || part === "openai");
  return order.length > 0 ? order : ["nvidia", "gemini", "openai"];
}

/* -------------------------------------------------------------------------- */
/*                                 Registry                                   */
/* -------------------------------------------------------------------------- */

export function chatTargets(): ProviderTarget[] {
  const byProvider: Record<ProviderName, ProviderTarget[]> = {
    nvidia: [],
    gemini: [],
    openai: [],
  };

  for (const model of chatModels("NVIDIA_CHAT_MODELS", [
    "nvidia/nemotron-3.5-lightning-30b-a3b",
    "nvidia/nemotron-3.5-bolt-e4b",
  ])) {
    byProvider.nvidia.push({
      id: `nvidia:${model}`,
      provider: "nvidia",
      role: "chat",
      baseUrl: NVIDIA_CHAT_BASE,
      model,
      keyBase: "NVIDIA_API_KEY",
      timeoutMs: DEFAULT_TIMEOUT_MS,
      maxAttempts: DEFAULT_MAX_ATTEMPTS,
    });
  }

  byProvider.gemini.push({
    id: `gemini:${envValue("GEMINI_MODEL") ?? "gemini-2.5-flash"}`,
    provider: "gemini",
    role: "chat",
    baseUrl: GEMINI_BASE,
    model: envValue("GEMINI_MODEL") ?? "gemini-2.5-flash",
    keyBase: "GEMINI_API_KEY",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
  });

  byProvider.openai.push({
    id: `openai:${envValue("OPENAI_MODEL") ?? "gpt-4o-mini"}`,
    provider: "openai",
    role: "chat",
    baseUrl: OPENAI_BASE,
    model: envValue("OPENAI_MODEL") ?? "gpt-4o-mini",
    keyBase: "OPENAI_API_KEY",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
  });

  const targets: ProviderTarget[] = [];
  for (const provider of providerOrder()) {
    for (const target of byProvider[provider]) {
      if (configuredKeyCount(target.keyBase) > 0) targets.push(target);
    }
  }
  return targets;
}

/** True when at least one chat provider is usable. */
export function chatConfigured(): boolean {
  return chatTargets().length > 0;
}

/* -------------------------------------------------------------------------- */
/*                            Circuit breaker                                 */
/* -------------------------------------------------------------------------- */

interface CircuitState {
  consecutiveFailures: number;
  openUntil: number;
}

const circuits = new Map<ProviderName, CircuitState>();
/** Keys rejected with 401/403 in this process. Never contains key values. */
const rejectedKeys = new Set<string>();

function circuitFor(provider: ProviderName): CircuitState {
  let state = circuits.get(provider);
  if (!state) {
    state = { consecutiveFailures: 0, openUntil: 0 };
    circuits.set(provider, state);
  }
  return state;
}

function circuitOpen(provider: ProviderName): boolean {
  const state = circuitFor(provider);
  if (state.openUntil === 0) return false;
  if (Date.now() >= state.openUntil) {
    // Cooldown elapsed: allow one probe.
    state.openUntil = 0;
    state.consecutiveFailures = 0;
    return false;
  }
  return true;
}

function recordProviderFailure(provider: ProviderName): void {
  const state = circuitFor(provider);
  state.consecutiveFailures += 1;
  if (state.consecutiveFailures >= CIRCUIT_THRESHOLD) {
    state.openUntil = Date.now() + CIRCUIT_COOLDOWN_MS;
  }
}

function recordProviderSuccess(provider: ProviderName): void {
  const state = circuitFor(provider);
  state.consecutiveFailures = 0;
  state.openUntil = 0;
}

/** Test / ops helper. Clears breaker and key memory without touching env. */
export function resetProviderState(): void {
  circuits.clear();
  rejectedKeys.clear();
}

/* -------------------------------------------------------------------------- */
/*                              HTTP helpers                                  */
/* -------------------------------------------------------------------------- */

interface AttemptOutcome<T> {
  ok: boolean;
  value?: T;
  status?: number;
  retryable: boolean;
  authFailure: boolean;
  detail?: string;
}

function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

function isAuthStatus(status: number): boolean {
  return status === 401 || status === 403;
}

function jitter(max: number): number {
  return Math.floor(Math.random() * Math.max(1, Math.min(max, 250)));
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function safeDetail(payload: unknown): string {
  if (!payload || typeof payload !== "object") return "";
  const record = payload as Record<string, unknown>;
  const error = record.error;
  if (typeof error === "string") return error.slice(0, 300);
  if (error && typeof error === "object") {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === "string") return message.slice(0, 300);
  }
  const message = record.message;
  return typeof message === "string" ? message.slice(0, 300) : "";
}

/* -------------------------------------------------------------------------- */
/*                                 Chat                                       */
/* -------------------------------------------------------------------------- */

interface ChatRequestBody {
  model: string;
  messages: ChatMessage[];
  stream: boolean;
  max_tokens?: number;
  max_completion_tokens?: number;
  temperature?: number;
}

/**
 * OpenAI reasoning models require `max_completion_tokens`; the NVIDIA and
 * Gemini OpenAI-compatible endpoints are safest with `max_tokens`.
 */
function tokenField(target: ProviderTarget, maxTokens?: number): Partial<ChatRequestBody> {
  if (!maxTokens) return {};
  const reasoningModel =
    target.provider === "openai" && /^(gpt-5|o\d)/i.test(target.model);
  return reasoningModel
    ? { max_completion_tokens: maxTokens }
    : { max_tokens: maxTokens };
}

function chatUrl(baseUrl: string): string {
  return `${baseUrl.replace(/\/+$/, "")}/chat/completions`;
}

async function attemptChatText(
  target: ProviderTarget,
  key: string,
  body: ChatRequestBody,
): Promise<AttemptOutcome<string>> {
  try {
    const response = await fetch(chatUrl(target.baseUrl), {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(target.timeoutMs),
    });

    if (!response.ok) {
      const payload = await response.json().catch(() => null);
      return {
        ok: false,
        status: response.status,
        retryable: isRetryableStatus(response.status),
        authFailure: isAuthStatus(response.status),
        detail: safeDetail(payload),
      };
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = payload.choices?.[0]?.message?.content ?? "";
    if (!text.trim()) {
      return { ok: false, retryable: true, authFailure: false, detail: "empty completion" };
    }
    return { ok: true, value: text, retryable: false, authFailure: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return { ok: false, retryable: true, authFailure: false, detail: message.slice(0, 200) };
  }
}

export interface ChatOptions {
  messages: ChatMessage[];
  maxTokens?: number;
  temperature?: number;
  /** Disable the registry and use only this target id (tests / ops). */
  forceTargetId?: string;
}

/**
 * Run a non-streaming chat completion through the fallback chain.
 * Throws AIUnavailableError when nothing is configured or everything fails.
 */
export async function chatWithFallback(options: ChatOptions): Promise<ChatResult> {
  const targets = chatTargets().filter(
    (target) => !options.forceTargetId || target.id === options.forceTargetId,
  );
  if (targets.length === 0) throw new AIUnavailableError();

  const fallbackPath: string[] = [];
  const started = Date.now();

  for (const target of targets) {
    if (circuitOpen(target.provider)) {
      fallbackPath.push(`${target.id}:circuit_open`);
      continue;
    }

    const envNames = keyEnvNames(target.keyBase).filter(
      (name) => !rejectedKeys.has(`${target.provider}:${name}`),
    );

    for (let keyIndex = 0; keyIndex < envNames.length; keyIndex += 1) {
      const envName = envNames[keyIndex];
      const key = keyValue(envName);
      if (!key) continue;

      for (let attempt = 1; attempt <= target.maxAttempts; attempt += 1) {
        const body: ChatRequestBody = {
          model: target.model,
          messages: options.messages,
          stream: false,
          ...tokenField(target, options.maxTokens),
        };
        if (options.temperature !== undefined) body.temperature = options.temperature;

        const outcome = await attemptChatText(target, key, body);

        if (outcome.ok && outcome.value) {
          recordProviderSuccess(target.provider);
          return {
            text: outcome.value,
            provider: target.provider,
            model: target.model,
            targetId: target.id,
            keyIndex,
            attempts: attempt,
            latencyMs: Date.now() - started,
            fallbackPath,
          };
        }

        if (outcome.authFailure) {
          rejectedKeys.add(`${target.provider}:${envName}`);
          fallbackPath.push(`${target.id}:key${keyIndex}:auth`);
          break; // rotate key immediately
        }

        if (!outcome.retryable) {
          fallbackPath.push(`${target.id}:key${keyIndex}:http${outcome.status ?? "?"}`);
          break; // request bug: do not retry this key/model
        }

        fallbackPath.push(`${target.id}:key${keyIndex}:attempt${attempt}`);
        if (attempt < target.maxAttempts) {
          await sleep(RETRY_BASE_MS * 2 ** (attempt - 1) + jitter(250));
        }
      }
    }

    recordProviderFailure(target.provider);
  }

  const error = new AIUnavailableError(
    "All configured AI providers failed. Check the provider status, quotas, and keys.",
  );
  (error as AIUnavailableError & { fallbackPath?: string[] }).fallbackPath = fallbackPath;
  throw error;
}

/**
 * Stream a chat completion through the same fallback chain.
 *
 * Fallback happens only before the first token; once bytes have been sent to
 * the caller we are committed to that provider. A failure after the first
 * token is surfaced as an error event by the route, not retried silently
 * (retrying would duplicate partial text).
 */
export async function* streamChatWithFallback(
  options: ChatOptions,
): AsyncGenerator<ChatStreamEvent> {
  const targets = chatTargets().filter(
    (target) => !options.forceTargetId || target.id === options.forceTargetId,
  );
  if (targets.length === 0) throw new AIUnavailableError();

  const fallbackPath: string[] = [];
  const started = Date.now();

  for (const target of targets) {
    if (circuitOpen(target.provider)) {
      fallbackPath.push(`${target.id}:circuit_open`);
      continue;
    }

    const envNames = keyEnvNames(target.keyBase).filter(
      (name) => !rejectedKeys.has(`${target.provider}:${name}`),
    );

    for (let keyIndex = 0; keyIndex < envNames.length; keyIndex += 1) {
      const envName = envNames[keyIndex];
      const key = keyValue(envName);
      if (!key) continue;

      for (let attempt = 1; attempt <= target.maxAttempts; attempt += 1) {
        const body: ChatRequestBody = {
          model: target.model,
          messages: options.messages,
          stream: true,
          ...tokenField(target, options.maxTokens),
        };
        if (options.temperature !== undefined) body.temperature = options.temperature;

        let response: Response;
        try {
          response = await fetch(chatUrl(target.baseUrl), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${key}`,
            },
            body: JSON.stringify(body),
            signal: AbortSignal.timeout(target.timeoutMs),
          });
        } catch (error) {
          fallbackPath.push(`${target.id}:key${keyIndex}:network`);
          if (attempt < target.maxAttempts) {
            await sleep(RETRY_BASE_MS * 2 ** (attempt - 1) + jitter(250));
            continue;
          }
          break;
        }

        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          const authFailure = isAuthStatus(response.status);
          fallbackPath.push(`${target.id}:key${keyIndex}:http${response.status}`);
          if (authFailure) {
            rejectedKeys.add(`${target.provider}:${envName}`);
            break;
          }
          if (isRetryableStatus(response.status) && attempt < target.maxAttempts) {
            await sleep(RETRY_BASE_MS * 2 ** (attempt - 1) + jitter(250));
            continue;
          }
          break;
        }

        const reader = response.body?.getReader();
        if (!reader) {
          fallbackPath.push(`${target.id}:key${keyIndex}:no_body`);
          break;
        }

        const decoder = new TextDecoder();
        let buffer = "";
        let emitted = false;

        try {
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });

            let newline = buffer.indexOf("\n");
            while (newline >= 0) {
              const line = buffer.slice(0, newline).trim();
              buffer = buffer.slice(newline + 1);
              newline = buffer.indexOf("\n");
              if (!line.startsWith("data:")) continue;
              const data = line.slice(5).trim();
              if (!data || data === "[DONE]") continue;
              try {
                const parsed = JSON.parse(data) as {
                  choices?: Array<{ delta?: { content?: string } }>;
                };
                const content = parsed.choices?.[0]?.delta?.content;
                if (content) {
                  emitted = true;
                  yield { delta: content };
                }
              } catch {
                // Ignore malformed keep-alive frames.
              }
            }
          }
        } finally {
          reader.releaseLock();
        }

        if (!emitted) {
          fallbackPath.push(`${target.id}:key${keyIndex}:empty_stream`);
          break;
        }

        recordProviderSuccess(target.provider);
        yield {
          done: true,
          result: {
            text: "",
            provider: target.provider,
            model: target.model,
            targetId: target.id,
            keyIndex,
            attempts: attempt,
            latencyMs: Date.now() - started,
            fallbackPath,
          },
        };
        return;
      }
    }

    recordProviderFailure(target.provider);
  }

  const error = new AIUnavailableError(
    "All configured AI providers failed. Check the provider status, quotas, and keys.",
  );
  (error as AIUnavailableError & { fallbackPath?: string[] }).fallbackPath = fallbackPath;
  throw error;
}

/* -------------------------------------------------------------------------- */
/*                              Embeddings                                    */
/* -------------------------------------------------------------------------- */

interface EmbeddingTarget extends ProviderTarget {
  dimensions?: number;
}

function embeddingTargets(): EmbeddingTarget[] {
  const preferred = envValue("RAG_EMBEDDING_PROVIDER")?.toLowerCase();
  const nvidia: EmbeddingTarget = {
    id: `nvidia:${envValue("NVIDIA_EMBED_MODEL") ?? "nvidia/nemotron-3.5-embed-1b"}`,
    provider: "nvidia",
    role: "embed",
    baseUrl: NVIDIA_CHAT_BASE,
    model: envValue("NVIDIA_EMBED_MODEL") ?? "nvidia/nemotron-3.5-embed-1b",
    keyBase: "NVIDIA_API_KEY",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
    // Nemotron 3.5 Embed is Matryoshka-trained and the NIM endpoint accepts any
    // integer dimension from 128 to 2048. 768 keeps the pgvector `halfvec`
    // column and its HNSW index inside our storage budget while retaining most
    // of the retrieval quality of the full 2048-d vector.
    dimensions: clampInt(process.env.RAG_EMBEDDING_DIM, 768, 128, 2048),
  };
  const openai: EmbeddingTarget = {
    id: `openai:${envValue("RAG_EMBEDDING_MODEL") ?? "text-embedding-3-small"}`,
    provider: "openai",
    role: "embed",
    baseUrl: OPENAI_BASE,
    model: envValue("RAG_EMBEDDING_MODEL") ?? "text-embedding-3-small",
    keyBase: "OPENAI_API_KEY",
    timeoutMs: DEFAULT_TIMEOUT_MS,
    maxAttempts: DEFAULT_MAX_ATTEMPTS,
    dimensions: clampInt(process.env.RAG_EMBEDDING_DIM, 768, 128, 1536),
  };

  const order: ProviderName[] =
    preferred === "nvidia"
      ? ["nvidia", "openai"]
      : preferred === "openai"
        ? ["openai", "nvidia"]
        : configuredKeyCount("OPENAI_API_KEY") > 0
          ? ["openai", "nvidia"]
          : ["nvidia", "openai"];

  return order
    .map((provider) => (provider === "nvidia" ? nvidia : provider === "openai" ? openai : null))
    .filter((target): target is EmbeddingTarget => target !== null)
    .filter((target) => configuredKeyCount(target.keyBase) > 0);
}

export function embeddingConfigured(): boolean {
  return embeddingTargets().length > 0;
}

export function selectedEmbeddingModel(): { provider: ProviderName; model: string; dim: number } | null {
  const target = embeddingTargets()[0];
  if (!target) return null;
  return {
    provider: target.provider,
    model: target.model,
    dim: target.dimensions ?? (target.provider === "nvidia" ? 2048 : 1536),
  };
}

/**
 * Embed texts with one embedding model. Cross-model fallback is deliberately
 * disabled: vectors from different models/dimensions are not comparable.
 * Keys may rotate within the chosen model.
 *
 * `inputType` is required by asymmetric NVIDIA models: `passage` when indexing
 * a document and `query` when embedding the user's question. Using the wrong
 * side silently degrades recall, so the caller must state it.
 */
export type EmbeddingInputType = "passage" | "query";

export async function embedTextsWithFallback(
  texts: string[],
  inputType: EmbeddingInputType = "passage",
): Promise<EmbedResult> {
  const targets = embeddingTargets();
  if (targets.length === 0) {
    throw new AIUnavailableError(
      "Embeddings are not configured. Set NVIDIA_API_KEY or OPENAI_API_KEY.",
    );
  }

  const target = targets[0];
  const fallbackPath: string[] = [];
  const started = Date.now();
  const envNames = keyEnvNames(target.keyBase).filter(
    (name) => !rejectedKeys.has(`${target.provider}:${name}`),
  );

  for (let keyIndex = 0; keyIndex < envNames.length; keyIndex += 1) {
    const envName = envNames[keyIndex];
    const key = keyValue(envName);
    if (!key) continue;

    for (let attempt = 1; attempt <= target.maxAttempts; attempt += 1) {
      try {
        const body: Record<string, unknown> = { model: target.model, input: texts };
        if (target.provider === "nvidia") {
          // Nemotron 3.5 Embed is asymmetric and rejects requests without
          // `input_type`; `modality: "text"` makes the text-only path explicit.
          body.input_type = inputType;
          body.modality = "text";
        }
        if (target.dimensions) {
          // OpenAI text-embedding-3 and NVIDIA Nemotron 3.5 Embed both accept
          // an explicit output dimension (Matryoshka truncation).
          if (
            target.provider === "nvidia" ||
            target.model.startsWith("text-embedding-3")
          ) {
            body.dimensions = target.dimensions;
          }
        }

        const response = await fetch(`${target.baseUrl.replace(/\/+$/, "")}/embeddings`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${key}`,
          },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(target.timeoutMs),
        });

        if (!response.ok) {
          const payload = await response.json().catch(() => null);
          fallbackPath.push(`${target.id}:key${keyIndex}:http${response.status}`);
          if (isAuthStatus(response.status)) {
            rejectedKeys.add(`${target.provider}:${envName}`);
            break;
          }
          if (isRetryableStatus(response.status) && attempt < target.maxAttempts) {
            await sleep(RETRY_BASE_MS * 2 ** (attempt - 1) + jitter(250));
            continue;
          }
          throw new Error(
            `Embedding request failed (${response.status}): ${safeDetail(payload)}`,
          );
        }

        const payload = (await response.json()) as {
          data?: Array<{ embedding: number[]; index: number }>;
        };
        const ordered = [...(payload.data ?? [])].sort((a, b) => a.index - b.index);
        if (ordered.length !== texts.length) {
          throw new Error("Embedding response length mismatch");
        }
        const vectors = ordered.map((item) => item.embedding);
        recordProviderSuccess(target.provider);
        return {
          vectors,
          provider: target.provider,
          model: target.model,
          dim: vectors[0]?.length ?? 0,
          keyIndex,
          latencyMs: Date.now() - started,
          fallbackPath,
        };
      } catch (error) {
        fallbackPath.push(`${target.id}:key${keyIndex}:attempt${attempt}`);
        if (attempt < target.maxAttempts) {
          await sleep(RETRY_BASE_MS * 2 ** (attempt - 1) + jitter(250));
          continue;
        }
        throw error instanceof Error ? error : new Error(String(error));
      }
    }
  }

  throw new AIUnavailableError("Embedding providers failed. Check the configured keys.");
}

/* -------------------------------------------------------------------------- */
/*                                 Rerank                                     */
/* -------------------------------------------------------------------------- */

export interface RerankResult {
  index: number;
  logit: number;
}

export function rerankConfigured(): boolean {
  return configuredKeyCount("NVIDIA_API_KEY") > 0;
}

/**
 * NVIDIA reranking is a non-OpenAI endpoint:
 *   POST {NVIDIA_RERANK_BASE}/{model}/reranking
 * The hosted trial key is the same NVIDIA_API_KEY.
 */
export async function rerankPassages(
  query: string,
  passages: string[],
  topN = passages.length,
): Promise<RerankResult[]> {
  const keyEnv = keyEnvNames("NVIDIA_API_KEY")[0];
  const key = keyEnv ? keyValue(keyEnv) : null;
  if (!key) throw new AIUnavailableError("Reranking is not configured. Set NVIDIA_API_KEY.");

  const model = envValue("NVIDIA_RERANK_MODEL") ?? "nvidia/nemotron-3.5-rerank-1b";
  const url = `${NVIDIA_RERANK_BASE}/${model}/reranking`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${key}`,
    },
    body: JSON.stringify({
      model,
      query: { text: query },
      passages: passages.map((text) => ({ text })),
    }),
    signal: AbortSignal.timeout(DEFAULT_TIMEOUT_MS),
  });

  if (!response.ok) {
    throw new Error(`Rerank request failed (${response.status}).`);
  }

  const payload = (await response.json()) as {
    rankings?: Array<{ index: number; logit: number }>;
  };
  return (payload.rankings ?? [])
    .map((item) => ({ index: item.index, logit: item.logit }))
    .sort((a, b) => b.logit - a.logit)
    .slice(0, Math.max(1, topN));
}

/* -------------------------------------------------------------------------- */
/*                                  Status                                    */
/* -------------------------------------------------------------------------- */

export interface ProviderStatus {
  keys: number;
  state: "ok" | "degraded" | "unconfigured" | "cooldown";
  models: string[];
}

export interface AIStatus {
  configured: boolean;
  order: ProviderName[];
  chat: { configured: boolean; target: { provider: ProviderName; model: string } | null };
  embedding: { configured: boolean; provider: ProviderName | null; model: string | null; dim: number | null };
  rerank: { configured: boolean; model: string | null };
  providers: Record<ProviderName, ProviderStatus>;
}

function providerStatus(provider: ProviderName, models: string[]): ProviderStatus {
  const keyBase =
    provider === "nvidia" ? "NVIDIA_API_KEY" : provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
  const keys = configuredKeyCount(keyBase);
  const circuit = circuits.get(provider);
  let state: ProviderStatus["state"] = keys === 0 ? "unconfigured" : "ok";
  if (keys > 0 && circuit?.openUntil && Date.now() < circuit.openUntil) state = "cooldown";
  else if (keys > 0 && (circuit?.consecutiveFailures ?? 0) > 0) state = "degraded";
  return { keys, state, models };
}

/** Non-secret summary for /api/status. Never includes a key value. */
export function getAIStatus(): AIStatus {
  const targets = chatTargets();
  const first = targets[0] ?? null;
  const selected = selectedEmbeddingModel();

  return {
    configured: targets.length > 0,
    order: providerOrder(),
    chat: {
      configured: targets.length > 0,
      target: first ? { provider: first.provider, model: first.model } : null,
    },
    embedding: {
      configured: Boolean(selected),
      provider: selected?.provider ?? null,
      model: selected?.model ?? null,
      dim: selected?.dim ?? null,
    },
    rerank: {
      configured: rerankConfigured(),
      model: rerankConfigured()
        ? envValue("NVIDIA_RERANK_MODEL") ?? "nvidia/nemotron-3.5-rerank-1b"
        : null,
    },
    providers: {
      nvidia: providerStatus(
        "nvidia",
        chatModels("NVIDIA_CHAT_MODELS", [
          "nvidia/nemotron-3.5-lightning-30b-a3b",
          "nvidia/nemotron-3.5-bolt-e4b",
        ]),
      ),
      gemini: providerStatus("gemini", [envValue("GEMINI_MODEL") ?? "gemini-2.5-flash"]),
      openai: providerStatus("openai", [envValue("OPENAI_MODEL") ?? "gpt-4o-mini"]),
    },
  };
}
