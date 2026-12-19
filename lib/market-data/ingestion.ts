import { assessQuote } from "../core-engines/data-quality";
import type { AssetClass, Quote } from "../core-engines/types";
import type { NexQuoteRecord } from "../storage/d1-store";

export type RawMarketQuote = {
  instrument?: unknown;
  assetClass?: unknown;
  bid?: unknown;
  ask?: unknown;
  currency?: unknown;
  timestamp?: unknown;
  source?: unknown;
  sequence?: unknown;
};

const ASSET_CLASSES = new Set<AssetClass>(["equity","forex","crypto","commodity","index","future"]);

export function normalizeMarketQuote(raw: RawMarketQuote, receivedAt = new Date().toISOString()): {
  quote: Quote;
  record: NexQuoteRecord;
  valid: boolean;
  reasons: string[];
} {
  const instrument = typeof raw.instrument === "string" ? raw.instrument.trim().toUpperCase() : "";
  const assetClass = typeof raw.assetClass === "string" && ASSET_CLASSES.has(raw.assetClass as AssetClass)
    ? raw.assetClass as AssetClass : null;
  const currency = typeof raw.currency === "string" ? raw.currency.trim().toUpperCase() : "";
  const source = typeof raw.source === "string" ? raw.source.trim() : "";
  const timestamp = typeof raw.timestamp === "string" ? raw.timestamp : "";
  const bid = typeof raw.bid === "number" ? raw.bid : Number.NaN;
  const ask = typeof raw.ask === "number" ? raw.ask : Number.NaN;
  const quote: Quote = { instrument, bid, ask, currency, timestamp, source,
    sequence: typeof raw.sequence === "string" ? raw.sequence : undefined };
  const quality = assessQuote(quote, { now: Date.parse(receivedAt) });
  const reasons = [...quality.reasons];
  if (!assetClass) reasons.push("Unsupported or missing asset class.");
  const valid = reasons.length === 0;
  const sequence = typeof raw.sequence === "string" ? raw.sequence : null;
  const quoteId = sequence
    ? `${source}:${instrument}:${sequence}`
    : `${source}:${instrument}:${timestamp}:${bid}:${ask}`;
  const record: NexQuoteRecord = {
    quoteId, instrument, assetClass: assetClass ?? "unknown", bid, ask, currency, source,
    sourceTimestamp: timestamp, receivedAt,
    sequence, quality: valid ? "accepted" : "rejected",
    rejectionReason: valid ? null : reasons.join("; ").slice(0, 2_000),
  };
  return { quote, record, valid, reasons };
}
