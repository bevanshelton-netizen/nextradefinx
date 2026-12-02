export type MonitorSample = {
  engine: string;
  heartbeatAt: string | null;
  consecutiveFailures: number;
  queueDepth: number;
  lastError?: string | null;
};

export type MonitorPolicy = {
  heartbeatMaxAgeMs: number;
  maxConsecutiveFailures: number;
  maxQueueDepth: number;
};

export type MonitorStatus = {
  engine: string;
  status: "healthy" | "degraded" | "offline";
  checkedAt: string;
  heartbeatAgeMs: number | null;
  reasons: string[];
};

export const DEFAULT_MONITOR_POLICY: MonitorPolicy = {
  heartbeatMaxAgeMs: 60_000,
  maxConsecutiveFailures: 3,
  maxQueueDepth: 1_000,
};

export function assessEngineHealth(
  sample: MonitorSample,
  policy: MonitorPolicy = DEFAULT_MONITOR_POLICY,
  now = Date.now(),
): MonitorStatus {
  const reasons: string[] = [];
  const heartbeat = sample.heartbeatAt ? Date.parse(sample.heartbeatAt) : NaN;
  const age = Number.isFinite(heartbeat) ? now - heartbeat : null;

  if (!sample.engine.trim()) reasons.push("Engine name is missing.");
  if (age === null) reasons.push("Heartbeat is missing or invalid.");
  else if (age < -2_000) reasons.push("Heartbeat timestamp is in the future.");
  else if (age > policy.heartbeatMaxAgeMs) reasons.push("Heartbeat is stale.");
  if (!Number.isInteger(sample.consecutiveFailures) || sample.consecutiveFailures < 0) reasons.push("Failure count is invalid.");
  else if (sample.consecutiveFailures >= policy.maxConsecutiveFailures) reasons.push("Consecutive failure threshold reached.");
  if (!Number.isInteger(sample.queueDepth) || sample.queueDepth < 0) reasons.push("Queue depth is invalid.");
  else if (sample.queueDepth > policy.maxQueueDepth) reasons.push("Queue backlog exceeds threshold.");
  if (sample.lastError) reasons.push("Engine reports a recent error.");

  const offline = age === null || age < -2_000 || age > policy.heartbeatMaxAgeMs;
  const failed = sample.consecutiveFailures >= policy.maxConsecutiveFailures;
  const status = offline || failed ? "offline" : reasons.length ? "degraded" : "healthy";
  return { engine: sample.engine, status, checkedAt: new Date(now).toISOString(), heartbeatAgeMs: age, reasons };
}
