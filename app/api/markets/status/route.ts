import { NextResponse } from "next/server";
import { normalizeProviderStatuses } from "@/lib/markets/session-engine";

export const runtime = "nodejs";
export const revalidate = 300;

export async function GET() {
  const apiKey = process.env.MARKETCALENDARS_KEY;
  if (!apiKey) {
    return NextResponse.json(
      {
        status: "unconfigured",
        message: "Global session data is not connected yet. Configure MARKETCALENDARS_KEY on the server after provider and data-rights approval.",
        markets: [],
      },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  try {
    const response = await fetch("https://marketcalendars.com/api/v2/status", {
      headers: { Authorization: `Bearer ${apiKey}`, Accept: "application/json" },
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(8000),
    });

    if (!response.ok) {
      return NextResponse.json(
        { status: "provider_error", message: `Market calendar provider returned HTTP ${response.status}.`, markets: [] },
        { status: 502, headers: { "Cache-Control": "no-store" } },
      );
    }

    const payload: unknown = await response.json();
    const markets = normalizeProviderStatuses(payload);
    return NextResponse.json(
      {
        status: "available",
        source: "MarketCalendars.com",
        sourceAsOf: typeof payload === "object" && payload !== null && "asOf" in payload
          ? (payload as { asOf?: string }).asOf ?? null
          : null,
        markets,
        note: "Session status is informational. It does not confirm executable broker access or market-data rights.",
      },
      { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=300" } },
    );
  } catch {
    return NextResponse.json(
      { status: "unavailable", message: "Global session data is temporarily unavailable. No market is assumed open.", markets: [] },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }
}
