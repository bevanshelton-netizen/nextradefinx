export type NexAuditEvent = {
  eventId: string;
  eventType: string;
  occurredAt: string;
  engineVersion: string;
  correlationId: string;
  payloadJson: string;
};

export type NexQuoteRecord = {
  quoteId: string;
  instrument: string;
  assetClass: string;
  bid: number;
  ask: number;
  currency: string;
  source: string;
  sourceTimestamp: string;
  receivedAt: string;
  sequence: string | null;
  quality: "accepted" | "rejected";
  rejectionReason: string | null;
};

// Structural subset of Cloudflare D1. This keeps core code provider-agnostic
// and allows an owned D1-compatible runtime to supply the binding later.
export type D1Result = { success: boolean; meta?: { changes?: number }; error?: string };
export type D1Statement = {
  bind(...values: unknown[]): D1Statement;
  run<T = unknown>(): Promise<D1Result & { results?: T[] }>;
  first<T = unknown>(): Promise<T | null>;
};
export type D1Database = { prepare(sql: string): D1Statement };

export async function appendAuditEvent(db: D1Database, event: NexAuditEvent): Promise<"inserted" | "duplicate"> {
  if (!event.eventId.trim() || !event.eventType.trim() || !event.correlationId.trim() || !event.engineVersion.trim()) {
    throw new Error("Audit event identifiers and metadata are required.");
  }
  if (!Number.isFinite(Date.parse(event.occurredAt))) throw new Error("Audit event timestamp is invalid.");
  if (event.payloadJson.length > 64_000) throw new Error("Audit event payload exceeds 64 KB.");
  JSON.parse(event.payloadJson);
  const result = await db.prepare(
    "INSERT OR IGNORE INTO nex_audit_events (event_id,event_type,occurred_at,engine_version,correlation_id,payload_json) VALUES (?,?,?,?,?,?)",
  ).bind(event.eventId,event.eventType,event.occurredAt,event.engineVersion,event.correlationId,event.payloadJson).run();
  if (!result.success) throw new Error(result.error || "Audit event persistence failed.");
  return (result.meta?.changes ?? 0) > 0 ? "inserted" : "duplicate";
}

export async function appendQuote(db: D1Database, quote: NexQuoteRecord): Promise<"inserted" | "duplicate"> {
  if (!quote.quoteId.trim() || !quote.instrument.trim() || !quote.source.trim()) throw new Error("Quote identifiers are required.");
  if (![quote.bid, quote.ask].every(Number.isFinite) || quote.bid <= 0 || quote.ask < quote.bid) throw new Error("Quote prices are invalid.");
  if (!/^[A-Z]{3}$/.test(quote.currency)) throw new Error("Quote currency must be an ISO-style three-letter code.");
  if (!Number.isFinite(Date.parse(quote.sourceTimestamp)) || !Number.isFinite(Date.parse(quote.receivedAt))) throw new Error("Quote timestamps are invalid.");
  const result = await db.prepare(
    "INSERT OR IGNORE INTO nex_market_quotes (quote_id,instrument,asset_class,bid,ask,currency,source,source_timestamp,received_at,sequence,quality,rejection_reason) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
  ).bind(quote.quoteId,quote.instrument,quote.assetClass,quote.bid,quote.ask,quote.currency,quote.source,quote.sourceTimestamp,quote.receivedAt,quote.sequence,quote.quality,quote.rejectionReason).run();
  if (!result.success) throw new Error(result.error || "Quote persistence failed.");
  return (result.meta?.changes ?? 0) > 0 ? "inserted" : "duplicate";
}
