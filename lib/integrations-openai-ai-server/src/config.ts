/**
 * Optional AI configuration.
 *
 * The API must boot on a deployment with no AI key so that reading, search,
 * and the health/status endpoints still work. Clients are created with a
 * placeholder key; callers that need AI must check `hasOpenAI` (or catch
 * AIUnavailableError) and return a clear 503 instead of crashing.
 */
export const aiApiKey =
  process.env.AI_INTEGRATIONS_OPENAI_API_KEY ??
  process.env.OPENAI_API_KEY ??
  null;

export const aiBaseUrl =
  process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ??
  process.env.OPENAI_BASE_URL ??
  (aiApiKey ? "https://api.openai.com/v1" : undefined);

export const hasOpenAI = Boolean(aiApiKey);

export const PLACEHOLDER_API_KEY = "al-muhandis-ai-not-configured";

export class AIUnavailableError extends Error {
  readonly code = "ai_unavailable";

  constructor(
    message = "No AI provider is configured. Set NVIDIA_API_KEY, GEMINI_API_KEY, or OPENAI_API_KEY (server-side) to enable AI answers.",
  ) {
    super(message);
    this.name = "AIUnavailableError";
  }
}

export function requireOpenAI(): void {
  if (!hasOpenAI) throw new AIUnavailableError();
}
