import { assessQuote } from "./data-quality";
import { evaluatePaperIntent, type RiskPolicy } from "./risk-engine";
import { applyPaperFill, type PaperLedger } from "./paper-ledger";
import type { Quote, TradeIntent } from "./types";

export type PaperSimulationResult =
  | { status: "rejected"; reasons: string[]; ledger: PaperLedger; mode: "SIMULATION_ONLY" }
  | { status: "filled"; fillId: string; fillPrice: number; ledger: PaperLedger; mode: "SIMULATION_ONLY" };

export function simulatePaperIntent(
  ledger: PaperLedger,
  intent: TradeIntent,
  quote: Quote,
  policy: RiskPolicy,
  options: { now?: number; maxQuoteAgeMs?: number; maxSpreadBps?: number } = {},
): PaperSimulationResult {
  const now = options.now ?? Date.now();
  const reasons: string[] = [];

  if (quote.instrument !== intent.instrument) reasons.push("Quote instrument does not match trade intent.");
  if (quote.currency.toUpperCase() !== intent.currency.toUpperCase()) reasons.push("Quote currency does not match intent currency.");
  const quality = assessQuote(quote, {
    now,
    maxAgeMs: options.maxQuoteAgeMs ?? 30_000,
    maxSpreadBps: options.maxSpreadBps ?? 100,
  });
  reasons.push(...quality.reasons);

  if (!Number.isFinite(Date.parse(intent.createdAt))) reasons.push("Intent timestamp is invalid.");
  else if (Date.parse(intent.createdAt) > now + 2_000) reasons.push("Intent timestamp is in the future.");
  if (!Number.isFinite(intent.quantity) || intent.quantity <= 0) reasons.push("Quantity must be positive and finite.");
  if (!Number.isFinite(intent.referencePrice) || intent.referencePrice <= 0) reasons.push("Reference price must be positive and finite.");
  if (!Number.isFinite(intent.stopPrice) || intent.stopPrice <= 0) reasons.push("Stop price must be positive and finite.");

  if (reasons.length) return { status: "rejected", reasons, ledger, mode: "SIMULATION_ONLY" };

  const fillPrice = intent.side === "buy" ? quote.ask : quote.bid;
  // Risk is evaluated against the simulated executable side, not a possibly optimistic reference price.
  const executableIntent = { ...intent, referencePrice: fillPrice };
  const decision = evaluatePaperIntent(executableIntent, ledger.portfolio, policy);
  if (!decision.accepted) return { status: "rejected", reasons: decision.reasons, ledger, mode: "SIMULATION_ONLY" };

  try {
    const nextLedger = applyPaperFill(ledger, intent, fillPrice, new Date(now).toISOString());
    return { status: "filled", fillId: nextLedger.fills[nextLedger.fills.length - 1].id, fillPrice, ledger: nextLedger, mode: "SIMULATION_ONLY" };
  } catch (error) {
    return { status: "rejected", reasons: [error instanceof Error ? error.message : "Paper ledger rejected the fill."], ledger, mode: "SIMULATION_ONLY" };
  }
}
