export type AssetClass = "equity" | "forex" | "crypto" | "commodity" | "index" | "future";
export type Side = "buy" | "sell";
export type Quote = { instrument: string; bid: number; ask: number; currency: string; timestamp: string; source: string; sequence?: string };
export type Portfolio = { equity: number; cash: number; dailyRealizedPnl: number; openRisk: number; positions: Record<string, number> };
export type TradeIntent = { idempotencyKey: string; instrument: string; side: Side; quantity: number; referencePrice: number; stopPrice: number; currency: string; createdAt: string };
export type EngineDecision = { accepted: boolean; reasons: string[]; approvedQuantity: number; estimatedRisk: number; notional: number };
export type EngineHealth = { engine: string; status: "ready" | "degraded" | "blocked"; checkedAt: string; reasons: string[] };
