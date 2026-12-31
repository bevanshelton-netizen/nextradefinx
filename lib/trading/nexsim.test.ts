import test from "node:test";
import assert from "node:assert/strict";
import {
  closeSimPosition,
  createSimAccount,
  isDailyKillSwitchTriggered,
  openSimPosition,
  resetSimDay,
} from "./nexsim.ts";

const longPosition = {
  side: "LONG" as const,
  instrument: "JSE:TOP40",
  thesis: "Trend continuation after confirmation",
  selfAssessedConfidence: 0.75,
  entry: 100,
  stop: 90,
  target: 120,
  units: 1,
};

test("creates a finite paper account", () => {
  const account = createSimAccount(100_000);
  assert.equal(account.equity, 100_000);
  assert.equal(account.openPosition, null);
  assert.deepEqual(account.trades, []);
  assert.throws(() => createSimAccount(Number.NaN), /positive finite/);
});

test("opens a valid long position and records its thesis", () => {
  const account = createSimAccount();
  openSimPosition(account, longPosition);
  assert.equal(account.openPosition?.instrument, "JSE:TOP40");
  assert.equal(account.openPosition?.thesis, longPosition.thesis);
  assert.equal(account.openPosition?.selfAssessedConfidence, 0.75);
});

test("enforces the per-trade risk budget in the engine", () => {
  const account = createSimAccount();
  assert.throws(
    () => openSimPosition(account, { ...longPosition, units: 30 }),
    /0.25% per-trade/,
  );
});

test("rejects invalid directional stop and target geometry", () => {
  const account = createSimAccount();
  assert.throws(
    () => openSimPosition(account, { ...longPosition, stop: 105 }),
    /long position requires/,
  );
});

test("blocks new positions after the 2 percent daily loss limit", () => {
  const account = createSimAccount();
  account.equity = 98_000;
  account.dailyPnl = -2_000;
  assert.equal(isDailyKillSwitchTriggered(account, 2), true);
  assert.throws(
    () => openSimPosition(account, longPosition),
    /Daily loss limit/,
  );
});

test("closes a position and records auditable trade evidence", () => {
  const account = createSimAccount();
  openSimPosition(account, longPosition);
  closeSimPosition(account, 120, "TARGET");
  assert.equal(account.equity, 100_020);
  assert.equal(account.trades.length, 1);
  assert.equal(account.trades[0].instrument, "JSE:TOP40");
  assert.equal(account.trades[0].reason, "TARGET");
  assert.equal(account.trades[0].pnl, 20);
  assert.equal(account.trades[0].maxAdverseExcursion, null);
  assert.equal(account.trades[0].maxFavourableExcursion, null);
  assert.equal(account.openPosition, null);
});

test("resets the daily loss baseline without deleting trade history", () => {
  const account = createSimAccount();
  account.equity = 99_900;
  account.dailyPnl = -100;
  account.trades.push({
    id: "existing",
    side: "LONG",
    instrument: "JSE:TOP40",
    thesis: "Historical practice record",
    selfAssessedConfidence: null,
    entry: 100,
    exit: 99,
    stop: 90,
    target: 120,
    units: 1,
    pnl: -1,
    maxAdverseExcursion: null,
    maxFavourableExcursion: null,
    drawdownImpactPct: 0,
    reason: "MANUAL",
    openedAt: new Date(0).toISOString(),
    closedAt: new Date(1).toISOString(),
  });
  resetSimDay(account);
  assert.equal(account.dailyStartEquity, 99_900);
  assert.equal(account.dailyPnl, 0);
  assert.equal(account.trades.length, 1);
});

test("requires exit-price evidence before labeling a target or stop outcome", () => {
  const account = createSimAccount();
  openSimPosition(account, longPosition);
  assert.throws(() => closeSimPosition(account, 115, "TARGET"), /at or beyond the target/);
  assert.throws(() => closeSimPosition(account, 95, "STOP"), /at or beyond the stop/);
  closeSimPosition(account, 120, "TARGET");
  assert.equal(account.trades[0].reason, "TARGET");
});

test("validates short target and stop outcome direction", () => {
  const account = createSimAccount();
  openSimPosition(account, {
    ...longPosition,
    side: "SHORT",
    entry: 100,
    target: 80,
    stop: 110,
  });
  assert.throws(() => closeSimPosition(account, 85, "TARGET"), /at or beyond the target/);
  assert.throws(() => closeSimPosition(account, 105, "STOP"), /at or beyond the stop/);
  closeSimPosition(account, 80, "TARGET");
  assert.equal(account.trades[0].reason, "TARGET");
});
