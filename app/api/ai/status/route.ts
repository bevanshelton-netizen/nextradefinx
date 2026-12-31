import { checkOwnedModelRuntime, resolveOwnedModelConfig } from "@/lib/ai/owned-model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const externalFallbackEnabled = process.env.NEXAI_ALLOW_EXTERNAL_FALLBACK === "true";
  try {
    const config = resolveOwnedModelConfig({
      IZAKHONO_LOCAL_MODEL_URL: process.env.IZAKHONO_LOCAL_MODEL_URL,
      NEXAI_MODEL: process.env.NEXAI_MODEL,
      IZAKHONO_LOCAL_MODEL: process.env.IZAKHONO_LOCAL_MODEL,
      IZAKHONO_MODEL_TRUSTED_HOSTS: process.env.IZAKHONO_MODEL_TRUSTED_HOSTS,
      NEXAI_LOCAL_MODEL_TOKEN: process.env.NEXAI_LOCAL_MODEL_TOKEN,
      IZAKHONO_LOCAL_MODEL_TOKEN: process.env.IZAKHONO_LOCAL_MODEL_TOKEN,
    });

    if (!config) {
      return Response.json({
        provider: "izakhono-native",
        status: "not-configured",
        externalFallbackEnabled,
      }, { headers: { "Cache-Control": "no-store" } });
    }

    const health = await checkOwnedModelRuntime(config);
    return Response.json({
      provider: "izakhono-native",
      status: health.status,
      model: config.model,
      externalFallbackEnabled,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return Response.json({
      provider: "izakhono-native",
      status: "invalid-configuration",
      externalFallbackEnabled,
    }, { headers: { "Cache-Control": "no-store" } });
  }
}
