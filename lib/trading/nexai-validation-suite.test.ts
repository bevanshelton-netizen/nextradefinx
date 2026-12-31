import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_CONFIG, type Candle } from "./nexai-night-trader.ts";
import { validateOutOfSample } from "./nexai-validation-suite.ts";

function candles(count = 240): Candle[] {
  return Array.from({ length: count }, (_, index) => {
    const close = 100 + Math.sin(index / 5) * 3 + index * 0.03;
    return {
      time: 1767225600 + index * 86400,
      open: close - 0.2,
      high: close + 1,
      low: close - 1,
      close,
      volume: 1000 + index,
    };
  });
}

test("splits chronological candles into a 70/30 holdout without shuffling", () => {
  const data = candles();
  const result = validateOutOfSample(data, "JSE:TOP40", DEFAULT_CONFIG);
  assert.equal(result.splitIndex, 168);
  assert.equal(result.inSample.bars, 168);
  assert.equal(result.outOfSample.bars, 72);
  assert.equal(result.inSample.symbol, "JSE:TOP40");
  assert.equal(result.outOfSample.symbol, "JSE:TOP40");
  assert.equal(result.inSample.metrics.startingEquity, 100000);
  assert.equal(result.outOfSample.metrics.startingEquity, 100000);
  assert.equal(result.warnings.length, 4);
});

test("rejects small data sets and invalid split fractions", () => {
  assert.throws(() => validateOutOfSample(candles(99), "JSE", DEFAULT_CONFIG), /At least 100 candles/);
  assert.throws(() => validateOutOfSample(candles(), "JSE", DEFAULT_CONFIG, 100000, 0.5), /inSampleFraction/);
});

test("rejects risk settings beyond the NexAI paper limits", () => {
  assert.throws(() => validateOutOfSample(candles(), "JSE", { ...DEFAULT_CONFIG, riskPerTradePct: 0.3 }), /risk settings exceed/);
  assert.throws(() => validateOutOfSample(candles(), "JSE", { ...DEFAULT_CONFIG, maxDailyLossPct: 2.1 }), /risk settings exceed/);
});

test("does not accept unordered or malformed OHLC candles", () => {
  const data = candles();
  data[150] = { ...data[150], time: data[149].time };
  assert.throws(() => validateOutOfSample(data, "JSE", DEFAULT_CONFIG), /chronological/);
  const malformed = candles();
  malformed[120] = { ...malformed[120], high: malformed[120].low - 1 };
  assert.throws(() => validateOutOfSample(malformed, "JSE", DEFAULT_CONFIG), /chronological/);
});
