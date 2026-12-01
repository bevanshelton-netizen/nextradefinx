import type { Quote } from "./types";

export type QuoteQuality = { valid: boolean; ageMs: number | null; spreadBps: number | null; reasons: string[] };

export function assessQuote(
  quote: Quote,
  options: { now?: number; maxAgeMs?: number; maxSpreadBps?: number } = {},
): QuoteQuality {
  const now = options.now ?? Date.now();
  const maxAgeMs = options.maxAgeMs ?? 30_000;
  const maxSpreadBps = options.maxSpreadBps ?? 100;
  const reasons: string[] = [];
  const time = Date.parse(quote.timestamp);
  const ageMs = Number.isFinite(time) ? now - time : null;

  if (!quote.instrument.trim()) reasons.push("Missing instrument identifier.");
  if (!quote.source.trim()) reasons.push("Missing data source.");
  if (!quote.currency.trim()) reasons.push("Missing quote currency.");
  if (!Number.isFinite(quote.bid) || !Number.isFinite(quote.ask) || quote.bid <= 0 || quote.ask <= 0) {
    reasons.push("Bid and ask must be positive finite numbers.");
  } else if (quote.ask < quote.bid) {
    reasons.push("Crossed quote: ask is below bid.");
  }
  if (ageMs === null) reasons.push("Invalid quote timestamp.");
  else if (ageMs < -2_000) reasons.push("Quote timestamp is materially in the future.");
  else if (ageMs > maxAgeMs) reasons.push("Quote is stale.");
  if (Number.isFinite(quote.bid) && Number.isFinite(quote.ask) && quote.bid > 0 && quote.ask >= quote.bid) {
    const mid = (quote.bid + quote.ask) / 2;
    const spreadBps = ((quote.ask - quote.bid) / mid) * 10_000;
    if (spreadBps > maxSpreadBps) reasons.push("Bid/ask spread exceeds configured quality threshold.");
    return { valid: reasons.length === 0, ageMs, spreadBps, reasons };
  }
  return { valid: false, ageMs, spreadBps: null, reasons };
}
