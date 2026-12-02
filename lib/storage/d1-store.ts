export type NexAuditEvent = { eventId:string; eventType:string; occurredAt:string; engineVersion:string; correlationId:string; payloadJson:string };
export type NexQuoteRecord = { quoteId:string; instrument:string; assetClass:string; bid:number; ask:number; currency:string; source:string; sourceTimestamp:string; receivedAt:string; sequence:string|null; quality:"accepted"|"rejected"; rejectionReason:string|null };
export type D1Result = { success:boolean; meta?:{changes?:number}; error?:string };
export type D1Statement = { bind(...values:unknown[]):D1Statement; run<T=unknown>():Promise<D1Result & {results?:T[]}>; first<T=unknown>():Promise<T|null> };
export type D1Database = { prepare(sql:string):D1Statement };

export async function appendAuditEvent(db:D1Database,event:NexAuditEvent):Promise<"inserted"|"duplicate"> {
 if(!event.eventId.trim()||!event.eventType.trim()||!event.correlationId.trim()||!event.engineVersion.trim()) throw new Error("Audit event identifiers and metadata are required.");
 if(!Number.isFinite(Date.parse(event.occurredAt))) throw new Error("Audit event timestamp is invalid.");
 if(event.payloadJson.length>64_000) throw new Error("Audit event payload exceeds 64 KB.");
 JSON.parse(event.payloadJson);
 const r=await db.prepare("INSERT OR IGNORE INTO nex_audit_events(event_id,event_type,occurred_at,engine_version,correlation_id,payload_json) VALUES(?,?,?,?,?,?)").bind(event.eventId,event.eventType,event.occurredAt,event.engineVersion,event.correlationId,event.payloadJson).run();
 if(!r.success) throw new Error(r.error||"Audit event persistence failed.");
 return (r.meta?.changes??0)>0?"inserted":"duplicate";
}
export async function appendQuote(db:D1Database,q:NexQuoteRecord):Promise<"inserted"|"duplicate"> {
 if(!q.quoteId.trim()) throw new Error("Quote ID is required.");
 if(q.quality==="accepted") {
  if(!q.instrument.trim()||!q.source.trim()||![q.bid,q.ask].every(Number.isFinite)||q.bid<=0||q.ask<q.bid||!/^[A-Z]{3}$/.test(q.currency)||!Number.isFinite(Date.parse(q.sourceTimestamp))||!Number.isFinite(Date.parse(q.receivedAt))) throw new Error("Accepted quote failed persistence validation.");
 } else if(!q.rejectionReason?.trim()) throw new Error("Rejected quote must include a reason.");
 const r=await db.prepare("INSERT OR IGNORE INTO nex_market_quotes(quote_id,instrument,asset_class,bid,ask,currency,source,source_timestamp,received_at,sequence,quality,rejection_reason) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)").bind(q.quoteId,q.instrument,q.assetClass,Number.isFinite(q.bid)?q.bid:null,Number.isFinite(q.ask)?q.ask:null,q.currency,q.source,q.sourceTimestamp,q.receivedAt,q.sequence,q.quality,q.rejectionReason).run();
 if(!r.success) throw new Error(r.error||"Quote persistence failed.");
 return (r.meta?.changes??0)>0?"inserted":"duplicate";
}
