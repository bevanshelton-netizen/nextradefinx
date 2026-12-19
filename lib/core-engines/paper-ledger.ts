import type { Portfolio, Side, TradeIntent } from "./types";

export type PaperFill = { id: string; intentKey: string; instrument: string; side: Side; quantity: number; price: number; notional: number; filledAt: string; mode: "SIMULATION_ONLY" };
export type PaperLedger = { portfolio: Portfolio; fills: PaperFill[]; processedKeys: string[] };

export function applyPaperFill(ledger: PaperLedger, intent: TradeIntent, fillPrice: number, now = new Date().toISOString()): PaperLedger {
  if (!ledger || !ledger.portfolio || !Array.isArray(ledger.fills) || !Array.isArray(ledger.processedKeys)) {
    throw new Error("Paper ledger structure is invalid.");
  }
  if (intent.side !== "buy" && intent.side !== "sell") throw new Error("Trade side is invalid.");
  if (!intent.instrument.trim() || !intent.idempotencyKey.trim()) throw new Error("Instrument and idempotency key are required.");
  if (!Number.isFinite(intent.quantity) || intent.quantity <= 0) throw new Error("Quantity must be positive and finite.");
  if (!Number.isFinite(fillPrice) || fillPrice <= 0) throw new Error("Paper fill price must be positive and finite.");
  if (!Number.isFinite(Date.parse(now))) throw new Error("Paper fill timestamp is invalid.");
  if (!Number.isFinite(ledger.portfolio.cash) || ledger.portfolio.cash < 0) throw new Error("Paper cash must be non-negative and finite.");
  if (ledger.processedKeys.includes(intent.idempotencyKey)) throw new Error("Duplicate intent: idempotency key already processed.");

  const signedQty = intent.side === "buy" ? intent.quantity : -intent.quantity;
  const currentQty = ledger.portfolio.positions[intent.instrument] ?? 0;
  if (!Number.isFinite(currentQty) || currentQty < 0) throw new Error("Existing paper position is invalid.");
  if (currentQty + signedQty < -Number.EPSILON) throw new Error("Paper ledger cannot create a short position.");
  const notional = fillPrice * intent.quantity;
  if (!Number.isFinite(notional)) throw new Error("Paper fill notional is not finite.");
  const cashDelta = intent.side === "buy" ? -notional : notional;
  const nextCash = ledger.portfolio.cash + cashDelta;
  if (!Number.isFinite(nextCash) || nextCash < -Number.EPSILON) throw new Error("Insufficient paper cash.");

  const fill: PaperFill = { id: `paper_${intent.idempotencyKey}`, intentKey: intent.idempotencyKey,
    instrument: intent.instrument, side: intent.side, quantity: intent.quantity, price: fillPrice,
    notional, filledAt: now, mode: "SIMULATION_ONLY" };
  return {
    portfolio: { ...ledger.portfolio, cash: Math.max(0, nextCash),
      positions: { ...ledger.portfolio.positions, [intent.instrument]: Math.max(0, currentQty + signedQty) } },
    fills: [...ledger.fills, fill], processedKeys: [...ledger.processedKeys, intent.idempotencyKey],
  };
}
