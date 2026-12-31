import { nextSignal, type BotConfig, type Candle, DEFAULT_CONFIG } from './nexai-night-trader.ts';

export interface ValidationTrade {
  side: 'LONG' | 'SHORT';
  entry: number;
  exit: number;
  units: number;
  pnl: number;
  reason: 'TARGET' | 'STOP' | 'END_OF_TEST';
  openedAt: string;
  closedAt: string;
}

type OpenValidationPosition = Omit<ValidationTrade, 'exit' | 'pnl' | 'reason' | 'closedAt'> & {
  stop: number;
  target: number;
};

export interface ValidationMetrics {
  startingEquity: number;
  endingEquity: number;
  netPnl: number;
  returnPct: number;
  trades: number;
  wins: number;
  losses: number;
  winRatePct: number;
  grossProfit: number;
  grossLoss: number;
  profitFactor: number;
  expectancyPerTrade: number;
  maxDrawdownPct: number;
  maxDrawdownAmount: number;
  dailyKillSwitchTriggered: boolean;
  notes: string[];
}

export interface ValidationResult {
  symbol: string;
  bars: number;
  config: BotConfig;
  trades: ValidationTrade[];
  metrics: ValidationMetrics;
}

function closeTrade(
  trade: OpenValidationPosition,
  exit: number,
  reason: ValidationTrade['reason'],
  closedAt: string,
): ValidationTrade {
  const direction = trade.side === 'LONG' ? 1 : -1;
  return {
    ...trade,
    exit,
    pnl: (exit - trade.entry) * trade.units * direction,
    reason,
    closedAt,
  };
}

/**
 * Deterministic historical validator for NexAI/NexSim.
 * It never submits an order and uses candle OHLC only.
 * If a candle touches both stop and target, STOP wins (conservative assumption).
 */
export function validateStrategy(
  candles: Candle[],
  config: BotConfig = DEFAULT_CONFIG,
  startingEquity = config.startingEquity,
  symbol = 'VALIDATION',
): ValidationResult {
  if (!Array.isArray(candles)) throw new Error('Candles must be supplied as an array.');
  if (!Number.isFinite(startingEquity) || startingEquity <= 0) {
    throw new Error('Starting equity must be a positive finite amount.');
  }
  if (!Number.isInteger(config.fastEma) || !Number.isInteger(config.slowEma) ||
      config.fastEma < 2 || config.slowEma <= config.fastEma ||
      !Number.isInteger(config.atrPeriod) || config.atrPeriod < 2) {
    throw new Error('EMA and ATR periods must be valid positive integers, with slow EMA greater than fast EMA.');
  }
  if (!Number.isFinite(config.riskPerTradePct) || config.riskPerTradePct <= 0 || config.riskPerTradePct > 0.25 ||
      !Number.isFinite(config.maxDailyLossPct) || config.maxDailyLossPct <= 0 || config.maxDailyLossPct > 2 ||
      config.maxOpenPositions !== 1 ||
      !Number.isFinite(config.atrStopMultiple) || config.atrStopMultiple <= 0 ||
      !Number.isFinite(config.rewardRisk) || config.rewardRisk <= 0) {
    throw new Error('Strategy risk settings exceed the NexAI paper-validation safety limits.');
  }
  if (candles.length < Math.max(config.slowEma, config.atrPeriod) + 5) {
    throw new Error('Not enough candles for validation.');
  }
  let previousTime = Number.NEGATIVE_INFINITY;
  for (const candle of candles) {
    const values = [candle.time, candle.open, candle.high, candle.low, candle.close];
    if (!values.every(Number.isFinite) || candle.time <= previousTime ||
        candle.open <= 0 || candle.high <= 0 || candle.low <= 0 || candle.close <= 0 ||
        candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close, candle.high) ||
        (candle.volume !== undefined && (!Number.isFinite(candle.volume) || candle.volume < 0))) {
      throw new Error('Candles must be chronological and contain valid OHLC prices and non-negative volume.');
    }
    previousTime = candle.time;
  }

  let equity = startingEquity;
  let peakEquity = startingEquity;
  let maxDrawdownAmount = 0;
  let maxDrawdownPct = 0;
  let dailyStartEquity = startingEquity;
  let dailyKillSwitchActive = false;
  let dailyKillSwitchEverTriggered = false;
  let position: OpenValidationPosition | null = null;
  const trades: ValidationTrade[] = [];
  let currentDay = new Date(candles[0].time * 1000).toISOString().slice(0, 10);

  const updateRisk = () => {
    peakEquity = Math.max(peakEquity, equity);
    const ddAmount = peakEquity - equity;
    maxDrawdownAmount = Math.max(maxDrawdownAmount, ddAmount);
    maxDrawdownPct = Math.max(maxDrawdownPct, peakEquity > 0 ? (ddAmount / peakEquity) * 100 : 0);
  };

  for (let i = 0; i < candles.length; i += 1) {
    const bar = candles[i];
    const day = new Date(bar.time * 1000).toISOString().slice(0, 10);
    if (day !== currentDay) {
      currentDay = day;
      dailyStartEquity = equity;
      dailyKillSwitchActive = false;
    }

    if (position) {
      const hitStop = position.side === 'LONG' ? bar.low <= position.stop : bar.high >= position.stop;
      const hitTarget = position.side === 'LONG' ? bar.high >= position.target : bar.low <= position.target;
      if (hitStop || hitTarget) {
        const exit = hitStop ? position.stop : position.target;
        const reason: ValidationTrade['reason'] = hitStop ? 'STOP' : 'TARGET';
        const trade = closeTrade(position, exit, reason, new Date(bar.time * 1000).toISOString());
        equity += trade.pnl;
        trades.push(trade);
        position = null;
        updateRisk();
      }
    }

    if (!position && !dailyKillSwitchActive) {
      const dailyLossPct = dailyStartEquity > 0 ? ((dailyStartEquity - equity) / dailyStartEquity) * 100 : 100;
      if (dailyLossPct >= config.maxDailyLossPct) {
        dailyKillSwitchActive = true;
        dailyKillSwitchEverTriggered = true;
      } else {
        const signal = nextSignal(candles.slice(0, i + 1), equity, equity - dailyStartEquity, 0, config);
        if (signal.side !== 'FLAT') {
          position = {
            side: signal.side,
            entry: signal.entry,
            stop: signal.stop,
            target: signal.target,
            units: signal.units,
            openedAt: new Date(bar.time * 1000).toISOString(),
          };
        }
      }
    }
  }

  const last = candles[candles.length - 1];
  if (position) {
    const trade = closeTrade(position, last.close, 'END_OF_TEST', new Date(last.time * 1000).toISOString());
    equity += trade.pnl;
    trades.push(trade);
    position = null;
    updateRisk();
  }

  const wins = trades.filter((t) => t.pnl > 0).length;
  const losses = trades.filter((t) => t.pnl < 0).length;
  const grossProfit = trades.filter((t) => t.pnl > 0).reduce((sum, t) => sum + t.pnl, 0);
  const grossLoss = Math.abs(trades.filter((t) => t.pnl < 0).reduce((sum, t) => sum + t.pnl, 0));
  const netPnl = equity - startingEquity;
  const profitFactor = grossLoss === 0 ? (grossProfit > 0 ? Number.POSITIVE_INFINITY : 0) : grossProfit / grossLoss;

  return {
    symbol,
    bars: candles.length,
    config,
    trades,
    metrics: {
      startingEquity,
      endingEquity: equity,
      netPnl,
      returnPct: (netPnl / startingEquity) * 100,
      trades: trades.length,
      wins,
      losses,
      winRatePct: trades.length ? (wins / trades.length) * 100 : 0,
      grossProfit,
      grossLoss,
      profitFactor,
      expectancyPerTrade: trades.length ? netPnl / trades.length : 0,
      maxDrawdownPct,
      maxDrawdownAmount,
      dailyKillSwitchTriggered: dailyKillSwitchEverTriggered,
      notes: [
        'Historical simulation only; no live orders are submitted.',
        'OHLC ambiguity is resolved conservatively: when stop and target are both touched in one candle, stop is assumed first.',
        'Results can be affected by spread, slippage, fees, liquidity and data quality; those must be modelled before any live consideration.',
        'Signal generation uses only candles available through the current bar; no future bars are supplied to the strategy.',
      ],
    },
  };
}
