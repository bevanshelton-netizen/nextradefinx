import type { EngineDecision, Portfolio, TradeIntent } from "./types";

export type RiskPolicy = {
  maxRiskPerTrade: number;
  maxDailyLoss: number;
  maxOpenRisk: number;
  maxNotional: number;
  allowShortSelling: boolean;
  allowLeverage: boolean;
  killSwitch: boolean;
};

export const DEFAULT_PAPER_RISK_POLICY: RiskPolicy = {
  maxRiskPerTrade: 0.005,
  maxDailyLoss: 0.02,
  maxOpenRisk: 0.02,
  maxNotional: 0.25,
  allowShortSelling: false,
  allowLeverage: false,
  killSwitch: true,
};

export function evaluatePaperIntent(
  intent: TradeIntent,
  portfolio: Portfolio,
  policy: RiskPolicy = DEFAULT_PAPER_RISK_POLICY,
): EngineDecision {
  const reasons: string[] = [];
  const finite = [portfolio.equity, portfolio.cash, portfolio.dailyRealizedPnl, portfolio.openRisk,
    intent.quantity, intent.referencePrice, intent.stopPrice];
  if (policy.killSwitch) reasons.push("Kill switch is active.");
  if (finite.some((n) => !Number.isFinite(n))) reasons.push("Non-finite portfolio or order values.");
  if (portfolio.equity <= 0) reasons.push("Portfolio equity must be positive.");
  if (intent.quantity <= 0) reasons.push("Quantity must be positive.");
  if (intent.referencePrice <= 0 || intent.stopPrice <= 0) reasons.push("Prices must be positive.");
  if (!intent.instrument.trim() || !intent.idempotencyKey.trim()) reasons.push("Instrument and idempotency key are required.");
  if (!policy.allowShortSelling && intent.side === "sell" && (portfolio.positions[intent.instrument] ?? 0) <= 0) {
    reasons.push("Short selling is disabled; no existing long position is available to sell.");
  }
  const perUnitRisk = Math.abs(intent.referencePrice - intent.stopPrice);
  const estimatedRisk = perUnitRisk * intent.quantity;
  const notional = intent.referencePrice * intent.quantity;
  if (intent.side === "buy" && notional > portfolio.cash) reasons.push("Insufficient paper cash.");
  if (!policy.allowLeverage && notional > portfolio.equity) reasons.push("Leverage is disabled; order notional exceeds equity.");
  if (estimatedRisk > portfolio.equity * policy.maxRiskPerTrade) reasons.push("Trade risk exceeds per-trade risk limit.");
  if (portfolio.dailyRealizedPnl <= -portfolio.equity * policy.maxDailyLoss) reasons.push("Daily loss limit has been reached.");
  if (portfolio.openRisk + estimatedRisk > portfolio.equity * policy.maxOpenRisk) reasons.push("Aggregate open-risk limit would be exceeded.");
  if (notional > portfolio.equity * policy.maxNotional) reasons.push("Order notional exceeds configured portfolio allocation.");
  return { accepted: reasons.length === 0, reasons, approvedQuantity: reasons.length === 0 ? intent.quantity : 0,
    estimatedRisk: Number.isFinite(estimatedRisk) ? estimatedRisk : 0, notional: Number.isFinite(notional) ? notional : 0 };
}
