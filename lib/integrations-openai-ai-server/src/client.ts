import OpenAI from "openai";
import {
  PLACEHOLDER_API_KEY,
  aiApiKey,
  aiBaseUrl,
  hasOpenAI,
} from "./config";

export { AIUnavailableError, hasOpenAI, requireOpenAI } from "./config";

export const openai = new OpenAI({
  apiKey: aiApiKey ?? PLACEHOLDER_API_KEY,
  baseURL: aiBaseUrl,
});
