"use client";

import { useState, type ChangeEvent, type FormEvent } from "react";
import { DEFAULT_CONFIG } from "@/lib/trading/nexai-night-trader";
import { validateOutOfSample, type ValidationSuiteResult } from "@/lib/trading/nexai-validation-suite";
import { parseCandleCsv } from "@/lib/trading/csv-candles";

const money = (value: number) => new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(value);
const percent = (value: number) => `${value.toFixed(2)}%`;
const factor = (value: number) => Number.isFinite(value) ? value.toFixed(2) : value > 0 ? "∞" : "0.00";

function Metrics({ title, result }: { title: string; result: ValidationSuiteResult["inSample"] }) {
  const m = result.metrics;
  return (
    <section className="strategyMetricPanel">
      <div className="strategyPanelHead"><small>{title}</small><span>{result.bars.toLocaleString()} BARS</span></div>
      <div className="strategyMetricGrid">
        <article><span>NET P/L</span><strong>{money(m.netPnl)}</strong></article>
        <article><span>RETURN</span><strong>{percent(m.returnPct)}</strong></article>
        <article><span>TRADES</span><strong>{m.trades}</strong></article>
        <article><span>WIN RATE</span><strong>{percent(m.winRatePct)}</strong></article>
        <article><span>PROFIT FACTOR</span><strong>{factor(m.profitFactor)}</strong></article>
        <article><span>EXPECTANCY / TRADE</span><strong>{money(m.expectancyPerTrade)}</strong></article>
        <article><span>MAX DRAWDOWN</span><strong>{percent(m.maxDrawdownPct)}</strong></article>
        <article><span>DAILY KILL SWITCH</span><strong>{m.dailyKillSwitchTriggered ? "TRIGGERED" : "NOT TRIGGERED"}</strong></article>
      </div>
      <p className="strategyEquity">Ending virtual equity: <b>{money(m.endingEquity)}</b></p>
    </section>
  );
}

export default function StrategyValidationPage() {
  const [candles, setCandles] = useState<ReturnType<typeof parseCandleCsv>>([]);
  const [filename, setFilename] = useState("");
  const [symbol, setSymbol] = useState("JSE:TOP40");
  const [fastEma, setFastEma] = useState(String(DEFAULT_CONFIG.fastEma));
  const [slowEma, setSlowEma] = useState(String(DEFAULT_CONFIG.slowEma));
  const [atrPeriod, setAtrPeriod] = useState(String(DEFAULT_CONFIG.atrPeriod));
  const [riskPct, setRiskPct] = useState(String(DEFAULT_CONFIG.riskPerTradePct));
  const [dailyLossPct, setDailyLossPct] = useState(String(DEFAULT_CONFIG.maxDailyLossPct));
  const [stopMultiple, setStopMultiple] = useState(String(DEFAULT_CONFIG.atrStopMultiple));
  const [rewardRisk, setRewardRisk] = useState(String(DEFAULT_CONFIG.rewardRisk));
  const [message, setMessage] = useState("");
  const [result, setResult] = useState<ValidationSuiteResult | null>(null);

  async function loadCsv(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000) {
      setMessage("CSV files are limited to 5 MB.");
      return;
    }
    try {
      const parsed = parseCandleCsv(await file.text());
      setCandles(parsed);
      setFilename(file.name);
      setResult(null);
      setMessage(`Loaded ${parsed.length.toLocaleString()} chronological candles. Review the instrument and strategy settings before running the test.`);
    } catch (error) {
      setCandles([]);
      setFilename("");
      setResult(null);
      setMessage(error instanceof Error ? error.message : "The CSV could not be parsed.");
    }
  }

  function runValidation(event: FormEvent) {
    event.preventDefault();
    try {
      const cleanSymbol = symbol.trim().toUpperCase();
      if (!/^[A-Z0-9._:/-]{1,32}$/.test(cleanSymbol)) throw new Error("Enter a valid instrument symbol.");
      const config = {
        ...DEFAULT_CONFIG,
        fastEma: Number(fastEma),
        slowEma: Number(slowEma),
        atrPeriod: Number(atrPeriod),
        riskPerTradePct: Number(riskPct),
        maxDailyLossPct: Number(dailyLossPct),
        atrStopMultiple: Number(stopMultiple),
        rewardRisk: Number(rewardRisk),
      };
      const checked = validateOutOfSample(candles, cleanSymbol, config, config.startingEquity, 0.7);
      setResult(checked);
      setMessage("Validation complete. The later 30% was kept as the out-of-sample segment.");
    } catch (error) {
      setResult(null);
      setMessage(error instanceof Error ? error.message : "Validation could not be completed.");
    }
  }

  return (
    <main className="strategyLabPage">
      <header className="topbar">
        <a className="brand" href="/"><span className="brandMark">N</span><span><strong>NEXTRADE<span>FINX</span></strong><small>NEXAI RESEARCH LAB</small></span></a>
        <nav><a href="/">Home</a><a href="/markets/live">Markets</a><a href="/dashboard">Practice</a><a href="/academy">Learn</a></nav>
        <span className="mode">RESEARCH ONLY</span>
      </header>

      <section className="strategyLabHero">
        <small>MARKET LAB · HISTORICAL RESEARCH</small>
        <h1>Test the process.<br/><em>Keep the evidence honest.</em></h1>
        <p>Upload your own OHLC candle history and run a chronological 70/30 in-sample and out-of-sample validation of the NexAI EMA/ATR paper strategy. No live prices, broker orders or automated execution are connected.</p>
      </section>

      <section className="strategyUploadPanel">
        <div className="strategyPanelHead"><small>01 · MARKET DATA</small><span>LOCAL FILE PROCESSING</span></div>
        <label className="strategyFileLabel">Choose OHLC CSV
          <input type="file" accept=".csv,text/csv" onChange={loadCsv}/>
        </label>
        <p className="strategyHint">Required columns: time/timestamp, open, high, low, close. Volume is optional. Timestamps must be chronological. Files are limited to 5 MB and are processed in this browser session.</p>
        {filename && <p className="strategyFileName">Loaded: <b>{filename}</b> · {candles.length.toLocaleString()} candles</p>}
      </section>

      <form className="strategyConfigPanel" onSubmit={runValidation}>
        <div className="strategyPanelHead"><small>02 · STRATEGY CONFIGURATION</small><span>RISK CEILINGS ENFORCED</span></div>
        <div className="strategyConfigGrid">
          <label>Instrument symbol<input value={symbol} maxLength={32} onChange={e=>setSymbol(e.target.value)}/></label>
          <label>Fast EMA<input type="number" min="2" step="1" value={fastEma} onChange={e=>setFastEma(e.target.value)}/></label>
          <label>Slow EMA<input type="number" min="3" step="1" value={slowEma} onChange={e=>setSlowEma(e.target.value)}/></label>
          <label>ATR period<input type="number" min="2" step="1" value={atrPeriod} onChange={e=>setAtrPeriod(e.target.value)}/></label>
          <label>Risk per trade (%)<input type="number" min="0.01" max="0.25" step="0.01" value={riskPct} onChange={e=>setRiskPct(e.target.value)}/></label>
          <label>Daily loss ceiling (%)<input type="number" min="0.1" max="2" step="0.1" value={dailyLossPct} onChange={e=>setDailyLossPct(e.target.value)}/></label>
          <label>ATR stop multiple<input type="number" min="0.1" step="0.1" value={stopMultiple} onChange={e=>setStopMultiple(e.target.value)}/></label>
          <label>Reward / risk<input type="number" min="0.1" step="0.1" value={rewardRisk} onChange={e=>setRewardRisk(e.target.value)}/></label>
        </div>
        <div className="strategyRunRow">
          <p>Virtual starting equity: <b>R100,000</b> · Maximum risk: 0.25% per trade · Daily loss limit: 2%</p>
          <button className="goldBtn" type="submit" disabled={candles.length < 100}>Run 70/30 validation</button>
        </div>
      </form>

      {message && <p className="strategyStatus" role="status">{message}</p>}
      {result && <>
        <section className="strategyResultsHead"><small>03 · VALIDATION RESULTS</small><h2>{result.inSample.symbol} · Chronological holdout</h2><p>{result.inSample.bars.toLocaleString()} candles total · {result.splitIndex.toLocaleString()} in-sample · {(result.outOfSample.bars).toLocaleString()} out-of-sample</p></section>
        <div className="strategyResultsGrid">
          <Metrics title="IN-SAMPLE · FIRST 70%" result={result.inSample}/>
          <Metrics title="OUT-OF-SAMPLE · FINAL 30%" result={result.outOfSample}/>
        </div>
        <section className="strategyTradeLog">
          <div className="strategyPanelHead"><small>OUT-OF-SAMPLE · TRADE AUDIT</small><span>{result.outOfSample.trades.length.toLocaleString()} TRADES · LATEST 100 SHOWN</span></div>
          {result.outOfSample.trades.length === 0 ? <p className="strategyHint">No positions were opened in the out-of-sample period. This is a valid test result, not a reason to loosen risk settings automatically.</p> : (
            <div className="strategyTableScroll">
              <table>
                <thead><tr><th>Opened</th><th>Closed</th><th>Side</th><th>Entry</th><th>Exit</th><th>Units</th><th>P/L</th><th>Reason</th></tr></thead>
                <tbody>{result.outOfSample.trades.slice(-100).reverse().map((trade,index)=><tr key={`${trade.openedAt}-${index}`}>
                  <td>{new Date(trade.openedAt).toLocaleString()}</td>
                  <td>{new Date(trade.closedAt).toLocaleString()}</td>
                  <td>{trade.side}</td><td>{trade.entry.toFixed(5)}</td><td>{trade.exit.toFixed(5)}</td>
                  <td>{trade.units.toFixed(4)}</td><td>{money(trade.pnl)}</td><td>{trade.reason}</td>
                </tr>)}</tbody>
              </table>
            </div>
          )}
        </section>
        <section className="strategyWarnings">
          <b>Read the result carefully</b>
          <ul>{result.warnings.map(warning=><li key={warning}>{warning}</li>)}</ul>
          <p>The test uses OHLC candles and assumes the stop is hit first when a candle touches both stop and target. It does not model fees, spread, slippage, funding, liquidity, market impact or corporate actions. The holdout is a research sample, not proof of a durable edge or a forecast.</p>
        </section>
      </>}
      <footer className="dashFooter"><a href="/">← Back to NexTradeFinX</a><span>Research only · No broker connectivity · Live execution disabled.</span></footer>
    </main>
  );
}
