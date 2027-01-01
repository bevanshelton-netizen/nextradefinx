export type MarketPhase = "pre_market" | "regular" | "break" | "after_hours" | "closed" | "unknown";

export type ProviderMarketStatus = {
  market: string;
  asOf: string;
  timezone: string;
  localTime: string;
  isOpen: boolean;
  phase: MarketPhase;
  tradeDate: string | null;
  nextChange: { at: string; phase: MarketPhase } | null;
  nextOpen: string | null;
  nextClose: string | null;
};

export type NexMarketStatus = ProviderMarketStatus & {
  label: string;
  region: "Africa" | "Americas" | "Europe" | "Asia-Pacific" | "Global";
  source: "MarketCalendars.com";
  executionEligible: false;
};

const MARKET_DIRECTORY: Record<string, { label: string; region: NexMarketStatus["region"] }> = {
  jse: { label: "Johannesburg Stock Exchange", region: "Africa" },
  nyse: { label: "New York Stock Exchange", region: "Americas" },
  nasdaq: { label: "Nasdaq", region: "Americas" },
  tsx: { label: "Toronto Stock Exchange", region: "Americas" },
  b3: { label: "B3 Brazil", region: "Americas" },
  lse: { label: "London Stock Exchange", region: "Europe" },
  xetra: { label: "Xetra", region: "Europe" },
  "euronext-paris": { label: "Euronext Paris", region: "Europe" },
  hkex: { label: "Hong Kong Exchanges", region: "Asia-Pacific" },
  tse: { label: "Tokyo Stock Exchange", region: "Asia-Pacific" },
  "cme-equity-futures": { label: "CME Equity Futures", region: "Americas" },
};

const VALID_PHASES = new Set<MarketPhase>(["pre_market", "regular", "break", "after_hours", "closed", "unknown"]);

function isIsoDate(value: unknown): value is string {
  return typeof value === "string" && Number.isFinite(Date.parse(value));
}

export function normalizeProviderStatuses(payload: unknown): NexMarketStatus[] {
  if (!payload || typeof payload !== "object" || !Array.isArray((payload as { markets?: unknown }).markets)) {
    throw new Error("Market calendar provider returned an invalid status payload.");
  }

  const records = (payload as { markets: unknown[] }).markets;
  const output: NexMarketStatus[] = [];

  for (const raw of records) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.market === "string" ? item.market.toLowerCase() : "";
    const directory = MARKET_DIRECTORY[id];
    if (!directory) continue;
    if (typeof item.isOpen !== "boolean" || typeof item.timezone !== "string" || !isIsoDate(item.asOf) || !isIsoDate(item.localTime)) continue;

    const phase = typeof item.phase === "string" && VALID_PHASES.has(item.phase as MarketPhase)
      ? item.phase as MarketPhase
      : "unknown";
    const nextChangeRaw = item.nextChange && typeof item.nextChange === "object"
      ? item.nextChange as Record<string, unknown>
      : null;
    const nextChange = nextChangeRaw && isIsoDate(nextChangeRaw.at)
      ? {
          at: nextChangeRaw.at,
          phase: typeof nextChangeRaw.phase === "string" && VALID_PHASES.has(nextChangeRaw.phase as MarketPhase)
            ? nextChangeRaw.phase as MarketPhase
            : "unknown",
        }
      : null;

    output.push({
      market: id,
      label: directory.label,
      region: directory.region,
      asOf: item.asOf,
      timezone: item.timezone,
      localTime: item.localTime,
      isOpen: item.isOpen,
      phase,
      tradeDate: typeof item.tradeDate === "string" ? item.tradeDate : null,
      nextChange,
      nextOpen: isIsoDate(item.nextOpen) ? item.nextOpen : null,
      nextClose: isIsoDate(item.nextClose) ? item.nextClose : null,
      source: "MarketCalendars.com",
      executionEligible: false,
    });
  }

  return output.sort((a, b) => a.region.localeCompare(b.region) || a.label.localeCompare(b.label));
}
