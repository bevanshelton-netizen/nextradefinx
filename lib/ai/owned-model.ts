export type OwnedModelEnvironment = {
  IZAKHONO_LOCAL_MODEL_URL?: string;
  NEXAI_MODEL?: string;
  IZAKHONO_LOCAL_MODEL?: string;
  IZAKHONO_MODEL_TRUSTED_HOSTS?: string;
  NEXAI_LOCAL_MODEL_TOKEN?: string;
  IZAKHONO_LOCAL_MODEL_TOKEN?: string;
};

export type OwnedModelConfig = {
  endpoint: string;
  model: string;
  token?: string;
};

export type OwnedModelMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export type OwnedModelFetch = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

const loopbackHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

export function resolveOwnedModelConfig(env: OwnedModelEnvironment): OwnedModelConfig | null {
  const rawEndpoint = env.IZAKHONO_LOCAL_MODEL_URL?.trim();
  const model = (env.NEXAI_MODEL || env.IZAKHONO_LOCAL_MODEL || "").trim();
  if (!rawEndpoint || !model) return null;

  let url: URL;
  try {
    url = new URL(rawEndpoint);
  } catch {
    throw new Error("Owned model endpoint configuration is invalid.");
  }

  if (url.username || url.password || url.search || url.hash) {
    throw new Error("Owned model endpoint must not embed credentials or query data.");
  }

  const host = url.hostname.toLowerCase();
  const loopback = loopbackHosts.has(host);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && loopback)) {
    throw new Error("Owned model endpoint must use HTTPS unless it is loopback.");
  }

  const trustedHosts = new Set(
    (env.IZAKHONO_MODEL_TRUSTED_HOSTS || "")
      .split(",")
      .map(value => value.trim().toLowerCase())
      .filter(Boolean),
  );
  if (!loopback && !trustedHosts.has(host)) {
    throw new Error("Non-loopback owned model host is not allowlisted.");
  }

  const pathname = url.pathname.replace(/\/$/, "");
  if (pathname && !pathname.endsWith("/api/chat")) url.pathname = pathname + "/api/chat";
  else if (!pathname) url.pathname = "/api/chat";

  return {
    endpoint: url.toString(),
    model,
    token: env.NEXAI_LOCAL_MODEL_TOKEN || env.IZAKHONO_LOCAL_MODEL_TOKEN || undefined,
  };
}

export async function runOwnedModelChat(
  config: OwnedModelConfig,
  messages: OwnedModelMessage[],
  fetcher: OwnedModelFetch = fetch,
  timeoutMs = 20_000,
): Promise<{ text: string; model: string }> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(config.endpoint, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        ...(config.token ? { authorization: `Bearer ${config.token}` } : {}),
      },
      body: JSON.stringify({
        model: config.model,
        messages,
        stream: false,
        options: { temperature: 0.25, num_predict: 550 },
      }),
      signal: controller.signal,
    });

    if (!response.ok) throw new Error(`Owned model runtime returned HTTP ${response.status}.`);
    const payload = await response.json() as { message?: { content?: unknown } };
    const text = payload.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      throw new Error("Owned model runtime returned no assistant text.");
    }
    return { text: text.trim(), model: config.model };
  } finally {
    clearTimeout(timer);
  }
}

export type OwnedModelHealth =
  | { status: "ready" }
  | { status: "model-not-installed" }
  | { status: "unavailable" };

export async function checkOwnedModelRuntime(
  config: OwnedModelConfig,
  fetcher: OwnedModelFetch = fetch,
  timeoutMs = 3_000,
): Promise<OwnedModelHealth> {
  const endpoint = config.endpoint.replace(/\/api\/chat$/, "/api/tags");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetcher(endpoint, {
      method: "GET",
      headers: config.token ? { authorization: `Bearer ${config.token}` } : {},
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) return { status: "unavailable" };
    const payload = await response.json() as { models?: Array<{ name?: unknown; model?: unknown }> };
    const models = Array.isArray(payload.models) ? payload.models : [];
    const installed = models.some(entry => {
      const name = typeof entry.name === "string" ? entry.name : typeof entry.model === "string" ? entry.model : "";
      return name === config.model || name.startsWith(config.model + ":");
    });
    return installed ? { status: "ready" } : { status: "model-not-installed" };
  } catch {
    return { status: "unavailable" };
  } finally {
    clearTimeout(timer);
  }
}
