"use client";

import { useEffect, useMemo, useState, type ChangeEvent } from "react";

import { isPrediction, type Prediction, type PredictionSide, type PredictionStatus } from "@/lib/predictions/ledger";

const storeKey = "nextradefinx:prediction-ledger:v1";
const money = (value: number) => new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 5 }).format(value);


export default function PredictionLedgerPage() {
  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [ready, setReady] = useState(false);
  const [instrument, setInstrument] = useState("JSE:TOP40");
  const [side, setSide] = useState<PredictionSide>("BULLISH");
  const [thesis, setThesis] = useState("");
  const [referencePrice, setReferencePrice] = useState("");
  const [targetPrice, setTargetPrice] = useState("");
  const [invalidationPrice, setInvalidationPrice] = useState("");
  const [confidence, setConfidence] = useState("");
  const [horizon, setHorizon] = useState("1–5 trading days");
  const [message, setMessage] = useState("");
  const [resolutionPrices, setResolutionPrices] = useState<Record<string,string>>({});
  const [resolutionNotes, setResolutionNotes] = useState<Record<string,string>>({});

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(storeKey);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (Array.isArray(parsed)) setPredictions(parsed.filter(isPrediction));
      }
    } catch {
      setMessage("Saved predictions could not be read. A new local ledger has been started.");
    } finally {
      setReady(true);
    }
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(storeKey, JSON.stringify(predictions));
    } catch {
      setMessage("This browser could not save the ledger. Your current records remain available until this page is closed.");
    }
  }, [predictions, ready]);

  const openCount = useMemo(() => predictions.filter(p => p.status === "OPEN").length, [predictions]);
  const resolvedCount = predictions.length - openCount;
  const targetCount = predictions.filter(p => p.status === "TARGET_REACHED").length;

  async function importLedger(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (file.size > 2_000_000) {
      setMessage("The backup is too large. Prediction backups are limited to 2 MB.");
      return;
    }
    try {
      const parsed: unknown = JSON.parse(await file.text());
      if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Invalid backup format.");
      const backup = parsed as { schema?: unknown; records?: unknown };
      if (backup.schema !== "nextradefinx.prediction-ledger/v1" ||
          !Array.isArray(backup.records) || backup.records.length > 5_000 ||
          !backup.records.every(isPrediction)) {
        throw new Error("The file is not a valid NexTradeFinX prediction backup.");
      }
      const ids = backup.records.map(record => record.id);
      if (new Set(ids).size !== ids.length) throw new Error("The backup contains duplicate record identifiers.");
      const existingIds = new Set(predictions.map(record => record.id));
      const newRecords = backup.records.filter(record => !existingIds.has(record.id));
      setPredictions(previous => [...newRecords, ...previous]);
      setMessage(`Imported ${newRecords.length} new records; skipped ${backup.records.length - newRecords.length} duplicates.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The backup could not be imported.");
    }
  }

  function exportLedger() {
    if (typeof window === "undefined" || predictions.length === 0) return;
    const payload = {
      schema: "nextradefinx.prediction-ledger/v1",
      exportedAt: new Date().toISOString(),
      records: predictions,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nextradefinx-predictions-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);
    setMessage("A JSON backup of your browser-local prediction records was exported.");
  }

  function addPrediction() {
    const symbol = instrument.trim().toUpperCase();
    const reference = Number(referencePrice);
    const target = targetPrice.trim() ? Number(targetPrice) : null;
    const invalidation = invalidationPrice.trim() ? Number(invalidationPrice) : null;
    const confidenceValue = confidence.trim() ? Number(confidence) / 100 : null;

    if (!/^[A-Z0-9._:/-]{1,32}$/.test(symbol) || thesis.trim().length < 8 || thesis.trim().length > 500) {
      setMessage("Enter an instrument using letters, numbers, dot, underscore, colon, slash or hyphen, plus a thesis between 8 and 500 characters.");
      return;
    }
    if (!Number.isFinite(reference) || reference <= 0 ||
        (target !== null && (!Number.isFinite(target) || target <= 0)) ||
        (invalidation !== null && (!Number.isFinite(invalidation) || invalidation <= 0)) ||
        (confidenceValue !== null && (!Number.isFinite(confidenceValue) || confidenceValue < 0 || confidenceValue > 1))) {
      setMessage("Check the reference, target, invalidation and optional confidence values.");
      return;
    }
    if (side === "BULLISH" && ((target !== null && target <= reference) || (invalidation !== null && invalidation >= reference))) {
      setMessage("For a bullish view, the target must be above and invalidation below the reference price.");
      return;
    }
    if (side === "BEARISH" && ((target !== null && target >= reference) || (invalidation !== null && invalidation <= reference))) {
      setMessage("For a bearish view, the target must be below and invalidation above the reference price.");
      return;
    }

    const item: Prediction = {
      id: `prediction-${Date.now()}-${predictions.length}`,
      instrument: symbol,
      side,
      thesis: thesis.trim(),
      referencePrice: reference,
      targetPrice: target,
      invalidationPrice: invalidation,
      confidence: confidenceValue,
      horizon,
      createdAt: new Date().toISOString(),
      status: "OPEN",
      resolvedAt: null,
      resolutionPrice: null,
      resolutionNotes: "",
    };
    setPredictions(previous => [item, ...previous]);
    setMessage("Prediction recorded locally. No order was placed and no live price was checked.");
    setThesis("");
    setReferencePrice("");
    setTargetPrice("");
    setInvalidationPrice("");
    setConfidence("");
  }

  function resolvePrediction(id: string, status: Exclude<PredictionStatus,"OPEN">) {
    const rawPrice = (resolutionPrices[id] || "").trim();
    const price = rawPrice ? Number(rawPrice) : null;
    const prediction = predictions.find(item => item.id === id);
    if (!prediction) return;
    if (prediction.side === "NEUTRAL" && status !== "EXPIRED") {
      setMessage("Neutral views can only be closed as expired in this ledger. Use a directional thesis to track target or invalidation outcomes.");
      return;
    }
    if (status !== "EXPIRED" && (price === null || !Number.isFinite(price) || price <= 0)) {
      setMessage("Enter a positive observed price before marking a target or invalidation outcome.");
      return;
    }
    if (price !== null && (!Number.isFinite(price) || price <= 0)) {
      setMessage("Observed resolution price must be a positive finite number.");
      return;
    }
    if (status === "TARGET_REACHED" && prediction.targetPrice === null) {
      setMessage("This prediction has no target price. It cannot be marked as target reached.");
      return;
    }
    if (status === "INVALIDATED" && prediction.invalidationPrice === null) {
      setMessage("This prediction has no invalidation price. It cannot be marked as invalidated.");
      return;
    }
    if (price !== null && status === "TARGET_REACHED" &&
        ((prediction.side === "BULLISH" && price < (prediction.targetPrice ?? Number.POSITIVE_INFINITY)) ||
         (prediction.side === "BEARISH" && price > (prediction.targetPrice ?? Number.NEGATIVE_INFINITY)))) {
      setMessage("The observed price does not meet the target level for this direction.");
      return;
    }
    if (price !== null && status === "INVALIDATED" &&
        ((prediction.side === "BULLISH" && price > (prediction.invalidationPrice ?? Number.NEGATIVE_INFINITY)) ||
         (prediction.side === "BEARISH" && price < (prediction.invalidationPrice ?? Number.POSITIVE_INFINITY)))) {
      setMessage("The observed price does not cross the invalidation level for this direction.");
      return;
    }
    setPredictions(previous => previous.map(item => item.id === id ? {
      ...item,
      status,
      resolvedAt: new Date().toISOString(),
      resolutionPrice: price,
      resolutionNotes: (resolutionNotes[id] || "").trim().slice(0, 500),
    } : item));
    setMessage("Prediction outcome recorded manually. It has not been independently verified.");
  }

  return (
    <main className="predictionPage">
      <header className="predictionTop"><a href="/">← NexTradeFinX</a><span>NEXAI · PREDICTION LEDGER</span><a href="/dashboard">NexSim practice →</a></header>
      <section className="predictionHero">
        <small>THESIS · TIME HORIZON · OUTCOME · REVIEW</small>
        <h1>Make a view.<br/><em>Measure the evidence.</em></h1>
        <p>Record what you expect, why you expect it, what would invalidate the view and what happened later. The ledger is manual and browser-local; it does not generate signals or execute trades.</p>
      </section>

      <section className="predictionStats">
        <article><span>RECORDS</span><strong>{predictions.length}</strong></article>
        <article><span>OPEN VIEWS</span><strong>{openCount}</strong></article>
        <article><span>RESOLVED</span><strong>{resolvedCount}</strong></article>
        <article><span>MARKED TARGET REACHED</span><strong>{targetCount}</strong></article>
      </section>

      <section className="predictionForm">
        <div className="predictionSectionHead"><div><small>NEW RECORD</small><h2>Write the thesis before the outcome.</h2></div><span>{ready ? "LOCAL LEDGER READY" : "LOADING LOCAL LEDGER…"}</span></div>
        <div className="predictionFields">
          <label>Instrument<input maxLength={32} value={instrument} onChange={e=>setInstrument(e.target.value)} /></label>
          <label>Direction<select value={side} onChange={e=>setSide(e.target.value as PredictionSide)}><option value="BULLISH">Bullish</option><option value="BEARISH">Bearish</option><option value="NEUTRAL">Neutral</option></select></label>
          <label>Reference price<input type="number" min="0" step="any" value={referencePrice} onChange={e=>setReferencePrice(e.target.value)} /></label>
          <label>Target price (optional)<input type="number" min="0" step="any" value={targetPrice} onChange={e=>setTargetPrice(e.target.value)} /></label>
          <label>Invalidation price (optional)<input type="number" min="0" step="any" value={invalidationPrice} onChange={e=>setInvalidationPrice(e.target.value)} /></label>
          <label>Your confidence (optional %)<input type="number" min="0" max="100" step="1" value={confidence} onChange={e=>setConfidence(e.target.value)} /></label>
          <label>Time horizon<select value={horizon} onChange={e=>setHorizon(e.target.value)}><option>Intraday</option><option>1–5 trading days</option><option>1–4 weeks</option><option>1–6 months</option><option>Long-term</option></select></label>
          <label className="predictionWide">Thesis<textarea maxLength={500} rows={3} value={thesis} onChange={e=>setThesis(e.target.value)} placeholder="What evidence supports this view, and what would prove it wrong?"/></label>
        </div>
        <button className="predictionPrimary" onClick={addPrediction} disabled={!ready}>Record prediction</button>
        {message && <p role="status" className="predictionMessage">{message}</p>}
      </section>

      <section className="predictionList">
        <div className="predictionSectionHead"><div><small>YOUR RECORDS</small><h2>Prediction history</h2></div><div className="predictionTools"><span>MANUAL OUTCOME REVIEW</span><label className="predictionImport">Import JSON backup<input type="file" accept="application/json,.json" aria-label="Import a NexTradeFinX prediction backup" onChange={importLedger} disabled={!ready}/></label><button onClick={exportLedger} disabled={!ready || predictions.length === 0}>Export JSON backup</button></div></div>
        {predictions.length === 0 ? <p className="predictionEmpty">No predictions recorded yet. Start with a clear thesis, a reference price and an invalidation condition.</p> : predictions.map(item => (
          <article className="predictionCard" key={item.id}>
            <div className="predictionCardHead"><div><small>{item.instrument} · {item.horizon}</small><h3>{item.side}</h3></div><span className={item.status === "OPEN" ? "predictionOpen" : "predictionClosed"}>{item.status.replaceAll("_"," ")}</span></div>
            <p>{item.thesis}</p>
            <div className="predictionMetrics"><span>Reference <b>{money(item.referencePrice)}</b></span><span>Target <b>{item.targetPrice === null ? "—" : money(item.targetPrice)}</b></span><span>Invalidation <b>{item.invalidationPrice === null ? "—" : money(item.invalidationPrice)}</b></span><span>Confidence <b>{item.confidence === null ? "—" : `${(item.confidence*100).toFixed(0)}%`}</b></span></div>
            <small className="predictionDate">Recorded {new Date(item.createdAt).toLocaleString()}</small>
            {item.status === "OPEN" ? <div className="predictionResolve">
              <label>Observed price (required except for expiry)<input type="number" min="0" step="any" value={resolutionPrices[item.id] || ""} onChange={e=>setResolutionPrices(previous=>({...previous,[item.id]:e.target.value}))}/></label>
              <label>Review note<input maxLength={500} value={resolutionNotes[item.id] || ""} onChange={e=>setResolutionNotes(previous=>({...previous,[item.id]:e.target.value}))} placeholder="What happened?"/></label>
              <div><button disabled={item.side === "NEUTRAL" || item.targetPrice === null} onClick={()=>resolvePrediction(item.id,"TARGET_REACHED")}>Target reached</button><button disabled={item.side === "NEUTRAL" || item.invalidationPrice === null} onClick={()=>resolvePrediction(item.id,"INVALIDATED")}>Invalidated</button><button onClick={()=>resolvePrediction(item.id,"EXPIRED")}>Expired / no outcome</button></div>
            </div> : <div className="predictionResolved"><span>Resolved {item.resolvedAt ? new Date(item.resolvedAt).toLocaleString() : ""}</span><b>Observed price: {item.resolutionPrice === null ? "—" : money(item.resolutionPrice)}</b><p>{item.resolutionNotes}</p></div>}
          </article>
        ))}
      </section>
      <footer className="predictionFoot">Browser-local educational record only. No live quote feed, automatic outcome verification, server synchronisation, trading signal or broker execution is connected.</footer>
    </main>
  );
}
