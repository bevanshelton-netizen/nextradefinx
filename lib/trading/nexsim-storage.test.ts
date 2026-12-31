import test from "node:test";
import assert from "node:assert/strict";
import { createSimAccount, openSimPosition, closeSimPosition } from "./nexsim.ts";
import { parseSimAccount, parseSimBackup } from "./nexsim-storage.ts";

function sample() {
  const account = createSimAccount(100_000);
  openSimPosition(account, {
    side: "LONG",
    instrument: "JSE:TOP40",
    thesis: "Trend continuation after confirmation",
    selfAssessedConfidence: 0.7,
    entry: 100,
    stop: 90,
    target: 120,
    units: 1,
  }, new Date("2026-12-31T10:00:00Z"));
  return account;
}

test("accepts a valid open practice account", () => {
  assert.deepEqual(parseSimAccount(sample()), sample());
});

test("accepts a valid closed journal and preserves its P/L", () => {
  const account = sample();
  closeSimPosition(account, 110, "MANUAL", new Date("2026-12-31T11:00:00Z"));
  const parsed = parseSimAccount(account);
  assert.equal(parsed?.trades.length, 1);
  assert.equal(parsed?.trades[0].pnl, 10);
});

test("rejects malformed account numbers and inconsistent daily P/L", () => {
  const account = sample();
  assert.equal(parseSimAccount({ ...account, equity: Number.NaN }), null);
  assert.equal(parseSimAccount({ ...account, dailyPnl: 1 }), null);
  assert.equal(parseSimAccount({ ...account, peakEquity: 1 }), null);
});

test("rejects impossible positions and invalid timestamps", () => {
  const account = sample();
  assert.equal(parseSimAccount({ ...account, openPosition: { ...account.openPosition!, stop: 101 } }), null);
  assert.equal(parseSimAccount({ ...account, openPosition: { ...account.openPosition!, openedAt: "not-a-date" } }), null);
  assert.equal(parseSimAccount({ ...account, openPosition: { ...account.openPosition!, selfAssessedConfidence: 4 } }), null);
});

test("rejects malformed historical trade records", () => {
  const account = sample();
  closeSimPosition(account, 110, "MANUAL", new Date("2026-12-31T11:00:00Z"));
  const trade = account.trades[0];
  assert.equal(parseSimAccount({ ...account, trades: [{ ...trade, pnl: Infinity }] }), null);
  assert.equal(parseSimAccount({ ...account, trades: [{ ...trade, reason: "UNKNOWN" }] }), null);
  assert.equal(parseSimAccount({ ...account, trades: [{ ...trade, closedAt: "yesterday" }] }), null);
});

test("migrates legacy modelConfidence and missing optional journal fields", () => {
  const account = sample();
  const position = { ...account.openPosition!, selfAssessedConfidence: undefined, modelConfidence: 0.6 };
  const parsed = parseSimAccount({ ...account, openPosition: position });
  assert.equal(parsed?.openPosition?.selfAssessedConfidence, 0.6);

  const closed = sample();
  closeSimPosition(closed, 110, "MANUAL", new Date("2026-12-31T11:00:00Z"));
  const legacyTrade = { ...closed.trades[0] } as Record<string, unknown>;
  delete legacyTrade.instrument;
  delete legacyTrade.thesis;
  delete legacyTrade.selfAssessedConfidence;
  delete legacyTrade.stop;
  delete legacyTrade.target;
  delete legacyTrade.maxAdverseExcursion;
  delete legacyTrade.maxFavourableExcursion;
  delete legacyTrade.drawdownImpactPct;
  const migrated = parseSimAccount({ ...closed, trades: [legacyTrade] });
  assert.equal(migrated?.trades[0].instrument, "UNSPECIFIED");
  assert.equal(migrated?.trades[0].drawdownImpactPct, 0);
});

test("parses a valid practice backup envelope", () => {
  const account = sample();
  const parsed = parseSimBackup({
    schema: "nextradefinx.nexsim/v1",
    version: 1,
    day: "2026-12-31",
    account,
  });
  assert.deepEqual(parsed.account, account);
  assert.equal(parsed.day, "2026-12-31");
});

test("rejects unsupported, malformed and impossible practice backup envelopes", () => {
  const account = sample();
  assert.throws(() => parseSimBackup({ schema: "other", version: 1, day: "2026-12-31", account }), /supported/);
  assert.throws(() => parseSimBackup({ schema: "nextradefinx.nexsim/v1", version: 1, day: "2026-99-99", account }), /invalid practice-day/);
  assert.throws(() => parseSimBackup({ schema: "nextradefinx.nexsim/v1", version: 1, day: "2026-12-31", account: { ...account, equity: -1 } }), /integrity checks/);
});

test("rejects journal P/L that does not match entry, exit, side and units", () => {
  const account = sample();
  closeSimPosition(account, 110, "MANUAL", new Date("2026-12-31T11:00:00Z"));
  assert.equal(parseSimAccount({ ...account, trades: [{ ...account.trades[0], pnl: 999 }] }), null);
});

test("rejects duplicate journal IDs and under-reported current drawdown", () => {
  const account = sample();
  closeSimPosition(account, 90, "STOP", new Date("2026-12-31T11:00:00Z"));
  assert.equal(parseSimAccount({ ...account, trades: [account.trades[0], account.trades[0]] }), null);
  assert.equal(parseSimAccount({ ...account, maxDrawdownPct: 0 }), null);
});
