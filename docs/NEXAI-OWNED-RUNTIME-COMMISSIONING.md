# NexAI — IZAKHONO-owned runtime commissioning

## Purpose

NexTradeFinX prefers the IZAKHONO-owned model runtime for NexAI inference. The application uses the Ollama-compatible `/api/chat` protocol. It does not assume that a model service is running merely because the application has been built or deployed.

External inference is disabled by default. Set `NEXAI_ALLOW_EXTERNAL_FALLBACK=true` only after the owner deliberately approves that data-routing exception.

## Runtime prerequisites

The shared IZAKHONO model-runtime baseline is defined in the canonical `izakhono-builder` repository at `products/izakhono-ai-runtime`.

The baseline requires:
- a container runtime;
- persistent model storage;
- at least 8 GB RAM and 12 GB disk as the documented starting profile;
- CPU inference support (GPU optional);
- a model that is suitable for general multilingual financial education and instruction following.

The Builder's `qwen2.5-coder:3b` baseline is a code-generation model. Do not automatically select it for NexAI financial education. Choose and evaluate a chat-capable model for NexAI before configuring the production model name.

## Same-Software-NODE configuration

Keep the model service bound to loopback. Configure the NexTradeFinX application runtime with:

```dotenv
IZAKHONO_LOCAL_MODEL_URL=http://127.0.0.1:11434
NEXAI_MODEL=<approved-installed-chat-model>
NEXAI_ALLOW_EXTERNAL_FALLBACK=false
```

The adapter appends `/api/chat` when the configured URL is a base URL. The model must already be installed and available through the Ollama API.

## Separate Software-NODE configuration

If the application runtime and inference service are separate software workloads:
- connect them only through an authenticated private overlay;
- use HTTPS;
- set `IZAKHONO_MODEL_TRUSTED_HOSTS` to the exact private hostname;
- use `NEXAI_LOCAL_MODEL_TOKEN` where the private gateway requires bearer authentication;
- keep the inference endpoint off public ingress.

Never embed credentials in the URL. Never place tokens in source control, browser code, logs or chat prompts. Supply real values through FORTRESS / IZAKHONO secret management.

## Acceptance checks

1. Confirm the Ollama service is healthy from the approved runtime.
2. Confirm `GET /api/tags` lists the exact configured model.
3. Confirm the application can reach `POST /api/chat` through the approved private route.
4. Send a non-sensitive smoke-test question through NexAI.
5. Confirm the API response identifies `provider: izakhono-native`.
6. Confirm model failures return a controlled 503 when external fallback is disabled.
7. Confirm no prompt is sent to an external inference provider unless the explicit fallback switch is enabled.
8. Record endpoint health, model identifier, test result and release revision in the commissioning evidence.

A successful Next.js build or a configured environment variable is not runtime acceptance. Until all checks pass, NexAI must remain labelled unverified and the UI must handle the unavailable response clearly.

## Remaining platform controls

The current NexAI request limiter is in-memory and best-effort per runtime. Before customer-grade launch, add shared rate limiting through IZAKHONO EDGE / FORTRESS or an authenticated durable service. Do not use the in-memory limiter as a multi-instance abuse-control guarantee.
