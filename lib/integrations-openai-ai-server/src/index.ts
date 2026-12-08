export { openai } from "./client";
export {
  AIUnavailableError,
  hasOpenAI,
  requireOpenAI,
} from "./config";
export { generateImageBuffer, editImages } from "./image";
export { batchProcess, batchProcessWithSSE, isRateLimitError, type BatchOptions } from "./batch";
export {
  chatConfigured,
  chatTargets,
  chatWithFallback,
  embedTextsWithFallback,
  embeddingConfigured,
  getAIStatus,
  keyEnvNames,
  rerankConfigured,
  rerankPassages,
  resetProviderState,
  selectedEmbeddingModel,
  streamChatWithFallback,
  type AIStatus,
  type ChatMessage,
  type ChatResult,
  type ChatStreamEvent,
  type EmbedResult,
  type EmbeddingInputType,
  type ProviderName,
  type ProviderRole,
  type ProviderTarget,
  type ProviderStatus,
} from "./providers";
