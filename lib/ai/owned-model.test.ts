import test from "node:test";
import assert from "node:assert/strict";
import { resolveOwnedModelConfig, runOwnedModelChat } from "./owned-model.ts";

test("requires an explicitly configured owned model and model name", () => {
  assert.equal(resolveOwnedModelConfig({}), null);
  assert.equal(resolveOwnedModelConfig({ IZAKHONO_LOCAL_MODEL_URL: "http://127.0.0.1:11434" }), null);
});

test("accepts loopback HTTP for a same-node private model runtime", () => {
  const config = resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "http://127.0.0.1:11434",
    NEXAI_MODEL: "qwen2.5:7b",
  });
  assert.equal(config?.endpoint, "http://127.0.0.1:11434/api/chat");
  assert.equal(config?.model, "qwen2.5:7b");
});

test("rejects non-HTTPS public endpoints and untrusted private hosts", () => {
  assert.throws(() => resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "http://model.example.com:11434",
    NEXAI_MODEL: "model",
  }), /HTTPS/);
  assert.throws(() => resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "https://model.internal:11434",
    NEXAI_MODEL: "model",
  }), /not allowlisted/);
});

test("allows only explicitly allowlisted HTTPS private endpoints", () => {
  const config = resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "https://model.internal:11434",
    IZAKHONO_MODEL_TRUSTED_HOSTS: "model.internal",
    NEXAI_MODEL: "model",
  });
  assert.equal(config?.endpoint, "https://model.internal:11434/api/chat");
});

test("rejects credentials embedded in model endpoint URLs", () => {
  assert.throws(() => resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "https://user:pass@model.internal",
    IZAKHONO_MODEL_TRUSTED_HOSTS: "model.internal",
    NEXAI_MODEL: "model",
  }), /must not embed credentials/);
});

test("calls the owned Ollama-compatible endpoint with the selected model", async () => {
  let receivedUrl = "";
  let receivedInit: RequestInit | undefined;
  const config = resolveOwnedModelConfig({
    IZAKHONO_LOCAL_MODEL_URL: "http://localhost:11434/api/chat",
    NEXAI_MODEL: "qwen2.5:7b",
    NEXAI_LOCAL_MODEL_TOKEN: "test-token",
  });
  assert.ok(config);
  const result = await runOwnedModelChat(config, [{ role: "user", content: "Explain risk/reward." }], async (url, init) => {
    receivedUrl = String(url);
    receivedInit = init;
    return new Response(JSON.stringify({ message: { content: "Risk/reward compares potential loss with potential gain." } }), { status: 200 });
  });
  assert.equal(receivedUrl, "http://localhost:11434/api/chat");
  assert.equal((receivedInit?.headers as Record<string,string>).authorization, "Bearer test-token");
  assert.match(String(receivedInit?.body), /qwen2.5:7b/);
  assert.match(result.text, /potential loss/);
});

test("does not expose upstream response bodies when inference fails", async () => {
  const config = { endpoint: "http://localhost:11434/api/chat", model: "test-model" };
  await assert.rejects(
    runOwnedModelChat(config, [{ role: "user", content: "hello" }], async () =>
      new Response("sensitive upstream body", { status: 502 })),
    /HTTP 502/,
  );
});
