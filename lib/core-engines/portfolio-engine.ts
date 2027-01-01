export type EquityPoint = { timestamp: string; equity: number; cash: number; positionValue: number };
export type ClosedTrade = { instrument: string; side: "long"; entryAt: string; exitAt: string; entryPrice: number; exitPrice: number; quantity: number; grossPnl: number; fees: number; netPnl: number; returnPct: number };
export type PortfolioMetrics = {
  startEquity: number; endEquity: number; netPnl: number; totalReturnPct: number;
  maxDrawdownPct: number; winRatePct: number; profitFactor: number | null;
  averageTradePnl: number; tradeCount: number; winningTrades: number; losingTrades: number;
  bestTrade: number | null; worstTrade: number | null; annualizedVolatilityPct: number | null;
  sharpeRatio: number | null;
};

function finitePositive(n: number, label: string) {
  if (!Number.isFinite(n) || n <= 0) throw new Error(`${label} must be positive and finite.`);
}

export function calculatePortfolioMetrics(points: EquityPoint[], trades: ClosedTrade[], periodsPerYear = 252): PortfolioMetrics {
  if (points.length < 2) throw new Error("At least two equity points are required.");
  if (!Number.isInteger(periodsPerYear) || periodsPerYear <= 0) throw new Error("periodsPerYear must be a positive integer.");
  for (const p of points) {
    finitePositive(p.equity, "Equity");
    if (!Number.isFinite(Date.parse(p.timestamp))) throw new Error("Equity point has invalid timestamp.");
  }
  const startEquity = points[0].equity;
  const endEquity = points[points.length - 1].equity;
  const returns: number[] = [];
  let peak = startEquity;
  let maxDrawdown = 0;
  for (let i = 0; i < points.length; i++) {
    const equity = points[i].equity;
    if (equity > peak) peak = equity;
    maxDrawdown = Math.max(maxDrawdown, (peak - equity) / peak);
    if (i > 0) returns.push(equity / points[i - 1].equity - 1);
  }
  const wins = trades.filter(t => t.netPnl > 0);
  const losses = trades.filter(t => t.netPnl < 0);
  const grossWins = wins.reduce((s,t) => s + t.netPnl, 0);
  const grossLosses = Math.abs(losses.reduce((s,t) => s + t.netPnl, 0));
  const mean = returns.length ? returns.reduce((s,r) => s + r, 0) / returns.length : 0;
  const variance = returns.length > 1 ? returns.reduce((s,r) => s + (r-mean)**2, 0) / (returns.length - 1) : 0;
  const volatility = Math.sqrt(variance);
  const averageTradePnl = trades.length ? trades.reduce((s,t) => s + t.netPnl, 0) / trades.length : 0;
  return {
    startEquity, endEquity, netPnl: endEquity - startEquity,
    totalReturnPct: (endEquity / startEquity - 1) * 100,
    maxDrawdownPct: maxDrawdown * 100,
    winRatePct: trades.length ? wins.length / trades.length * 100 : 0,
    profitFactor: grossLosses > 0 ? grossWins / grossLosses : grossWins > 0 ? null : 0,
    averageTradePnl, tradeCount: trades.length, winningTrades: wins.length, losingTrades: losses.length,
    bestTrade: trades.length ? Math.max(...trades.map(t => t.netPnl)) : null,
    worstTrade: trades.length ? Math.min(...trades.map(t => t.netPnl)) : null,
    annualizedVolatilityPct: returns.length > 1 ? volatility * Math.sqrt(periodsPerYear) * 100 : null,
    sharpeRatio: volatility > 0 ? mean / volatility * Math.sqrt(periodsPerYear) : null,
  };
}
