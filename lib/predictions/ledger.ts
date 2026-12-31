export type PredictionSide = "BULLISH" | "BEARISH" | "NEUTRAL";
export type PredictionStatus = "OPEN" | "TARGET_REACHED" | "INVALIDATED" | "EXPIRED";

export type Prediction = {
  id: string;
  instrument: string;
  side: PredictionSide;
  thesis: string;
  referencePrice: number;
  targetPrice: number | null;
  invalidationPrice: number | null;
  confidence: number | null;
  horizon: string;
  createdAt: string;
  status: PredictionStatus;
  resolvedAt: string | null;
  resolutionPrice: number | null;
  resolutionNotes: string;
};

const sides = new Set<PredictionSide>(["BULLISH", "BEARISH", "NEUTRAL"]);
const statuses = new Set<PredictionStatus>(["OPEN", "TARGET_REACHED", "INVALIDATED", "EXPIRED"]);
const horizons = new Set(["Intraday", "1–5 trading days", "1–4 weeks", "1–6 months", "Long-term"]);
const validDate = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && Number.isFinite(Date.parse(value));
const positiveOrNull = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value) && value > 0);

export function isPrediction(value: unknown): value is Prediction {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const p = value as Record<string, unknown>;
  if (typeof p.id !== "string" || !/^prediction-[a-z0-9-]{1,80}$/i.test(p.id)) return false;
  if (typeof p.instrument !== "string" || !/^[A-Z0-9._:/-]{1,32}$/.test(p.instrument)) return false;
  if (!sides.has(p.side as PredictionSide) || !statuses.has(p.status as PredictionStatus)) return false;
  if (typeof p.thesis !== "string" || p.thesis.trim().length < 8 || p.thesis.length > 500) return false;
  if (typeof p.referencePrice !== "number" || !Number.isFinite(p.referencePrice) || p.referencePrice <= 0) return false;
  if (!positiveOrNull(p.targetPrice) || !positiveOrNull(p.invalidationPrice)) return false;
  if (p.confidence !== null && (typeof p.confidence !== "number" || !Number.isFinite(p.confidence) || p.confidence < 0 || p.confidence > 1)) return false;
  if (typeof p.horizon !== "string" || !horizons.has(p.horizon) || !validDate(p.createdAt)) return false;
  if (!validDate(p.resolvedAt) && p.resolvedAt !== null) return false;
  if (!positiveOrNull(p.resolutionPrice)) return false;
  if (typeof p.resolutionNotes !== "string" || p.resolutionNotes.length > 500) return false;

  const side = p.side as PredictionSide;
  const reference = p.referencePrice as number;
  const target = p.targetPrice as number | null;
  const invalidation = p.invalidationPrice as number | null;
  const status = p.status as PredictionStatus;
  const price = p.resolutionPrice as number | null;

  if (side === "BULLISH" && ((target !== null && target <= reference) || (invalidation !== null && invalidation >= reference))) return false;
  if (side === "BEARISH" && ((target !== null && target >= reference) || (invalidation !== null && invalidation <= reference))) return false;

  if (status === "OPEN") return p.resolvedAt === null && price === null && p.resolutionNotes === "";
  if (!validDate(p.resolvedAt)) return false;
  if (status === "EXPIRED") return true;
  if (side === "NEUTRAL" || price === null) return false;
  if (status === "TARGET_REACHED") {
    if (target === null) return false;
    return side === "BULLISH" ? price >= target : price <= target;
  }
  if (invalidation === null) return false;
  return side === "BULLISH" ? price <= invalidation : price >= invalidation;
}

export function parsePredictionBackup(value: unknown): Prediction[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("Invalid backup format.");
  }
  const backup = value as Record<string, unknown>;
  if (backup.schema !== "nextradefinx.prediction-ledger/v1" || !Array.isArray(backup.records)) {
    throw new Error("The file is not a NexTradeFinX prediction backup.");
  }
  if (backup.records.length > 5_000) {
    throw new Error("A prediction backup may contain no more than 5,000 records.");
  }
  if (!backup.records.every(isPrediction)) {
    throw new Error("The backup contains invalid or unsupported prediction records.");
  }
  const ids = backup.records.map(record => record.id);
  if (new Set(ids).size !== ids.length) {
    throw new Error("The backup contains duplicate record identifiers.");
  }
  return backup.records;
}
