import { createHash } from "node:crypto";
import { generateText } from "ai";
import { resolveOwnedModelConfig, runOwnedModelChat } from "@/lib/ai/owned-model";

export const runtime = "nodejs";

const localeNames: Record<string,string> = {
  en:"English","zh-CN":"Mandarin Chinese",hi:"Hindi",es:"Spanish",ar:"Arabic",fr:"French",
  bn:"Bengali",pt:"Portuguese",ru:"Russian",ur:"Urdu",id:"Indonesian",de:"German",
  ja:"Japanese",ko:"Korean",tr:"Turkish",sw:"Swahili",ha:"Hausa",pcm:"Nigerian Pidgin",
  am:"Amharic",yo:"Yoruba",ig:"Igbo",zu:"isiZulu",xh:"isiXhosa",af:"Afrikaans",
  nso:"Sepedi",st:"Sesotho",tn:"Setswana",ss:"siSwati",ve:"Tshivenda",ts:"itsonga",nr:"isiNdebele"
};

const WINDOW_MS = 10 * 60 * 1000;
const MAX_REQUESTS = 8;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function consumeRateLimit(clientHash: string, now = Date.now()) {
  let bucket = rateBuckets.get(clientHash);
  if (!bucket || bucket.resetAt <= now) {
    bucket = { count: 0, resetAt: now + WINDOW_MS };
    rateBuckets.set(clientHash, bucket);
  }
  if (rateBuckets.size > 10_000) {
    for (const [key, value] of rateBuckets) {
      if (value.resetAt <= now) rateBuckets.delete(key);
    }
    while (rateBuckets.size > 10_000) {
      const oldest = rateBuckets.keys().next().value;
      if (!oldest) break;
      rateBuckets.delete(oldest);
    }
  }
  bucket.count += 1;
  return {
    allowed: bucket.count <= MAX_REQUESTS,
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
    remaining: Math.max(0, MAX_REQUESTS - bucket.count),
  };
}

function systemPrompt(language: string) {
  return `You are NexAI, an Africa-built multilingual financial education and market-intelligence assistant.
Respond in ${language}.
Be clear, practical and concise.
Never invent current prices, breaking news, market status, or portfolio facts. You do not have a live quote feed inside this chat request unless the user explicitly supplies the figures.
Clearly distinguish education, simulated trading and regulated real-money execution.
Never promise profit or guaranteed returns.
When asked what to buy, sell, short or trade, provide an analytical framework, scenarios, risks and questions to consider rather than pretending to know the user's full circumstances or giving a guaranteed directive.
Explain financial terms simply when useful.
Do not claim an order has been placed. Real-money execution is disabled in NexTradeFinX until licensed broker connectivity and jurisdiction controls are active.`;
}

function unavailableResponse(code: string, error: string) {
  return Response.json(
    { code, error },
    { status: 503, headers: { "Cache-Control": "no-store", "Retry-After": "60" } },
  );
}

export async function POST(request: Request) {
  let raw: string;
  try {
    raw = await request.text();
  } catch {
    return Response.json({ error: "Request body could not be read." }, { status: 400 });
  }
  if (Buffer.byteLength(raw, "utf8") > 8_192) {
    return Response.json({ error: "Request is too large." }, { status: 413 });
  }

  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: "Request body must be valid JSON." }, { status: 400 });
  }

  const payload = body && typeof body === "object" && !Array.isArray(body) ? body as Record<string, unknown> : {};
  const question = typeof payload.question === "string" ? payload.question.trim() : "";
  const locale = typeof payload.locale === "string" ? payload.locale : "en";

  if (!question) return Response.json({ error: "Please enter a question." }, { status: 400 });
  if (question.length > 1_200) {
    return Response.json({ error: "Please shorten the question to 1,200 characters." }, { status: 413 });
  }

  const forwarded = request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "anonymous";
  const user = createHash("sha256").update(forwarded).digest("hex").slice(0, 24);
  const limit = consumeRateLimit(user);
  if (!limit.allowed) {
    return Response.json(
      { error: "NexAI request limit reached. Please wait before trying again." },
      { status: 429, headers: { "Retry-After": String(limit.retryAfter), "Cache-Control": "no-store" } },
    );
  }

  const language = localeNames[locale] || "English";
  const system = systemPrompt(language);
  const messages = [{ role: "system" as const, content: system }, { role: "user" as const, content: question }];
  const allowExternalFallback = process.env.NEXAI_ALLOW_EXTERNAL_FALLBACK === "true";

  try {
    const ownedConfig = resolveOwnedModelConfig({
      IZAKHONO_LOCAL_MODEL_URL: process.env.IZAKHONO_LOCAL_MODEL_URL,
      NEXAI_MODEL: process.env.NEXAI_MODEL,
      IZAKHONO_LOCAL_MODEL: process.env.IZAKHONO_LOCAL_MODEL,
      IZAKHONO_MODEL_TRUSTED_HOSTS: process.env.IZAKHONO_MODEL_TRUSTED_HOSTS,
      NEXAI_LOCAL_MODEL_TOKEN: process.env.NEXAI_LOCAL_MODEL_TOKEN,
      IZAKHONO_LOCAL_MODEL_TOKEN: process.env.IZAKHONO_LOCAL_MODEL_TOKEN,
    });
    if (ownedConfig) {
      try {
        const result = await runOwnedModelChat(ownedConfig, messages);
        return Response.json(
          { text: result.text, model: result.model, provider: "izakhono-native", remainingRequests: limit.remaining },
          { headers: { "Cache-Control": "no-store" } },
        );
      } catch (error) {
        console.error("NexAI owned model inference unavailable", error instanceof Error ? error.message : "unknown error");
        if (!allowExternalFallback) {
          return unavailableResponse("NEXAI_OWNED_RUNTIME_UNAVAILABLE", "NexAI's IZAKHONO model runtime is temporarily unavailable.");
        }
      }
    } else if (!allowExternalFallback) {
      return unavailableResponse("NEXAI_OWNED_RUNTIME_NOT_CONFIGURED", "NexAI's IZAKHONO model runtime has not yet been connected.");
    }

    const { text } = await generateText({
      model: "openai/gpt-5.4",
      system,
      prompt: question,
      maxOutputTokens: 550,
      temperature: 0.25,
      maxRetries: 1,
      timeout: { totalMs: 20000 },
      providerOptions: {
        gateway: {
          user,
          tags: ["product:nexai-global-markets","feature:market-chat","fallback:approved-external"],
          disallowPromptTraining: true
        }
      }
    });

    return Response.json(
      { text, model: "openai/gpt-5.4", provider: "approved-external-fallback", remainingRequests: limit.remaining },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    console.error("NexAI generation failed", error instanceof Error ? error.message : "unknown error");
    return unavailableResponse("AI_TEMPORARILY_UNAVAILABLE", "NexAI is temporarily unavailable. Live Markets, NexLearn, Practice Trade and NexRisk remain available.");
  }
}
