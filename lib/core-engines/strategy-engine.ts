export type StrategySignal = { instrument: string; direction: "buy" | "sell" | "hold"; fastAverage: number; slowAverage: number; generatedAt: string; explanation: string; execution: "NEVER" };

export function movingAverageResearchSignal(
  instrument: string,
  closes: number[],
  fastPeriod = 10,
  slowPeriod = 30,
): StrategySignal {
  if (!instrument.trim()) throw new Error("Instrument is required.");
  if (!Number.isInteger(fastPeriod) || !Number.isInteger(slowPeriod) || fastPeriod < 2 || slowPeriod <= fastPeriod) {
    throw new Error("Periods must be integers with slowPeriod greater than fastPeriod >= 2.");
  }
  if (closes.length < slowPeriod || closes.some((v) => !Number.isFinite(v) || v <= 0)) {
    throw new Error("Insufficient or invalid close-price history.");
  }
  const average = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  const fastAverage = average(closes.slice(-fastPeriod));
  const slowAverage = average(closes.slice(-slowPeriod));
  const direction = fastAverage > slowAverage ? "buy" : fastAverage < slowAverage ? "sell" : "hold";
  return { instrument, direction, fastAverage, slowAverage, generatedAt: new Date().toISOString(),
    explanation: `Research-only ${fastPeriod}/${slowPeriod} moving-average comparison. Not a recommendation or order.`,
    execution: "NEVER" };
}
