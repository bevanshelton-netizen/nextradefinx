"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";
import {
  closeSimPosition,
  createSimAccount,
  isDailyKillSwitchTriggered,
  openSimPosition,
  resetSimDay,
  type SimAccount,
  type SimSide,
} from "@/lib/trading/nexsim";
import { parseSimAccount } from "@/lib/trading/nexsim-storage";

const lessons = [
  ["01", "Market Foundations", "Understand instruments, exchanges and orders", "AVAILABLE", "/academy/market-foundations"],
  ["02", "Risk Management", "Position sizing, stops and drawdown", "AVAILABLE", "/academy/risk-management"],
  ["03", "Trading Psychology", "Discipline, patience and process", "AVAILABLE", "/academy/trading-psychology"],
  ["04", "Seasoned Campaigners", "Study thesis, entry, risk, invalidation, exit and review", "AVAILABLE", "/academy/seasoned-campaigners"],
];

const money = (value: number) =>
  new Intl.NumberFormat("en-ZA", { style: "currency", currency: "ZAR", maximumFractionDigits: 2 }).format(value);

export default function Dashboard() {
  const [tab, setTab] = useState("Overview");
  const [account, setAccount] = useState<SimAccount>(() => createSimAccount(100000));
  const [storageReady, setStorageReady] = useState(false);
  const [journalDay, setJournalDay] = useState("");
  const [today, setToday] = useState("");
  const [coachOpen, setCoachOpen] = useState(false);
  const [side, setSide] = useState<SimSide>("LONG");
  const [entry, setEntry] = useState("1800");
  const [stop, setStop] = useState("1785");
  const [target, setTarget] = useState("1830");
  const [units, setUnits] = useState("1");
  const [instrument, setInstrument] = useState("JSE:TOP40");
  const [thesis, setThesis] = useState("");
  const [confidencePercent, setConfidencePercent] = useState("");
  const [exitPrice, setExitPrice] = useState("1800");
  const [tradeMessage, setTradeMessage] = useState("");

  function localDayKey() {
    const now = new Date();
    return [now.getFullYear(), String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0")].join("-");
  }

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("nextradefinx:nexsim:v1");
      if (raw) {
        const decoded: unknown = JSON.parse(raw);
        const snapshot = decoded && typeof decoded === "object" && !Array.isArray(decoded)
          ? decoded as Record<string, unknown>
          : null;
        const wrapped = !!snapshot && Object.prototype.hasOwnProperty.call(snapshot, "account");
        const storedAccount = wrapped ? snapshot!.account : decoded;
        const storedDay = wrapped && typeof snapshot!.day === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(snapshot!.day)
          ? snapshot!.day
          : undefined;
        const normalizedAccount = parseSimAccount(storedAccount);
        if (normalizedAccount) {
          setAccount(storedDay && storedDay !== localDayKey()
            ? resetSimDay(normalizedAccount)
            : normalizedAccount);
        } else {
          setTradeMessage("Saved practice data failed integrity checks. A fresh local simulation has been started; the rejected snapshot was not loaded.");
        }
        setJournalDay(storedDay || localDayKey());
      } else {
        setJournalDay(localDayKey());
      }
    } catch {
      setTradeMessage("Saved practice data could not be read. A fresh local simulation has been started.");
      setJournalDay(localDayKey());
    } finally {
      setStorageReady(true);
    }
  }, []);

  useEffect(() => {
    if (!storageReady) return;
    setToday(localDayKey());
    const interval = window.setInterval(() => setToday(localDayKey()), 60_000);
    return () => window.clearInterval(interval);
  }, [storageReady]);

  useEffect(() => {
    if (!storageReady || !today) return;
    if (journalDay && journalDay !== today) {
      setAccount(previous => resetSimDay({ ...previous, trades: [...previous.trades] }));
      setTradeMessage("A new local calendar day has started. The NexSim daily loss baseline has been reset.");
    }
    if (journalDay !== today) setJournalDay(today);
  }, [today, journalDay, storageReady]);

  useEffect(() => {
    if (!storageReady || !journalDay) return;
    try {
      window.localStorage.setItem("nextradefinx:nexsim:v1", JSON.stringify({
        version: 1,
        day: journalDay,
        account,
      }));
    } catch {
      setTradeMessage("This browser could not save the simulation locally. Your current session remains available until it is closed.");
    }
  }, [account, storageReady, journalDay]);

  const score: number | null = null;
  const progress = 0;
  const drawdown = account.maxDrawdownPct;
  const trades = account.trades.length;
  const killSwitch = isDailyKillSwitchTriggered(account, 2);
  const nextGate = useMemo(
    () => score === null ? "ASSESSMENT NOT ACTIVE" : score >= 85 && trades >= 50 && drawdown <= 10 ? "FUNDING REVIEW" : "BUILD MORE EVIDENCE",
    [score, trades, drawdown],
  );

  function exportPracticeBackup() {
    const payload = {
      schema: "nextradefinx.nexsim/v1",
      version: 1,
      exportedAt: new Date().toISOString(),
      day: journalDay || localDayKey(),
      account,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nextradefinx-practice-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    setTradeMessage("A JSON backup of your browser-local practice account was exported.");
  }

  async function importPracticeBackup(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 5_000_000) {
      setTradeMessage("The practice backup is too large. Imports are limited to 5 MB.");
      return;
    }
    try {
      const payload: unknown = JSON.parse(await file.text());
      if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
        throw new Error("The file is not a valid NexTradeFinX practice backup.");
      }
      const backup = payload as Record<string, unknown>;
      if (backup.schema !== "nextradefinx.nexsim/v1" || backup.version !== 1) {
        throw new Error("The file is not a supported NexTradeFinX practice backup.");
      }
      const restored = parseSimAccount(backup.account);
      if (!restored) throw new Error("The backup failed NexSim integrity checks and was not imported.");
      const backupDay = typeof backup.day === "string" && /^\\d{4}-\\d{2}-\\d{2}$/.test(backup.day)
        ? backup.day
        : localDayKey();
      if (!window.confirm("Replace the current browser-local NexSim practice account with this validated backup? Export the current account first if you want to keep it.")) return;
      setAccount(restored);
      setJournalDay(backupDay);
      setTradeMessage("Validated practice backup imported. The current browser-local account was replaced.");
    } catch (error) {
      setTradeMessage(error instanceof Error ? error.message : "The practice backup could not be imported.");
    }
  }

  function startPaperTrade() {
    const e = Number(entry);
    const s = Number(stop);
    const t = Number(target);
    const quantity = Number(units);
    const symbol = instrument.trim().toUpperCase();
    const confidence = confidencePercent.trim() ? Number(confidencePercent) / 100 : null;
    if (!symbol || symbol.length > 32 || thesis.trim().length > 500 ||
        (confidence !== null && (!Number.isFinite(confidence) || confidence < 0 || confidence > 1))) {
      setTradeMessage("Enter a valid instrument, a thesis of 500 characters or fewer, and optional confidence from 0 to 100.");
      return;
    }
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
        side, instrument: symbol, thesis: thesis.trim(), selfAssessedConfidence: confidence,
        entry: e, stop: s, target: t, units: quantity,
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
      const position = account.openPosition;
      const reason = position && (
        position.side === "LONG"
          ? price <= position.stop ? "STOP" : price >= position.target ? "TARGET" : "MANUAL"
          : price >= position.stop ? "STOP" : price <= position.target ? "TARGET" : "MANUAL"
      );
      setAccount(previous => closeSimPosition(
        { ...previous, trades: [...previous.trades] },
        price,
        reason || "MANUAL",
      ));
      setTradeMessage(`Virtual position closed (${reason || "MANUAL"}). Result saved in this browser only.`);
    } catch (error) {
      setTradeMessage(error instanceof Error ? error.message : "Unable to close virtual position.");
    }
  }

  return (
    <main className="traderDash">
      <header className="dashTop">
        <a href="/" className="dashBrand"><span>N</span><div><strong>NEXTRADE<span>FINX</span></strong><small>TRADER WORKSPACE</small></div></a>
        <nav>{["Overview", "Learn", "Simulate", "Coach", "Score"].map(item => <button key={item} className={tab === item ? "active" : ""} onClick={() => { setTab(item); document.getElementById(item.toLowerCase())?.scrollIntoView({ behavior: "smooth", block: "start" }); }}>{item}</button>)}</nav>
        <a href="/predictions" className="predictionLink">Prediction Ledger</a>
        <div className="status"><i/> SIMULATION ONLY</div>
      </header>

      <section id="overview" className="dashHero">
        <div>
          <small>TRADER DEVELOPMENT · {tab.toUpperCase()}</small>
          <h1>Build skill.<br/><em>Prove discipline.</em></h1>
          <p>Your trading journey is measured by decisions, risk control and consistency — not one lucky trade.</p>
        </div>
        <div className="stageCard"><span>CURRENT STAGE</span><strong>LEARN</strong><b>{nextGate}</b><div className="stageLine"><i style={{width: `${progress}%`}}/></div><small>Progress tracking not active</small></div>
      </section>

      <section className="dashStats">
        <article><span>VIRTUAL EQUITY</span><strong>{money(account.equity)}</strong><b>{account.equity >= account.startingEquity ? "+" : ""}{money(account.equity - account.startingEquity)}</b></article>
        <article><span>NEXSCORE</span><strong>{score ?? "—"}<small>/100</small></strong><b>NOT ASSESSED</b></article>
        <article><span>MAX DRAWDOWN</span><strong>{drawdown.toFixed(2)}%</strong><b>{drawdown <= 10 ? "WITHIN LIMIT" : "REVIEW REQUIRED"}</b></article>
        <article><span>TRADES LOGGED</span><strong>{trades}</strong><b>{Math.max(0, 50 - trades)} TO FUNDING REVIEW</b></article>
      </section>

      <section className="dashGrid">
        <div id="learn" className="dashPanel learningPanel">
          <div className="panelHead"><div><small>NEXLEARN · CURRICULUM PREVIEW</small><h2>Learning path</h2></div><span>4 COURSES AVAILABLE</span></div>
          <div className="lessonList">{lessons.map(([n,title,desc,state,href]) => state === "AVAILABLE" ? <a key={n} href={href}><i>{n}</i><div><b>{title}</b><p>{desc}</p></div><em>{state}</em></a> : <div key={n}><i>{n}</i><div><b>{title}</b><p>{desc}</p></div><em>{state}</em></div>)}</div>
        </div>

        <div id="coach" className="dashPanel coachPanel">
          <div className="panelHead"><div><small>NEXAI COACH</small><h2>Decision quality</h2></div><span className="greenText">GUIDANCE UI</span></div>
          <div className="coachScore"><strong>—</strong><span>NOT ASSESSED</span><div><i style={{width:"0%"}}/></div></div>
          <ul><li><b>Risk discipline</b><span>Requires trade evidence</span></li><li><b>Plan adherence</b><span>Not yet assessed</span></li><li><b>Stop usage</b><span>{account.openPosition ? "Stop recorded" : "No open position"}</span></li><li><b>Overtrading</b><span>Not yet assessed</span></li></ul>
          <button className="goldBtn" onClick={() => setCoachOpen(v => !v)}>{coachOpen ? "Hide coaching" : "Review my last decision"}</button>
          {coachOpen && <div className="coachNote">This workspace does not yet calculate a verified behavioural score. Record a thesis, stop, target and outcome for each practice trade before treating a process assessment as evidence.</div>}
        </div>
      </section>

      <section className="dashGrid lower">
        <div id="simulate" className="dashPanel simulatorPanel">
          <div className="panelHead"><div><small>NEXSIM · VIRTUAL CAPITAL</small><h2>Practice the market</h2></div><span>SESSION SIMULATION</span></div>
          <div className="tradeBar" style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"10px"}}>
            <label>Direction<select value={side} onChange={event => setSide(event.target.value as SimSide)} disabled={!!account.openPosition}><option value="LONG">Long</option><option value="SHORT">Short</option></select></label>
            <label>Instrument<input maxLength={32} value={instrument} onChange={event => setInstrument(event.target.value)} disabled={!!account.openPosition}/></label>
            <label style={{gridColumn:"1 / -1"}}>Trade thesis<input maxLength={500} value={thesis} onChange={event => setThesis(event.target.value)} placeholder="Why are you taking this practice trade?" disabled={!!account.openPosition}/></label>
            <label>Your confidence (optional %)<input type="number" min="0" max="100" step="1" value={confidencePercent} onChange={event => setConfidencePercent(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Entry price<input type="number" min="0.000001" step="any" value={entry} onChange={event => setEntry(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Stop price<input type="number" min="0.000001" step="any" value={stop} onChange={event => setStop(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Target price<input type="number" min="0.000001" step="any" value={target} onChange={event => setTarget(event.target.value)} disabled={!!account.openPosition}/></label>
            <label>Units<input type="number" min="0.000001" step="any" value={units} onChange={event => setUnits(event.target.value)} disabled={!!account.openPosition}/></label>
            <div className="simulationNote" style={{alignSelf:"end"}}>Maximum planned stop risk: 0.25% of virtual equity ({money(account.equity * 0.0025)}).</div>
            {account.openPosition ? (
              <label>Manual exit price<input type="number" min="0.000001" step="any" value={exitPrice} onChange={event => setExitPrice(event.target.value)}/></label>
            ) : <div style={{alignSelf:"end"}}><button className="goldBtn" onClick={startPaperTrade} disabled={killSwitch || !storageReady}>{storageReady ? "Open virtual position" : "Loading practice journal…"}</button></div>}
          </div>
          {account.openPosition && <div className="coachNote">Open {account.openPosition.instrument} · {account.openPosition.side} · Entry {account.openPosition.entry} · Stop {account.openPosition.stop} · Target {account.openPosition.target} · {account.openPosition.units} units <button className="goldBtn" onClick={closePaperTrade}>Close at exit price</button></div>}
          {tradeMessage && <p role="status" className="simulationNote">{tradeMessage}</p>}
          <div className="simulationNote" style={{display:"flex",flexWrap:"wrap",gap:"10px",alignItems:"center"}}>
            <button type="button" className="goldBtn" onClick={exportPracticeBackup} disabled={!storageReady}>Export practice backup</button>
            <label className="goldBtn" style={{display:"inline-flex",alignItems:"center",cursor:"pointer"}}>
              Import validated backup<input type="file" accept="application/json,.json" onChange={importPracticeBackup} disabled={!storageReady} style={{display:"none"}}/>
            </label>
          </div>
          <p className="simulationNote">Manual-price simulation only. Practice history is saved in this browser and can be exported as a JSON backup. Imported backups are validated before use and replace the current account only after confirmation. Browser-local records can still be edited or deleted and are not tamper-proof or synchronised across devices. Record the instrument, thesis and your confidence; maximum adverse/favourable excursion cannot be calculated without a price path and is left blank. Daily loss baseline resets on a new local calendar day while the dashboard is open. No live quotes or broker orders are connected.</p>
          {killSwitch && <p role="alert" className="simulationNote">Daily loss kill switch active at the 2% limit.</p>}
          {account.trades.length > 0 && <div className="tradeLedger">
            <h3>Recent practice trades</h3>
            <div style={{overflowX:"auto"}}>
              <table style={{width:"100%",borderCollapse:"collapse",textAlign:"left"}}>
                <thead><tr><th>Closed</th><th>Instrument / thesis</th><th>Side</th><th>Entry</th><th>Stop</th><th>Target</th><th>Exit</th><th>Result</th><th>Confidence</th><th>DD impact</th><th>Reason</th></tr></thead>
                <tbody>{account.trades.slice(-10).reverse().map(trade => <tr key={trade.id}>
                  <td>{new Date(trade.closedAt).toLocaleString()}</td><td title={trade.thesis}>{trade.instrument}<small style={{display:"block",maxWidth:220,whiteSpace:"normal"}}>{trade.thesis || "No thesis recorded"}</small></td><td>{trade.side}</td>
                  <td>{trade.entry}</td><td>{trade.stop ?? "N/A"}</td><td>{trade.target ?? "N/A"}</td><td>{trade.exit}</td>
                  <td>{money(trade.pnl)}</td><td>{trade.selfAssessedConfidence === null ? "N/A" : `${(trade.selfAssessedConfidence * 100).toFixed(0)}%`}</td><td>{trade.drawdownImpactPct.toFixed(3)}%</td><td>{trade.reason}</td>
                </tr>)}</tbody>
              </table>
            </div>
          </div>}
        </div>

        <div id="score" className="dashPanel scorePanel">
          <div className="panelHead"><div><small>NEXSCORE</small><h2>Competency</h2></div><span>READINESS GATE</span></div>
          <div className="scoreRing"><strong>{score ?? "—"}</strong><span>NOT ASSESSED</span></div>
          <div className="scoreRows"><p><span>Knowledge</span><b>Not assessed</b></p><p><span>Risk</span><b>Trade records needed</b></p><p><span>Consistency</span><b>Not assessed</b></p><p><span>Process</span><b>Not assessed</b></p></div>
          <div className="gateBox"><b>Funding readiness</b><span>Requires verified competency, at least 50 recorded trades, 20 profitable days, controlled drawdown and all external approvals. This screen does not grant funding or live access.</span></div>
        </div>
      </section>

      <section className="gateTimeline"><div className="timelineHead"><div><small>READINESS ENGINE</small><h2>One controlled path to live access.</h2></div><p>Live execution remains locked until the trader demonstrates competence and all legitimate broker, jurisdiction, KYC/AML and market-access requirements are satisfied.</p></div><div className="steps">{[["01","LEARN","Knowledge"],["02","SIMULATE","Practice"],["03","PROVE","Evidence"],["04","FUNDING","Review"],["05","LIVE","Approved access"]].map(([n,t,d],i)=><div className={i < 2 ? "done" : ""} key={n}><span>{n}</span><b>{t}</b><small>{d}</small></div>)}</div></section>

      <footer className="dashFooter"><a href="/">← Back to NexTradeFinX</a><span>Session-only educational simulation · No profit guarantee · Live trading disabled.</span></footer>
    </main>
  );
}
