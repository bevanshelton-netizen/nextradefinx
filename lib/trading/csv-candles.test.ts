import test from "node:test";
import assert from "node:assert/strict";
import { parseCandleCsv } from "./csv-candles.ts";

test("parses ISO timestamps and OHLCV candles", () => {
  const parsed = parseCandleCsv("timestamp,open,high,low,close,volume\n2026-01-01,10,12,9,11,100\n2026-01-02,11,13,10,12,150");
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].time, Date.parse("2026-01-01") / 1000);
  assert.equal(parsed[1].volume, 150);
});

test("parses Unix millisecond timestamps and common short headers", () => {
  const parsed = parseCandleCsv("time,o,h,l,c\n1767225600000,10,12,9,11");
  assert.equal(parsed[0].time, 1767225600);
});

test("rejects missing headers, malformed prices and unordered candles", () => {
  assert.throws(() => parseCandleCsv("date,close\n2026-01-01,10"), /headers must include/);
  assert.throws(() => parseCandleCsv("time,open,high,low,close\n2026-01-01,10,9,9,10"), /invalid OHLC/);
  assert.throws(() => parseCandleCsv("time,open,high,low,close\n2026-01-02,10,12,9,11\n2026-01-01,11,13,10,12"), /not chronological/);
});

test("rejects empty files and invalid volume", () => {
  assert.throws(() => parseCandleCsv(" "), /empty/);
  assert.throws(() => parseCandleCsv("time,open,high,low,close,volume\n2026-01-01,10,12,9,11,-1"), /invalid volume/);
});
