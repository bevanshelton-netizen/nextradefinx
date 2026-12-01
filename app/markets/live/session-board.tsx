"use client";

import { useCallback, useEffect, useState } from "react";

type Market = {
  market: string;
  label: string;
  region: string;
  asOf: string;
  timezone: string;
  localTime: string;
  isOpen: boolean;
  phase: string;
  nextOpen: string | null;
  nextClose: string | null;
};

type StatusResponse = {
  status: string;
  source?: string;
  sourceAsOf?: string | null;
  message?: string;
  note?: string;
  markets: Market[];
};

const phaseLabel: Record<string, string> = {
  regular: "OPEN",
  pre_market: "PRE-MARKET",
  break: "BREAK",
  after_hours: "AFTER-HOURS",
  closed: "CLOSED",
  unknown: "UNKNOWN",
};

function formatTime(value: string | null, timezone: string) {
  if (!value) return "Not supplied";
  try {
    return new Intl.DateTimeFormat("en-ZA", {
      timeZone: timezone,
      dateStyle: "medium",
      timeStyle: "short",
    }).format(new Date(value));
  } catch {
    return value;
  }
}

export default function GlobalSessionBoard() {
  const [data, setData] = useState<StatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/markets/status", { cache: "no-store" });
      const result = await response.json() as StatusResponse;
      setData(result);
      if (!response.ok) setError(result.message || "Session data is not connected.");
    } catch {
      setError("Could not reach the NexTradeFinX session service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <section aria-labelledby="global-session-title" style={{ margin: "28px auto", maxWidth: 1440, padding: "0 24px" }}>
      <div style={{ border: "1px solid rgba(214,173,85,.28)", borderRadius: 18, background: "linear-gradient(135deg,#111b20,#101316)", color: "#f4f1e8", padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 16, flexWrap: "wrap" }}>
          <div>
            <small style={{ color: "#d6ad55", letterSpacing: ".16em" }}>NEXAI · GLOBAL SESSION ENGINE</small>
            <h2 id="global-session-title" style={{ fontSize: "clamp(1.4rem,3vw,2rem)", margin: "8px 0" }}>Worldwide market sessions</h2>
            <p style={{ color: "#aab7bc", margin: 0 }}>Continuous visibility. Venue-specific trading hours. No assumed availability.</p>
          </div>
          <button type="button" onClick={() => void load()} disabled={loading} style={{ border: "1px solid #d6ad55", borderRadius: 999, padding: "10px 16px", background: "transparent", color: "#f4f1e8", cursor: loading ? "wait" : "pointer" }}>
            {loading ? "Checking…" : "Refresh sessions"}
          </button>
        </div>

        {error ? (
          <div role="status" style={{ marginTop: 20, padding: 16, borderRadius: 12, background: "rgba(255,255,255,.06)", color: "#e7c98a" }}>
            <strong>SESSION FEED NOT CONNECTED</strong>
            <p style={{ margin: "6px 0 0", color: "#c4cdd0" }}>{error}</p>
          </div>
        ) : null}

        {data?.markets?.length ? (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit,minmax(220px,1fr))", gap: 12, marginTop: 22 }}>
            {data.markets.map((market) => (
              <article key={market.market} style={{ border: "1px solid rgba(255,255,255,.1)", borderRadius: 12, padding: 15, background: "rgba(255,255,255,.035)" }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8, alignItems: "center" }}>
                  <small style={{ color: "#9caaaf" }}>{market.region}</small>
                  <span style={{ fontSize: 11, fontWeight: 700, color: market.isOpen ? "#65d6a5" : "#d6ad55" }}>{phaseLabel[market.phase] || "UNKNOWN"}</span>
                </div>
                <h3 style={{ margin: "9px 0 4px", fontSize: 17 }}>{market.label}</h3>
                <div style={{ color: "#aab7bc", fontSize: 12 }}>{market.localTime} · {market.timezone}</div>
                <div style={{ marginTop: 12, fontSize: 12, color: "#c4cdd0" }}>
                  {market.isOpen ? "Regular session closes" : "Next regular session opens"}: {formatTime(market.isOpen ? market.nextClose : market.nextOpen, market.timezone)}
                </div>
              </article>
            ))}
          </div>
        ) : null}

        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8, marginTop: 18, color: "#87969b", fontSize: 11 }}>
          <span>{data?.source ? `Calendar source: ${data.source}` : "Calendar source pending configuration"}</span>
          <span>{data?.sourceAsOf ? `Provider timestamp: ${new Date(data.sourceAsOf).toISOString()}` : "No provider timestamp available"}</span>
        </div>
        <p style={{ color: "#87969b", fontSize: 11, lineHeight: 1.5, margin: "10px 0 0" }}>
          Informational session calendar only. Feed availability is not a quote, exchange confirmation or permission to place an order. Live execution remains disabled.
        </p>
      </div>
    </section>
  );
}
