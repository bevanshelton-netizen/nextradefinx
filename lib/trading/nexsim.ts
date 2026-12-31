export type SimSide = 'LONG' | 'SHORT';

export interface SimPosition {
  id: string;
  side: SimSide;
  instrument: string;
  thesis: string;
  selfAssessedConfidence: number | null;
  entry: number;
  stop: number;
  target: number;
  units: number;
  openedAt: string;
}

export interface SimTrade {
  id: string;
  side: SimSide;
  instrument: string;
  thesis: string;
  selfAssessedConfidence: number | null;
  entry: number;
  exit: number;
  stop: number | null;
  target: number | null;
  units: number;
  pnl: number;
  maxAdverseExcursion: number | null;
  maxFavourableExcursion: number | null;
  drawdownImpactPct: number;
  reason: 'TARGET' | 'STOP' | 'MANUAL';
  openedAt: string;
  closedAt: string;
}

export interface SimAccount {
  startingEquity: number;
  equity: number;
  peakEquity: number;
  maxDrawdownPct: number;
  dailyStartEquity: number;
  dailyPnl: number;
  openPosition: SimPosition | null;
  trades: SimTrade[];
}

export function createSimAccount(startingEquity = 100_000): SimAccount {
  if (!Number.isFinite(startingEquity) || startingEquity <= 0) {
    throw new Error('Starting simulation equity must be a positive finite amount.');
  }
  return {
    startingEquity,
    equity: startingEquity,
    peakEquity: startingEquity,
    maxDrawdownPct: 0,
    dailyStartEquity: startingEquity,
    dailyPnl: 0,
    openPosition: null,
    trades: [],
  };
}

function updateDrawdown(account: SimAccount) {
  account.peakEquity = Math.max(account.peakEquity, account.equity);
  const drawdown = account.peakEquity === 0 ? 0 : ((account.peakEquity - account.equity) / account.peakEquity) * 100;
  account.maxDrawdownPct = Math.max(account.maxDrawdownPct, drawdown);
}

export function openSimPosition(
  account: SimAccount,
  position: Omit<SimPosition, 'id' | 'openedAt'>,
  now = new Date(),
): SimAccount {
  if (account.openPosition) throw new Error('NexSim allows one open position at a time.');
  if (![position.entry, position.stop, position.target, position.units].every(Number.isFinite)) {
    throw new Error('Position prices and units must be finite numbers.');
  }
  if (position.units <= 0) throw new Error('Position size must be positive.');
  if (typeof position.instrument !== 'string' || !position.instrument.trim() || position.instrument.trim().length > 32) {
    throw new Error('Enter a valid instrument symbol of up to 32 characters.');
  }
  if (typeof position.thesis !== 'string' || position.thesis.trim().length > 500) {
    throw new Error('Trade thesis must be 500 characters or fewer.');
  }
  if (position.selfAssessedConfidence !== null &&
      (!Number.isFinite(position.selfAssessedConfidence) || position.selfAssessedConfidence < 0 || position.selfAssessedConfidence > 1)) {
    throw new Error('Self-assessed confidence must be null or a value between 0 and 1.');
  }
  if (position.stop <= 0 || position.target <= 0 || position.entry <= 0) {
    throw new Error('Prices must be positive.');
  }
  if (!Number.isFinite(account.equity) || account.equity <= 0 ||
      !Number.isFinite(account.dailyStartEquity) || account.dailyStartEquity <= 0 ||
      !Number.isFinite(account.dailyPnl)) {
    throw new Error('Simulation account risk state is invalid.');
  }
  const plannedRisk = Math.abs(position.entry - position.stop) * position.units;
  const maxTradeRisk = account.equity * 0.0025;
  const remainingDailyLossBudget = Math.max(0, account.dailyStartEquity * 0.02 + account.dailyPnl);
  if (plannedRisk > maxTradeRisk) {
    throw new Error('Planned stop risk exceeds the 0.25% per-trade simulation limit.');
  }
  if (isDailyKillSwitchTriggered(account, 2) || plannedRisk > remainingDailyLossBudget) {
    throw new Error('Daily loss limit or remaining daily risk budget prevents a new simulation position.');
  }
  if (position.side === 'LONG' && !(position.stop < position.entry && position.target > position.entry)) {
    throw new Error('A long position requires stop < entry < target.');
  }
  if (position.side === 'SHORT' && !(position.target < position.entry && position.stop > position.entry)) {
    throw new Error('A short position requires target < entry < stop.');
  }

  account.openPosition = {
    ...position,
    id: `sim-${now.getTime()}-${account.trades.length}`,
    openedAt: now.toISOString(),
  };
  return account;
}

export function closeSimPosition(
  account: SimAccount,
  exit: number,
  reason: SimTrade['reason'],
  now = new Date(),
): SimAccount {
  const position = account.openPosition;
  if (!position) throw new Error('No open simulation position.');
  if (!Number.isFinite(exit) || exit <= 0) throw new Error('Exit price must be a positive finite number.');
  if (!['TARGET', 'STOP', 'MANUAL'].includes(reason)) throw new Error('Close reason is invalid.');
  if (reason === 'TARGET' && (position.side === 'LONG' ? exit < position.target : exit > position.target)) {
    throw new Error('A target outcome requires an exit price at or beyond the target level.');
  }
  if (reason === 'STOP' && (position.side === 'LONG' ? exit > position.stop : exit < position.stop)) {
    throw new Error('A stop outcome requires an exit price at or beyond the stop level.');
  }

  const direction = position.side === 'LONG' ? 1 : -1;
  const pnl = (exit - position.entry) * position.units * direction;
  if (!Number.isFinite(pnl)) throw new Error('Calculated simulation P/L is not finite.');

  account.equity += pnl;
  account.dailyPnl = account.equity - account.dailyStartEquity;
  const previousMaxDrawdownPct = account.maxDrawdownPct;
  const trade: SimTrade = {
    id: position.id,
    side: position.side,
    instrument: position.instrument,
    thesis: position.thesis,
    selfAssessedConfidence: position.selfAssessedConfidence,
    entry: position.entry,
    exit,
    stop: position.stop,
    target: position.target,
    units: position.units,
    pnl,
    maxAdverseExcursion: null,
    maxFavourableExcursion: null,
    drawdownImpactPct: 0,
    reason,
    openedAt: position.openedAt,
    closedAt: now.toISOString(),
  };
  account.trades.push(trade);
  account.openPosition = null;
  updateDrawdown(account);
  trade.drawdownImpactPct = account.maxDrawdownPct - previousMaxDrawdownPct;
  return account;
}

export function resetSimDay(account: SimAccount) {
  account.dailyStartEquity = account.equity;
  account.dailyPnl = 0;
  return account;
}

export function isDailyKillSwitchTriggered(account: SimAccount, maxDailyLossPct = 2): boolean {
  if (!Number.isFinite(maxDailyLossPct) || maxDailyLossPct <= 0 ||
      !Number.isFinite(account.dailyStartEquity) || account.dailyStartEquity <= 0 ||
      !Number.isFinite(account.equity) || account.equity < 0) return true;
  const lossPct = ((account.dailyStartEquity - account.equity) / account.dailyStartEquity) * 100;
  return !Number.isFinite(lossPct) || lossPct >= maxDailyLossPct;
}
