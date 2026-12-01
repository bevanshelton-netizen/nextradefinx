import type { Portfolio, Side, TradeIntent } from "./types";

export type PaperFill = { id: string; intentKey: string; instrument: string; side: Side; quantity: number; price: number; notional: number; filledAt: string; mode: "SIMULATION_ONLY" };
export type PaperLedger = { portfolio: Portfolio; fills: PaperFill[]; processedKeys: string[] };

export function applyPaperFill(ledger: PaperLedger, intent: TradeIntent, fillPrice: number, now = new Date().toISOString()): PaperLedger {
  if (ledger.processedKeys.includes(intent.idempotencyKey)) throw new Error("Duplicate intent: idempotency key already processed.");
  if (!Number.isFinite(fillPrice) || fillPrice <= 0) throw new Error("Paper fill price must be positive and finite.");
  const signedQty = intent.side === "buy" ? intent.quantity : -intent.quantity;
  const currentQty = ledger.portfolio.positions[intent.instrument] ?? 0;
  if (currentQty + signedQty < 0) throw new Error("Paper ledger cannot create a short position.");
  const notional = fillPrice * intent.quantity;
  const cashDelta = intent.side === "buy" ? -notional : notional;
  if (ledger.portfolio.cash + cashDelta < 0) throw new Error("Insufficient paper cash.");
  const fill: PaperFill = { id: `paper_${intent.idempotencyKey}`, intentKey: intent.idempotencyKey,
    instrument: intent.instrument, side: intent.side, quantity: intent.quantity, price: fillPrice,
    notional, filledAt: now, mode: "SIMULATION_ONLY" };
  return {
    portfolio: { ...ledger.portfolio, cash: ledger.portfolio.cash + cashDelta,
      positions: { ...ledger.portfolio.positions, [intent.instrument]: currentQty + signedQty } },
    fills: [...ledger.fills, fill], processedKeys: [...ledger.processedKeys, intent.idempotencyKey],
  };
}
