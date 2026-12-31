import test from "node:test";
import assert from "node:assert/strict";
import { isPrediction, parsePredictionBackup, type Prediction } from "./ledger.ts";

const base: Prediction = {
  id: "prediction-123-0",
  instrument: "JSE:TOP40",
  side: "BULLISH",
  thesis: "Higher highs with improving breadth",
  referencePrice: 80000,
  targetPrice: 82000,
  invalidationPrice: 79000,
  confidence: 0.65,
  horizon: "1–5 trading days",
  createdAt: "2026-12-31T10:00:00.000Z",
  status: "OPEN",
  resolvedAt: null,
  resolutionPrice: null,
  resolutionNotes: "",
};

test("accepts a well-formed open directional prediction", () => {
  assert.equal(isPrediction(base), true);
});

test("rejects malformed or non-positive prices", () => {
  assert.equal(isPrediction({ ...base, referencePrice: Number.NaN }), false);
  assert.equal(isPrediction({ ...base, targetPrice: 0 }), false);
  assert.equal(isPrediction({ ...base, instrument: "JSE TOP40" }), false);
});

test("rejects directional levels on the wrong side of the reference", () => {
  assert.equal(isPrediction({ ...base, targetPrice: 79000 }), false);
  assert.equal(isPrediction({ ...base, invalidationPrice: 81000 }), false);
});

test("accepts a target outcome only when its observed price reaches the target", () => {
  assert.equal(isPrediction({ ...base, status: "TARGET_REACHED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 82000, resolutionNotes: "Observed manually" }), true);
  assert.equal(isPrediction({ ...base, status: "TARGET_REACHED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 81500, resolutionNotes: "" }), false);
});

test("accepts invalidation only when the observed price crosses the invalidation level", () => {
  assert.equal(isPrediction({ ...base, status: "INVALIDATED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 78900 }), true);
  assert.equal(isPrediction({ ...base, status: "INVALIDATED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 79500 }), false);
});

test("rejects neutral target and invalidation outcomes", () => {
  const neutral = { ...base, side: "NEUTRAL" as const, targetPrice: null, invalidationPrice: null };
  assert.equal(isPrediction({ ...neutral, status: "TARGET_REACHED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 80000 }), false);
  assert.equal(isPrediction({ ...neutral, status: "INVALIDATED", resolvedAt: "2026-12-31T12:00:00Z", resolutionPrice: 80000 }), false);
});

test("accepts expired records without an observed price", () => {
  assert.equal(isPrediction({ ...base, status: "EXPIRED", resolvedAt: "2026-12-31T12:00:00Z" }), true);
});

test("rejects unresolved records with resolution metadata", () => {
  assert.equal(isPrediction({ ...base, resolutionNotes: "stale" }), false);
  assert.equal(isPrediction({ ...base, resolvedAt: "2026-12-31T12:00:00Z" }), false);
});

test("parses a valid portable prediction backup", () => {
  const records = parsePredictionBackup({ schema: "nextradefinx.prediction-ledger/v1", records: [base] });
  assert.deepEqual(records, [base]);
});

test("rejects malformed, duplicate and oversized prediction backups", () => {
  assert.throws(() => parsePredictionBackup({ schema: "other/v1", records: [base] }), /not a NexTradeFinX/);
  assert.throws(() => parsePredictionBackup({ schema: "nextradefinx.prediction-ledger/v1", records: [{ ...base, referencePrice: 0 }] }), /invalid or unsupported/);
  assert.throws(() => parsePredictionBackup({ schema: "nextradefinx.prediction-ledger/v1", records: [base, base] }), /duplicate/);
  assert.throws(() => parsePredictionBackup({ schema: "nextradefinx.prediction-ledger/v1", records: Array(5001).fill(base) }), /5,000/);
});
