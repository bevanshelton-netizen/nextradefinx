import type { SimAccount, SimPosition, SimTrade, SimSide } from "./nexsim";

const sides = new Set<SimSide>(["LONG", "SHORT"]);
const reasons = new Set<SimTrade["reason"]>(["TARGET", "STOP", "MANUAL"]);
const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const positive = (value: unknown): value is number => finite(value) && value > 0;
const validDate = (value: unknown): value is string => typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

function confidence(value: unknown): value is number | null {
  return value === null || (finite(value) && value >= 0 && value <= 1);
}

function normalizedConfidence(value: unknown, legacy: unknown): number | null {
  const selected = value ?? legacy ?? null;
  return confidence(selected) ? selected : Number.NaN;
}

function normalizePosition(value: unknown): SimPosition | null | undefined {
  if (value === null) return null;
  if (!record(value)) return undefined;
  const candidate = value;
  const normalized: Record<string, unknown> = {
    ...candidate,
    instrument: typeof candidate.instrument === "string" ? candidate.instrument : "UNSPECIFIED",
    thesis: typeof candidate.thesis === "string" ? candidate.thesis : "",
    selfAssessedConfidence: normalizedConfidence(candidate.selfAssessedConfidence, candidate.modelConfidence),
  };
  if (
    typeof normalized.id !== "string" || !normalized.id ||
    !sides.has(normalized.side as SimSide) ||
    typeof normalized.instrument !== "string" || !/^[A-Z0-9._:/-]{1,32}$/.test(normalized.instrument) ||
    typeof normalized.thesis !== "string" || normalized.thesis.length > 500 ||
    !confidence(normalized.selfAssessedConfidence) ||
    !positive(normalized.entry) || !positive(normalized.stop) || !positive(normalized.target) ||
    !positive(normalized.units) || !validDate(normalized.openedAt)
  ) return undefined;
  const entry = normalized.entry as number;
  const stop = normalized.stop as number;
  const target = normalized.target as number;
  if (normalized.side === "LONG" && !(stop < entry && target > entry)) return undefined;
  if (normalized.side === "SHORT" && !(target < entry && stop > entry)) return undefined;
  return normalized as unknown as SimPosition;
}

function normalizeTrade(value: unknown): SimTrade | undefined {
  if (!record(value)) return undefined;
  const candidate = value;
  const normalized: Record<string, unknown> = {
    ...candidate,
    instrument: typeof candidate.instrument === "string" ? candidate.instrument : "UNSPECIFIED",
    thesis: typeof candidate.thesis === "string" ? candidate.thesis : "",
    selfAssessedConfidence: normalizedConfidence(candidate.selfAssessedConfidence, candidate.modelConfidence),
    stop: typeof candidate.stop === "number" ? candidate.stop : null,
    target: typeof candidate.target === "number" ? candidate.target : null,
    maxAdverseExcursion: typeof candidate.maxAdverseExcursion === "number" ? candidate.maxAdverseExcursion : null,
    maxFavourableExcursion: typeof candidate.maxFavourableExcursion === "number" ? candidate.maxFavourableExcursion : null,
    drawdownImpactPct: typeof candidate.drawdownImpactPct === "number" ? candidate.drawdownImpactPct : 0,
  };
  if (
    typeof normalized.id !== "string" || !normalized.id ||
    !sides.has(normalized.side as SimSide) ||
    typeof normalized.instrument !== "string" || !/^[A-Z0-9._:/-]{1,32}$/.test(normalized.instrument) ||
    typeof normalized.thesis !== "string" || normalized.thesis.length > 500 ||
    !confidence(normalized.selfAssessedConfidence) ||
    !positive(normalized.entry) || !positive(normalized.exit) ||
    !positive(normalized.units) || !finite(normalized.pnl) ||
    (normalized.stop !== null && !positive(normalized.stop)) ||
    (normalized.target !== null && !positive(normalized.target)) ||
    (normalized.maxAdverseExcursion !== null && !finite(normalized.maxAdverseExcursion)) ||
    (normalized.maxFavourableExcursion !== null && !finite(normalized.maxFavourableExcursion)) ||
    !finite(normalized.drawdownImpactPct) || normalized.drawdownImpactPct < 0 ||
    !reasons.has(normalized.reason as SimTrade["reason"]) ||
    !validDate(normalized.openedAt) || !validDate(normalized.closedAt)
  ) return undefined;

  const side = normalized.side as SimSide;
  const entry = normalized.entry as number;
  const exit = normalized.exit as number;
  const units = normalized.units as number;
  const pnl = normalized.pnl as number;
  const stop = normalized.stop as number | null;
  const target = normalized.target as number | null;
  const expectedPnl = (exit - entry) * units * (side === "LONG" ? 1 : -1);
  if (!Number.isFinite(expectedPnl) || Math.abs(expectedPnl - pnl) > 0.000001) return undefined;
  if (side === "LONG" && ((stop !== null && stop >= entry) || (target !== null && target <= entry))) return undefined;
  if (side === "SHORT" && ((target !== null && target >= entry) || (stop !== null && stop <= entry))) return undefined;
  return normalized as unknown as SimTrade;
}

/**
 * Validate and normalize an untrusted browser-local NexSim snapshot.
 * Legacy modelConfidence and omitted journal metadata are migrated safely;
 * malformed numeric state, invalid dates and impossible positions are rejected.
 */
export function parseSimAccount(value: unknown): SimAccount | null {
  if (!record(value)) return null;
  const candidate = value;
  const numericFields = [
    candidate.startingEquity, candidate.equity, candidate.peakEquity,
    candidate.maxDrawdownPct, candidate.dailyStartEquity, candidate.dailyPnl,
  ];
  if (!numericFields.every(finite)) return null;
  const startingEquity = candidate.startingEquity as number;
  const equity = candidate.equity as number;
  const peakEquity = candidate.peakEquity as number;
  const maxDrawdownPct = candidate.maxDrawdownPct as number;
  const dailyStartEquity = candidate.dailyStartEquity as number;
  const dailyPnl = candidate.dailyPnl as number;
  if (
    !positive(startingEquity) || equity < 0 ||
    peakEquity < startingEquity || peakEquity < equity ||
    maxDrawdownPct < 0 || maxDrawdownPct > 100 ||
    !positive(dailyStartEquity) ||
    Math.abs(dailyPnl - (equity - dailyStartEquity)) > 0.000001 ||
    !Array.isArray(candidate.trades)
  ) return null;

  if (candidate.trades.length > 10_000) return null;
  const openPosition = normalizePosition(candidate.openPosition);
  if (openPosition === undefined) return null;
  const trades = candidate.trades.map(normalizeTrade);
  if (trades.some(trade => trade === undefined)) return null;
  const validTrades = trades as SimTrade[];
  const tradeIds = validTrades.map(trade => trade.id);
  if (new Set(tradeIds).size !== tradeIds.length) return null;
  if (openPosition && tradeIds.includes(openPosition.id)) return null;
  const currentDrawdown = peakEquity === 0 ? 0 : ((peakEquity - equity) / peakEquity) * 100;
  if (maxDrawdownPct + 0.000001 < currentDrawdown) return null;

  return {
    startingEquity,
    equity,
    peakEquity,
    maxDrawdownPct,
    dailyStartEquity,
    dailyPnl,
    openPosition,
    trades: validTrades,
  };
}

export function parseSimBackup(value: unknown): { account: SimAccount; day: string } {
  if (!record(value)) throw new Error("The file is not a valid NexTradeFinX practice backup.");
  if (value.schema !== "nextradefinx.nexsim/v1" || value.version !== 1) {
    throw new Error("The file is not a supported NexTradeFinX practice backup.");
  }
  const day = value.day;
  if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
      !Number.isFinite(Date.parse(day)) || new Date(day).toISOString().slice(0, 10) !== day) {
    throw new Error("The backup contains an invalid practice-day marker.");
  }
  const account = parseSimAccount(value.account);
  if (!account) throw new Error("The backup failed NexSim integrity checks and was not imported.");
  return { account, day };
}
