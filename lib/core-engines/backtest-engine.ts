import { calculatePortfolioMetrics, type ClosedTrade, type EquityPoint, type PortfolioMetrics } from "./portfolio-engine";

export type HistoricalBar = { timestamp: string; open: number; high: number; low: number; close: number; volume?: number };
export type BacktestConfig = {
  instrument: string;
  initialCapital: number;
  fastPeriod: number;
  slowPeriod: number;
  allocationPct: number;
  feeBps: number;
  slippageBps: number;
  periodsPerYear?: number;
};
export type BacktestResult = {
  mode: "HISTORICAL_SIMULATION_ONLY";
  instrument: string;
  config: BacktestConfig;
  metrics: PortfolioMetrics;
  equityCurve: EquityPoint[];
  trades: ClosedTrade[];
  warnings: string[];
};

function validateBars(bars: HistoricalBar[]) {
  if (bars.length < 3) throw new Error("At least three historical bars are required.");
  let previous = -Infinity;
  for (const b of bars) {
    const t = Date.parse(b.timestamp);
    if (!Number.isFinite(t) || t <= previous) throw new Error("Bars must have valid, strictly increasing timestamps.");
    previous = t;
    if (![b.open,b.high,b.low,b.close].every(Number.isFinite) || Math.min(b.open,b.high,b.low,b.close) <= 0) throw new Error("OHLC prices must be positive and finite.");
    if (b.high < Math.max(b.open,b.close,b.low) || b.low > Math.min(b.open,b.close,b.high)) throw new Error("Invalid OHLC range.");
  }
}

export function runMovingAverageBacktest(bars: HistoricalBar[], config: BacktestConfig): BacktestResult {
  validateBars(bars);
  if (!config.instrument.trim()) throw new Error("Instrument is required.");
  if (!Number.isFinite(config.initialCapital) || config.initialCapital <= 0) throw new Error("Initial capital must be positive.");
  if (!Number.isInteger(config.fastPeriod) || !Number.isInteger(config.slowPeriod) || config.fastPeriod < 2 || config.slowPeriod <= config.fastPeriod) throw new Error("Invalid moving-average periods.");
  if (!Number.isFinite(config.allocationPct) || config.allocationPct <= 0 || config.allocationPct > 1) throw new Error("allocationPct must be greater than 0 and at most 1.");
  if (![config.feeBps,config.slippageBps].every(v => Number.isFinite(v) && v >= 0)) throw new Error("Fees and slippage must be non-negative finite basis points.");
  if (bars.length <= config.slowPeriod) throw new Error("Insufficient bars for the selected slow moving average.");

  let cash = config.initialCapital;
  let quantity = 0;
  let entryPrice = 0;
  let entryFee = 0;
  let entryAt = "";
  const trades: ClosedTrade[] = [];
  const equityCurve: EquityPoint[] = [];
  const costRate = (config.feeBps + config.slippageBps) / 10_000;
  const avg = (values: number[]) => values.reduce((s,v) => s+v,0) / values.length;
  let pending: "enter" | "exit" | null = null;

  for (let i=0; i<bars.length; i++) {
    const bar = bars[i];
    // Orders generated at the prior close execute at this bar's open; no same-bar look-ahead.
    if (pending === "enter" && quantity === 0) {
      const fill = bar.open * (1 + costRate);
      const budget = cash * config.allocationPct;
      const qty = budget / (fill * (1 + config.feeBps/10_000));
      const notional = qty * fill;
      const fee = notional * config.feeBps/10_000;
      if (qty > 0 && notional + fee <= cash) {
        quantity = qty; cash -= notional + fee; entryPrice = fill; entryFee = fee; entryAt = bar.timestamp;
      }
    } else if (pending === "exit" && quantity > 0) {
      const fill = bar.open * (1 - costRate);
      const notional = quantity * fill;
      const fee = notional * config.feeBps/10_000;
      cash += notional - fee;
      const grossPnl = (fill-entryPrice)*quantity;
      const totalFees = entryFee + fee;
      trades.push({ instrument: config.instrument, side: "long", entryAt, exitAt: bar.timestamp,
        entryPrice, exitPrice: fill, quantity, grossPnl, fees: totalFees,
        netPnl: grossPnl-totalFees, returnPct: ((fill-entryPrice)/entryPrice)*100 });
      quantity=0; entryPrice=0; entryFee=0; entryAt="";
    }
    pending = null;
    const positionValue = quantity * bar.close;
    equityCurve.push({ timestamp: bar.timestamp, equity: cash + positionValue, cash, positionValue });

    if (i >= config.slowPeriod - 1 && i < bars.length - 1) {
      const fast = avg(bars.slice(i-config.fastPeriod+1,i+1).map(b=>b.close));
      const slow = avg(bars.slice(i-config.slowPeriod+1,i+1).map(b=>b.close));
      if (quantity === 0 && fast > slow) pending = "enter";
      else if (quantity > 0 && fast < slow) pending = "exit";
    }
  }

  // Close any remaining position at the final close, with costs, for an honest terminal equity.
  if (quantity > 0) {
    const last = bars[bars.length-1];
    const fill = last.close * (1-costRate);
    const notional = quantity*fill;
    const fee = notional*config.feeBps/10_000;
    cash += notional-fee;
    const grossPnl = (fill-entryPrice)*quantity;
    const totalFees = entryFee+fee;
    trades.push({ instrument:config.instrument, side:"long", entryAt, exitAt:last.timestamp,
      entryPrice, exitPrice:fill, quantity, grossPnl, fees:totalFees, netPnl:grossPnl-totalFees,
      returnPct:((fill-entryPrice)/entryPrice)*100 });
    quantity=0;
    equityCurve[equityCurve.length-1] = { timestamp:last.timestamp, equity:cash, cash, positionValue:0 };
  }

  const metrics = calculatePortfolioMetrics(equityCurve,trades,config.periodsPerYear ?? 252);
  return { mode:"HISTORICAL_SIMULATION_ONLY", instrument:config.instrument, config, metrics, equityCurve, trades,
    warnings:["Historical simulation is not a forecast or proof of future performance.",
      "Results depend on the supplied data and may omit survivorship bias, corporate actions, financing, taxes, borrow costs and market impact.",
      "Signals are calculated on completed bars and execute no earlier than the following bar open.",
      "This engine cannot submit orders or connect to a broker."] };
}
