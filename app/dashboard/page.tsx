"use client";

import { useEffect, useMemo, useState } from "react";
import {
  closeSimPosition,
  createSimAccount,
  isDailyKillSwitchTriggered,
  openSimPosition,
  type SimAccount,
  type SimSide,
} from "@/lib/trading/nexsim";

const lessons = [
  ["01", "Market Foundations", "Understand instruments, exchanges and orders", "COMPLETE"],
  ["02", "Reading the Market", "Trend, structure, support and resistance", "IN PROGRESS"],
  ["03", "Risk Management", "Position sizing, stops and drawdown", "LOCKED"],
  ["04", "Trading Psychology", "Discipline, patience and process", "LOCKED"],
];

const money = (value: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(value);

export default function Dashboard() {
  const [tab, setTab] = useState("Overview");
  const [account, setAccount] = useState<SimAccount>(() => {
    if (typeof window === "undefined") return createSimAccount(100000);
    try {
      const saved = window.localStorage.getItem("nextradefinx:nexsim:v1");
      if (!saved) return createSimAccount(100000);
      const parsed = JSON.parse(saved) as SimAccount;
      const valid = parsed && Number.isFinite(parsed.startingEquity) &&
        Number.isFinite(parsed.equity) && Number.isFinite(parsed.peakEquity) &&
        Number.isFinite(parsed.maxDrawdownPct) && Number.isFinite(parsed.dailyStartEquity) &&
        Number.isFinite(parsed.dailyPnl) && Array.isArray(parsed.trades) &&
        (parsed.openPosition === null || (
          parsed.openPosition && ["LONG", "SHORT"].includes(parsed.openPosition.side) &&
          [parsed.openPosition.entry, parsed.openPosition.stop, parsed.openPosition.target, parsed.openPosition.units].every(Number.isFinite)
        ));
      return valid ? parsed : createSimAccount(100000);
    } catch {
      return createSimAccount(100000);
    }
  });
  const [coachOpen, setCoachOpen] = useState(false);
  const [side, setSide] = useState<SimSide>("LONG");
  const [entry, setEntry] = useState("1800");
  const [stop, setStop] = useState("1785");
  const [target, setTarget] = useState("1830");
  const [units, setUnits] = useState("1");
  const [exitPrice, setExitPrice] = useState("1800");
  const [tradeMessage, setTradeMessage] = useState("");

  useEffect(() => {
    try {
      window.localStorage.setItem("nextradefinx:nexsim:v1", JSON.stringify(account));
    } catch {
      setTradeMessage("This browser could not save the simulation locally. Your current session remains available until it is closed.");
    }
  }, [account]);

  const score = 78;
  const progress = 62;
  const drawdown = account.maxDrawdownPct;
  const trades = account.trades.length;
  const killSwitch = isDailyKillSwitchTriggered(account, 2);
  const nextGate = useMemo(
    () => score >= 85 && trades >= 50 && drawdown <= 10 ? "FUNDING REVIEW" : "BUILD MORE EVIDENCE",
    [score, trades, drawdown],
  );

  function startPaperTrade() {
    const e = Number(entry);
    const s = Number(stop);
    const t = Number(target);
    const quantity = Number(units);
    if (![e, s, t, quantity].every(Number.isFinite) || e <= 0 || s <= 0 || t <= 0 || quantity <= 0) {
      setTradeMessage("Enter positive, valid prices and a positive unit size.");
      return;
    }
    if (side === "LONG" && !(s < e && t > e)) {
      setTradeMessage("For a long position, the stop must be below entry and the target above entry.");
      return;
    }
    if (side === "SHORT" && !(t < e && s > e)) {
      setTradeMessage("For a short position, the target must be below entry and the stop above entry.");
      return;
    }
    const plannedRisk = Math.abs(e - s) * quantity;
    const maxTradeRisk = account.equity * 0.0025;
    const remainingDailyLossBudget = Math.max(0, account.dailyStartEquity * 0.02 + account.dailyPnl);
    if (plannedRisk > maxTradeRisk) {
      setTradeMessage(`Planned loss at the stop is ${money(plannedRisk)}. Reduce units to keep simulated trade risk at or below 0.25% of equity (${money(maxTradeRisk)}).`);
      return;
    }
    if (plannedRisk > remainingDailyLossBudget) {
      setTradeMessage("Planned stop risk exceeds the remaining 2% daily loss budget.");
      return;
    }
    if (killSwitch) {
      setTradeMessage("Daily loss limit reached. New simulation positions are blocked until the simulation day is reset.");
      return;
    }
    try {
      setAccount(previous => openSimPosition({ ...previous, trades: [...previous.trades] }, {
        side, entry: e, stop: s, target: t, units: quantity,
      }));
      setExitPrice(String(e));
      setTradeMessage("Virtual position opened. No broker order was sent.");
    } catch (error) {
      setTradeMessage(error instanceof Error ? error.message : "Unable to open virtual position.");
    }
  }

  function closePaperTrade() {
    const price = Number(exitPrice);
    if (!Number.isFinite(price) || price <= 0) {
      setTradeMessage("Enter a valid positive exit price.");
      return;
    }
    try {
      setAccount(previous => closeSimPosition({ ...previous, trades: [...previous.trades] }, price, "MANUAL"));
      setTradeMessage("Virtual position closed and recorded in this session.");
    } catch (error) {
      setTradeMessage(error instanceof Error ? error.message : "Unable to close virtual position.");
    }
  }

  return (
    <main className="traderDash">
      <header className="dashTop">
        <a href="/" className="dashBrand"><span>N</span><div><strong>NEXTRADE<span>FINX</span></strong><small>TRADER WORKSPACE</small></div></a>
        <nav>{["Overview", "Learn", "Simulate", "Coach", "Score"].map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => setTab(item)}>{item}</button>)}</nav>
        <div className="status"><i/> SIMULATION ONLY</div>
      </header>

      <section className="dashHero">
        <div>
          <small>TRADER DEVELOPMENT · {tab.toUpperCase()}</small>
          <h1>Build skill.<br/><em>Prove discipline.</em></h1>
          <p>Your trading journey is measured by decisions, risk control and consistency — not one lucky trade.</p>
        </div>
        <div className="stageCard"><span>CURRENT STAGE</span><strong>PROVE</strong><b>{nextGate}</b><div className="stageLine"><i style={{width: `${progress}%`}}/></div><small>{progress}% journey progress</small></div>
      </section>

      <section className="dashStats">
        <article><span>VIRTUAL EQUITY</span><strong>{money(account.equity)}</strong><b>{account.equity >= account.startingEquity ? "+" : ""}{money(account.equity - account.startingEquity)}</b></article>
        <article><span>NEXSCORE</span><strong>{score}<small>/100</small></strong><b>DEVELOPING →</b></article>
        <article><span>MAX DRAWDOWN</span><strong>{drawdown.toFixed(2)}%</strong><b>{drawdown <= 10 ? "WITHIN LIMIT" : "REVIEW REQUIRED"}</b></article>
        <article><span>TRADES LOGGED</span><strong>{trades}</strong><b>{Math.max(0, 50 - trades)} TO FUNDING REVIEW</b></article>
      </section>

      <section className="dashGrid">
        <div className="dashPanel learningPanel">
          <div className="panelHead"><div><small>NEXLEARN</small><h2>Learning path</h2></div><span>{progress}% COMPLETE</span></div>
          <div className="lessonList">{lessons.map(([n,title,desc,state]) => <button key={n} className={state === "IN PROGRESS" ? "current" : ""} onClick={() => setTab("Learn")}><i>{n}</i><div><b>{title}</b><p>{desc}</p></div><em>{state}</em></button>)}</div>
        </div>

        <div className="dashPanel coachPanel">
          <div className="panelHead"><div><small>NEXAI COACH</small><h2>Decision quality</h2></div><span className="greenText">GUIDANCE UI</span></div>
          <div className="coachScore"><strong>82</strong><span>DEMO PROCESS SCORE</span><div><i style={{width:"82%"}}/></div></div>
          <ul><li><b>Risk discipline</b><span>Requires trade evidence</span></li><li><b>Plan adherence</b><span>Not yet assessed</span></li><li><b>Stop usage</b><span>{account.openPosition ? "Stop recorded" : "No open position"}</span></li><li><b>Overtrading</b><span>Not yet assessed</span></li></ul>
          <button className="goldBtn" onClick={() => setCoachOpen(v => !v)}>{coachOpen ? "Hide coaching" : "Review my last decision"}</button>
          {coachOpen && <div className="coachNote">This workspace does not yet calculate a verified behavioural score. Record a thesis, stop, target and outcome for each practice trade before treating a process assessment as evidence.</div>}
        </div>
      </section>

      <section className="dashGrid lower">
        <div className="dashPanel simulatorPanel">
          <div className="panelHead"><div><small>NEXSIM · VIRTUAL CAPITAL</small><h2>Practice the market</h2></div><span>SESSION SIMULATION</span></div>
          <div className="tradeBar" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"10px"}}>
            <label>Direction<select value={side} onChange={event => setSide(event.target.value as SimSide)} disabled={!!account.openPosition}><option value="LONG">Long</option><option value="SHORT">Short</option></select></label>
            <label>Entry price<input type="number" min="0.000001" step="any" value={entry} onChange={event => setEntry(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Stop price<input type="number" min="0.000001" step="any" value={stop} onChange={event => setStop(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Target price<input type="number" min="0.000001" step="any" value={target} onChange={event => setTarget(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Units<input type="number" min="0.000001" step="any" value={units} onChange={event => setUnits(event.target.value)} disabled={!!account.openPosition}/></label>
            <div className="simulationNote" style={{alignSelf:"end"}}>Maximum planned stop risk: 0.25% of virtual equity ({money(account.equity * 0.0025)}).</div>
            {account.openPosition ? (
              <label>Manual exit price<input type="number" min="0.000001" step="any" value={exitPrice} onChange={event => setExitPrice(event.target.value)}/></label>
            ) : <div style={{alignSelf:"end"}}><button className="goldBtn" onClick={startPaperTrade} disabled={killSwitch}>Open virtual position</button></div>}
          </div>
          {account.openPosition && <div className="coachNote">Open {account.openPosition.side} · Entry {account.openPosition.entry} · Stop {account.openPosition.stop} · Target {account.openPosition.target} · {account.openPosition.units} units <button className="goldBtn" onClick={closePaperTrade}>Close at exit price</button></div>}
          {tradeMessage && <p role="status" className="simulationNote">{tradeMessage}</p>}
          <p className="simulationNote">Manual-price simulation only. This browser stores practice history locally; it is not a server account, cross-device record or broker order history. No live quotes or automatic stop/target triggers are connected.</p>
          {killSwitch && <p role="alert" className="simulationNote">Daily loss kill switch active at the 2% limit.</p>}
        </div>

        <div className="dashPanel scorePanel">
          <div className="panelHead"><div><small>NEXSCORE</small><h2>Competency</h2></div><span>READINESS GATE</span></div>
          <div className="scoreRing"><strong>{score}</strong><span>DEVELOPING</span></div>
          <div className="scoreRows"><p><span>Knowledge</span><b>Not assessed</b></p><p><span>Risk</span><b>Trade records needed</b></p><p><span>Consistency</span><b>Not assessed</b></p><p><span>Process</span><b>Not assessed</b></p></div>
          <div className="gateBox"><b>Funding readiness</b><span>Requires verified competency, at least 50 recorded trades, 20 profitable days, controlled drawdown and all external approvals. This screen does not grant funding or live access.</span></div>
        </div>
      </section>

      <section className="gateTimeline"><div className="timelineHead"><div><small>READINESS ENGINE</small><h2>One controlled path to live access.</h2></div><p>Live execution remains locked until the trader demonstrates competence and all legitimate broker, jurisdiction, KYC/AML and market-access requirements are satisfied.</p></div><div className="steps">{[["01","LEARN","Knowledge"],["02","SIMULATE","Practice"],["03","PROVE","Evidence"],["04","FUNDING","Review"],["05","LIVE","Approved access"]].map(([n,t,d],i)=><div className={i < 2 ? "done" : ""} key={n}><span>{n}</span><b>{t}</b><small>{d}</small></div>)}</div></section>

      <footer className="dashFooter"><a href="/">← Back to NexTradeFinX</a><span>Session-only educational simulation · No profit guarantee · Live trading disabled.</span></footer>
    </main>
  );
}
