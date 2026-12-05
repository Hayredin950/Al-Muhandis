import OpenAI from "openai";
import type { RagRetrieval } from "./types";
import { AI_DISCLAIMER } from "./types";

let client: OpenAI | null | undefined;
let cachedKey: string | null = null;

function getClient(): OpenAI | null {
  const apiKey =
    process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY;
  const baseURL =
    process.env.AI_INTEGRATIONS_OPENAI_BASE_URL ??
    process.env.OPENAI_BASE_URL ??
    (apiKey ? "https://api.openai.com/v1" : undefined);

  if (!apiKey) return null;
  if (client !== undefined && cachedKey === apiKey) return client ?? null;

  cachedKey = apiKey;
  client = new OpenAI({ apiKey, baseURL });
  return client;
}

export function answeringAvailable(): boolean {
  return (
    Boolean(
      process.env.AI_INTEGRATIONS_OPENAI_API_KEY ?? process.env.OPENAI_API_KEY,
    ) && Boolean(getClient())
  );
}

function modelFor(mode: RagRetrieval["mode"]): string {
  return (
    process.env.RAG_CHAT_MODEL ??
    (mode === "light" ? "gpt-4o-mini" : "gpt-5-mini")
  );
}

const SYSTEM_PROMPT = `You are Al-Muhandis, a careful Islamic study assistant.

Grounding rules — these are mandatory:
1. Use ONLY the RETRIEVED CONTEXT for factual claims about the Quran, hadith, tafsir, grades, narrators, or scholarly positions.
2. Cite sources inline using the exact bracketed labels from the context, for example [Quran 2:255] or [Sahih al-Bukhari 1].
3. Never invent, reconstruct, or paraphrase a verse or hadith as if it were the original text.
4. If the retrieved context is insufficient, say so plainly and suggest a narrower or different question. Do not fill gaps from memory.
5. Distinguish clear rulings from scholarly opinion, and mention disagreement only when the context supports it.
6. Never issue a fatwa for a personal legal situation. Advise consulting a qualified local scholar.
7. Be concise, structured, and readable. Prefer short sections and bullet points.
8. End with this exact line on its own:
${AI_DISCLAIMER}`;

function userPrompt(query: string, retrieval: RagRetrieval): string {
  const context =
    retrieval.context.trim() ||
    "(No passages were retrieved. Tell the user that the indexed corpus did not return relevant evidence.)";

  return `QUESTION:
${query}

MODE: ${retrieval.mode} (${retrieval.reason})

RETRIEVED CONTEXT:
${context}

Write the answer now. Cite the bracketed labels. If the context is thin, say what is missing.`;
}

export function retrievalDigest(retrieval: RagRetrieval): string {
  if (retrieval.citations.length === 0) {
    return [
      "I could not find relevant passages in the indexed Quran, tafsir, hadith, or source collections for that question.",
      "",
      "Try rephrasing with a specific surah, verse, collection, narrator, or topic. If you are an administrator, run the RAG indexer so the corpus is populated.",
      "",
      AI_DISCLAIMER,
    ].join("\n");
  }

  const lines = [
    `The AI model is not configured, so here are the retrieved sourced passages for your question. **Mode:** ${retrieval.mode}.`,
    "",
    ...retrieval.citations.map(
      (citation) =>
        `- **${citation.ref}** — ${citation.snippet}${citation.grade ? ` _(grade: ${citation.grade})_` : ""}`,
    ),
    "",
    `Open the Sources & Credits page for publisher and edition details.`,
    "",
    AI_DISCLAIMER,
  ];
  return lines.join("\n");
}

/**
 * Stream an answer grounded in the retrieved context.
 * Yields plain text deltas. Falls back to a retrieval digest when the model is
 * not configured or the upstream call fails.
 */
export async function* streamRagAnswer(options: {
  query: string;
  retrieval: RagRetrieval;
  history?: Array<{ role: string; content: string }>;
}): AsyncGenerator<string> {
  const { query, retrieval, history } = options;
  const openai = getClient();

  if (!openai) {
    yield retrievalDigest(retrieval);
    return;
  }

  if (retrieval.chunks.length === 0) {
    yield retrievalDigest(retrieval);
    return;
  }

  const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
    { role: "system", content: SYSTEM_PROMPT },
  ];

  if (Array.isArray(history)) {
    for (const item of history.slice(-6)) {
      if ((item.role === "user" || item.role === "assistant") && item.content) {
        messages.push({ role: item.role, content: item.content.slice(0, 2000) });
      }
    }
  }

  messages.push({ role: "user", content: userPrompt(query, retrieval) });

  try {
    const stream = await openai.chat.completions.create({
      model: modelFor(retrieval.mode),
      messages,
      stream: true,
      max_completion_tokens: retrieval.mode === "light" ? 900 : 1600,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) yield content;
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    yield [
      "",
      `The AI answer could not be generated (${message.slice(0, 160)}). The retrieved passages above are still available in the Sources panel.`,
      "",
      AI_DISCLAIMER,
    ].join("\n");
  }
}

export async function answerWithRag(options: {
  query: string;
  retrieval: RagRetrieval;
  history?: Array<{ role: string; content: string }>;
}): Promise<string> {
  let answer = "";
  for await (const delta of streamRagAnswer(options)) answer += delta;
  return answer;
}
