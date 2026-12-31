import type { Candle } from "./nexai-night-trader";

const MAX_BYTES = 5_000_000;
const MAX_ROWS = 100_000;

function cells(line: string): string[] {
  return line.split(",").map(value => value.trim().replace(/^"|"$/g, ""));
}

function parseTimestamp(value: string): number {
  const numeric = Number(value);
  if (value !== "" && Number.isFinite(numeric)) {
    return numeric > 1_000_000_000_000 ? numeric / 1000 : numeric;
  }
  const parsed = Date.parse(value);
  return Number.isFinite(parsed) ? parsed / 1000 : Number.NaN;
}

/** Parse a plain OHLC CSV without executing or importing any active strategy. */
export function parseCandleCsv(source: string): Candle[] {
  if (typeof source !== "string" || !source.trim()) throw new Error("The CSV file is empty.");
  if (new TextEncoder().encode(source).byteLength > MAX_BYTES) throw new Error("CSV files are limited to 5 MB.");
  const lines = source.replace(/^\uFEFF/, "").split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  if (lines.length < 2) throw new Error("The CSV must contain a header and at least one data row.");
  if (lines.length - 1 > MAX_ROWS) throw new Error("CSV files may contain no more than 100,000 candles.");

  const headers = cells(lines[0]).map(value => value.toLowerCase());
  const index = (names: string[]) => headers.findIndex(header => names.includes(header));
  const timeIndex = index(["time", "timestamp", "date", "datetime"]);
  const openIndex = index(["open", "o"]);
  const highIndex = index(["high", "h"]);
  const lowIndex = index(["low", "l"]);
  const closeIndex = index(["close", "c"]);
  const volumeIndex = index(["volume", "vol", "v"]);
  if ([timeIndex, openIndex, highIndex, lowIndex, closeIndex].some(value => value < 0)) {
    throw new Error("CSV headers must include time/timestamp, open, high, low and close columns.");
  }

  const candles: Candle[] = [];
  for (let row = 1; row < lines.length; row += 1) {
    const values = cells(lines[row]);
    const numberAt = (column: number) => Number(values[column]);
    const time = parseTimestamp(values[timeIndex] ?? "");
    const candle: Candle = {
      time,
      open: numberAt(openIndex),
      high: numberAt(highIndex),
      low: numberAt(lowIndex),
      close: numberAt(closeIndex),
    };
    if (volumeIndex >= 0 && values[volumeIndex] !== undefined && values[volumeIndex] !== "") {
      candle.volume = numberAt(volumeIndex);
    }
    if (volumeIndex >= 0 && values[volumeIndex] !== undefined && values[volumeIndex] !== "" &&
        (!Number.isFinite(candle.volume) || (candle.volume ?? -1) < 0)) {
      throw new Error(`CSV row ${row + 1} contains invalid volume.`);
    }
    candles.push(candle);
  }

  let previous = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < candles.length; i += 1) {
    const candle = candles[i];
    if (![candle.time, candle.open, candle.high, candle.low, candle.close].every(Number.isFinite) ||
        candle.time <= previous || candle.open <= 0 || candle.high <= 0 || candle.low <= 0 || candle.close <= 0 ||
        candle.high < Math.max(candle.open, candle.close, candle.low) ||
        candle.low > Math.min(candle.open, candle.close, candle.high)) {
      throw new Error(`CSV row ${i + 2} contains invalid OHLC values or is not chronological.`);
    }
    previous = candle.time;
  }
  return candles;
}
