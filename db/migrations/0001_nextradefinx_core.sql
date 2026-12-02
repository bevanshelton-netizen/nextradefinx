-- NexTradeFinX durable records (Cloudflare D1-compatible SQLite)
-- Apply only after the IZAKHONO-owned database has been provisioned and backed up.

PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS nex_audit_events (
  event_id TEXT PRIMARY KEY,
  event_type TEXT NOT NULL,
  occurred_at TEXT NOT NULL,
  engine_version TEXT NOT NULL,
  correlation_id TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK (length(payload_json) <= 64000),
  inserted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_nex_audit_events_time ON nex_audit_events(occurred_at);
CREATE INDEX IF NOT EXISTS idx_nex_audit_events_correlation ON nex_audit_events(correlation_id);

CREATE TABLE IF NOT EXISTS nex_market_quotes (
  quote_id TEXT PRIMARY KEY,
  instrument TEXT NOT NULL,
  asset_class TEXT NOT NULL,
  bid REAL NOT NULL CHECK (bid > 0),
  ask REAL NOT NULL CHECK (ask >= bid),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  source TEXT NOT NULL,
  source_timestamp TEXT NOT NULL,
  received_at TEXT NOT NULL,
  sequence TEXT,
  quality TEXT NOT NULL CHECK (quality IN ('accepted','rejected')),
  rejection_reason TEXT,
  inserted_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_nex_quotes_instrument_time ON nex_market_quotes(instrument, source_timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_nex_quotes_source_time ON nex_market_quotes(source, received_at DESC);

CREATE TABLE IF NOT EXISTS nex_paper_fills (
  fill_id TEXT PRIMARY KEY,
  intent_key TEXT NOT NULL UNIQUE,
  instrument TEXT NOT NULL,
  side TEXT NOT NULL CHECK (side IN ('buy','sell')),
  quantity REAL NOT NULL CHECK (quantity > 0),
  price REAL NOT NULL CHECK (price > 0),
  notional REAL NOT NULL CHECK (notional > 0),
  currency TEXT NOT NULL CHECK (length(currency) = 3),
  filled_at TEXT NOT NULL,
  mode TEXT NOT NULL CHECK (mode = 'SIMULATION_ONLY')
);
CREATE INDEX IF NOT EXISTS idx_nex_paper_fills_time ON nex_paper_fills(filled_at);
