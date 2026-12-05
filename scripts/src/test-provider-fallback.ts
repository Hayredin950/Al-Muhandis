/**
 * T-021 acceptance test — proves the fallback chain without real keys.
 *
 * A local OpenAI-compatible mock server simulates:
 *   1. key rotation on 401
 *   2. same-key retry on 429
 *   3. model fallback on 5xx
 *   4. provider fallback (NVIDIA → Gemini)
 *   5. streaming fallback
 *   6. circuit breaker
 *   7. honest failure when no key exists
 *   8. status output that counts keys but never prints them
 *
 * Run: pnpm --filter @workspace/scripts test:providers
 */

import assert from "node:assert/strict";
import http from "node:http";
import type { AddressInfo } from "node:net";

type Scenario =
  | "ok"
  | "key-rotation"
  | "retry"
  | "model-fallback"
  | "provider-fallback"
  | "stream-fallback"
  | "all-fail";

interface Call {
  path: string;
  key: string;
  model: string;
  stream: boolean;
}

const state = {
  scenario: "ok" as Scenario,
  calls: [] as Call[],
};

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

function sendJson(res: http.ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
}

function completion(text: string): unknown {
  return {
    id: "mock",
    choices: [{ index: 0, message: { role: "assistant", content: text } }],
  };
}

function sendStream(res: http.ServerResponse, parts: string[]): void {
  res.writeHead(200, { "Content-Type": "text/event-stream" });
  for (const part of parts) {
    res.write(`data: ${JSON.stringify({ choices: [{ delta: { content: part } }] })}\n\n`);
  }
  res.write("data: [DONE]\n\n");
  res.end();
}

function handleScenario(
  scenario: Scenario,
  call: Call,
  res: http.ServerResponse,
): void {
  const isGemini = call.path.startsWith("/gemini/");

  switch (scenario) {
    case "ok":
      sendJson(res, 200, completion("ready"));
      return;

    case "key-rotation":
      if (call.key === "key-a") {
        sendJson(res, 401, { error: { message: "invalid key" } });
        return;
      }
      sendJson(res, 200, completion("rotated"));
      return;

    case "retry": {
      const prior = state.calls.filter(
        (item) => item.key === "key-a" && item.model === "model-a",
      ).length;
      if (call.model === "model-a" && call.key === "key-a" && prior === 1) {
        sendJson(res, 429, { error: { message: "rate limited" } });
        return;
      }
      sendJson(res, 200, completion("retried"));
      return;
    }

    case "model-fallback":
      if (call.model === "model-a") {
        sendJson(res, 500, { error: { message: "model down" } });
        return;
      }
      sendJson(res, 200, completion("second-model"));
      return;

    case "provider-fallback":
      if (isGemini) {
        sendJson(res, 200, completion("gemini"));
        return;
      }
      sendJson(res, 503, { error: { message: "nvidia unavailable" } });
      return;

    case "stream-fallback":
      if (call.model === "model-a") {
        sendJson(res, 500, { error: { message: "stream model down" } });
        return;
      }
      sendStream(res, ["Hel", "lo"]);
      return;

    case "all-fail":
      sendJson(res, 500, { error: { message: "provider down" } });
      return;

    default:
      sendJson(res, 500, { error: { message: "unknown scenario" } });
  }
}

async function main(): Promise<void> {
  const server = http.createServer(async (req, res) => {
    if (!req.url?.endsWith("/chat/completions")) {
      sendJson(res, 404, { error: { message: "not found" } });
      return;
    }

    let body: { model?: string; stream?: boolean } = {};
    try {
      body = JSON.parse(await readBody(req)) as { model?: string; stream?: boolean };
    } catch {
      sendJson(res, 400, { error: { message: "bad json" } });
      return;
    }

    const call: Call = {
      path: req.url,
      key: (req.headers.authorization ?? "").replace(/^Bearer\s+/i, ""),
      model: body.model ?? "",
      stream: body.stream === true,
    };
    state.calls.push(call);
    handleScenario(state.scenario, call, res);
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  const base = `http://127.0.0.1:${port}`;

  // Configure the registry before importing it: limits are read at module load.
  process.env.NVIDIA_BASE_URL = `${base}/v1`;
  process.env.NVIDIA_API_KEY = "key-a";
  process.env.NVIDIA_API_KEY_2 = "key-b";
  process.env.NVIDIA_CHAT_MODELS = "model-a,model-b";
  process.env.NVIDIA_EMBED_MODEL = "nvidia/nemotron-3.5-embed-1b";
  process.env.GEMINI_BASE_URL = `${base}/gemini/v1`;
  process.env.GEMINI_API_KEY = "gem-key";
  process.env.GEMINI_MODEL = "gemini-mock";
  process.env.AI_PROVIDER_ORDER = "nvidia,gemini";
  process.env.AI_MAX_ATTEMPTS = "2";
  process.env.AI_RETRY_BASE_MS = "5";
  process.env.AI_CIRCUIT_THRESHOLD = "2";
  process.env.AI_CIRCUIT_COOLDOWN_MS = "2000";
  process.env.AI_REQUEST_TIMEOUT_MS = "2000";
  delete process.env.OPENAI_API_KEY;
  delete process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  delete process.env.RAG_EMBEDDING_PROVIDER;

  const mod = await import("../../lib/integrations-openai-ai-server/src/providers");

  let passed = 0;
  const test = async (name: string, fn: () => Promise<void>): Promise<void> => {
    mod.resetProviderState();
    state.calls = [];
    await fn();
    passed += 1;
    console.log(`  ok  ${name}`);
  };

  console.log("T-021 provider fallback simulation");

  await test("key rotation on 401", async () => {
    state.scenario = "key-rotation";
    const result = await mod.chatWithFallback({
      messages: [{ role: "user", content: "hello" }],
    });
    assert.equal(result.provider, "nvidia");
    assert.equal(result.keyIndex, 1, "second key should win");
    assert.ok(result.fallbackPath.some((item: string) => item.includes("auth")));
  });

  await test("same-key retry on 429", async () => {
    state.scenario = "retry";
    const result = await mod.chatWithFallback({
      messages: [{ role: "user", content: "hello" }],
    });
    assert.equal(result.model, "model-a");
    assert.equal(result.attempts, 2, "one retry before success");
  });

  await test("model fallback on 500", async () => {
    state.scenario = "model-fallback";
    const result = await mod.chatWithFallback({
      messages: [{ role: "user", content: "hello" }],
    });
    assert.equal(result.model, "model-b");
  });

  await test("provider fallback NVIDIA → Gemini", async () => {
    state.scenario = "provider-fallback";
    const result = await mod.chatWithFallback({
      messages: [{ role: "user", content: "hello" }],
    });
    assert.equal(result.provider, "gemini");
    assert.equal(result.text, "gemini");
  });

  await test("streaming fallback before first token", async () => {
    state.scenario = "stream-fallback";
    let text = "";
    let finalProvider = "";
    for await (const event of mod.streamChatWithFallback({
      messages: [{ role: "user", content: "hello" }],
    })) {
      if (event.delta) text += event.delta;
      if (event.done && event.result) finalProvider = event.result.provider;
    }
    assert.equal(text, "Hello");
    assert.equal(finalProvider, "nvidia");
  });

  await test("circuit breaker opens after repeated provider failure", async () => {
    state.scenario = "all-fail";
    const attempt = async (): Promise<string[]> => {
      try {
        await mod.chatWithFallback({ messages: [{ role: "user", content: "hello" }] });
        return [];
      } catch (error) {
        return (error as { fallbackPath?: string[] }).fallbackPath ?? [];
      }
    };

    await attempt();
    await attempt();
    const before = state.calls.length;
    const path = await attempt();
    assert.equal(state.calls.length, before, "open circuit must skip all requests");
    assert.ok(path.some((item) => item.includes("circuit_open")));
  });

  await test("no keys → AIUnavailableError", async () => {
    const saved = {
      nvidia: process.env.NVIDIA_API_KEY,
      nvidia2: process.env.NVIDIA_API_KEY_2,
      gemini: process.env.GEMINI_API_KEY,
    };
    delete process.env.NVIDIA_API_KEY;
    delete process.env.NVIDIA_API_KEY_2;
    delete process.env.GEMINI_API_KEY;
    try {
      await assert.rejects(
        mod.chatWithFallback({ messages: [{ role: "user", content: "hello" }] }),
        (error: { code?: string }) => error.code === "ai_unavailable",
      );
    } finally {
      if (saved.nvidia) process.env.NVIDIA_API_KEY = saved.nvidia;
      if (saved.nvidia2) process.env.NVIDIA_API_KEY_2 = saved.nvidia2;
      if (saved.gemini) process.env.GEMINI_API_KEY = saved.gemini;
    }
  });

  await test("status counts keys and never exposes values", async () => {
    const status = mod.getAIStatus();
    assert.equal(status.providers.nvidia.keys, 2);
    assert.equal(status.providers.gemini.keys, 1);
    assert.equal(status.chat.configured, true);
    const serialized = JSON.stringify(status);
    assert.ok(!serialized.includes("key-a"));
    assert.ok(!serialized.includes("key-b"));
    assert.ok(!serialized.includes("gem-key"));
  });

  server.close();
  console.log(`\n${passed} checks passed. Keys were simulated locally and never used online.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
