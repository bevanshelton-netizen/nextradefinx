import type { EngineHealth } from "./types";

export type ReadinessInputs = {
  marketDataConfigured: boolean;
  marketDataFresh: boolean;
  sessionFeedAvailable: boolean;
  brokerApproved: boolean;
  jurisdictionApproved: boolean;
  riskEngineEnabled: boolean;
  emergencyStopTested: boolean;
  persistentAuditStore: boolean;
  humanLiveTradingApproval: boolean;
};

export function assessSystemReadiness(input: ReadinessInputs): EngineHealth[] {
  const checkedAt = new Date().toISOString();
  const checks: Array<[string, boolean, string]> = [
    ["market-data", input.marketDataConfigured, "Market-data provider is not configured."],
    ["market-data-freshness", input.marketDataFresh, "Market data freshness is not verified."],
    ["market-sessions", input.sessionFeedAvailable, "Market-session feed is unavailable."],
    ["broker", input.brokerApproved, "Broker access and account permissions are not approved."],
    ["jurisdiction", input.jurisdictionApproved, "Jurisdictional and regulatory review is incomplete."],
    ["risk-engine", input.riskEngineEnabled, "Risk engine is not enabled."],
    ["emergency-stop", input.emergencyStopTested, "Emergency stop has not passed testing."],
    ["audit-store", input.persistentAuditStore, "Persistent audit storage is not verified."],
    ["human-authorisation", input.humanLiveTradingApproval, "Explicit human approval for live trading is absent."],
  ];
  return checks.map(([engine, ok, reason]) => ({
    engine, status: ok ? "ready" : "blocked", checkedAt, reasons: ok ? [] : [reason],
  }));
}

export function liveExecutionAllowed(input: ReadinessInputs): false {
  // Live execution is deliberately hard-disabled in this development phase.
  void input;
  return false;
}
