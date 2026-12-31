-- NexTradeFinX paper-trading data model.
-- This migration is intentionally staged, not applied. Do not run it until an
-- IZAKHONO-controlled PostgreSQL runtime, verified identity bridge, backup and
-- restore procedure, and least-privilege application role are commissioned.

BEGIN;

CREATE SCHEMA IF NOT EXISTS nextradefinx;

CREATE OR REPLACE FUNCTION nextradefinx.current_user_subject()
RETURNS text
LANGUAGE sql
STABLE
AS $$
  SELECT NULLIF(current_setting('app.user_subject', true), '')
$$;

CREATE TABLE IF NOT EXISTS nextradefinx.paper_accounts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_subject text NOT NULL,
  account_name text NOT NULL DEFAULT 'Practice Account',
  currency char(3) NOT NULL DEFAULT 'ZAR',
  starting_equity numeric(20, 6) NOT NULL CHECK (starting_equity > 0),
  equity numeric(20, 6) NOT NULL CHECK (equity >= 0),
  peak_equity numeric(20, 6) NOT NULL CHECK (peak_equity >= starting_equity),
  daily_start_equity numeric(20, 6) NOT NULL CHECK (daily_start_equity > 0),
  daily_reset_at date NOT NULL DEFAULT CURRENT_DATE,
  daily_pnl numeric(20, 6) NOT NULL DEFAULT 0,
  daily_loss_limit_pct numeric(6, 4) NOT NULL DEFAULT 2 CHECK (daily_loss_limit_pct > 0 AND daily_loss_limit_pct <= 2),
  max_trade_risk_pct numeric(6, 4) NOT NULL DEFAULT 0.25 CHECK (max_trade_risk_pct > 0 AND max_trade_risk_pct <= 0.25),
  max_drawdown_pct numeric(9, 4) NOT NULL DEFAULT 0 CHECK (max_drawdown_pct >= 0),
  account_mode text NOT NULL DEFAULT 'PAPER' CHECK (account_mode = 'PAPER'),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (owner_subject, account_name)
);

CREATE TABLE IF NOT EXISTS nextradefinx.paper_positions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES nextradefinx.paper_accounts(id) ON DELETE CASCADE,
  instrument text NOT NULL,
  side text NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  entry_price numeric(20, 8) NOT NULL CHECK (entry_price > 0),
  stop_price numeric(20, 8) NOT NULL CHECK (stop_price > 0),
  target_price numeric(20, 8) NOT NULL CHECK (target_price > 0),
  units numeric(24, 10) NOT NULL CHECK (units > 0),
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'CLOSED', 'CANCELLED')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  CHECK (
    (side = 'LONG' AND stop_price < entry_price AND target_price > entry_price) OR
    (side = 'SHORT' AND target_price < entry_price AND stop_price > entry_price)
  ),
  CHECK ((status = 'OPEN' AND closed_at IS NULL) OR (status <> 'OPEN' AND closed_at IS NOT NULL))
);

CREATE UNIQUE INDEX IF NOT EXISTS paper_positions_one_open_per_account
  ON nextradefinx.paper_positions(account_id)
  WHERE status = 'OPEN';

CREATE TABLE IF NOT EXISTS nextradefinx.paper_trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES nextradefinx.paper_accounts(id) ON DELETE CASCADE,
  position_id uuid REFERENCES nextradefinx.paper_positions(id) ON DELETE SET NULL,
  instrument text NOT NULL,
  side text NOT NULL CHECK (side IN ('LONG', 'SHORT')),
  entry_price numeric(20, 8) NOT NULL CHECK (entry_price > 0),
  exit_price numeric(20, 8) NOT NULL CHECK (exit_price > 0),
  units numeric(24, 10) NOT NULL CHECK (units > 0),
  stop_price numeric(20, 8) CHECK (stop_price IS NULL OR stop_price > 0),
  target_price numeric(20, 8) CHECK (target_price IS NULL OR target_price > 0),
  realised_pnl numeric(20, 6) NOT NULL,
  exit_reason text NOT NULL CHECK (exit_reason IN ('TARGET', 'STOP', 'MANUAL', 'END_OF_TEST')),
  self_assessed_confidence numeric(6, 5) CHECK (self_assessed_confidence BETWEEN 0 AND 1),
  max_adverse_excursion numeric(20, 6),
  max_favourable_excursion numeric(20, 6),
  drawdown_impact numeric(20, 6),
  thesis text,
  opened_at timestamptz NOT NULL,
  closed_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (closed_at >= opened_at)
);

CREATE INDEX IF NOT EXISTS paper_trades_account_closed_idx
  ON nextradefinx.paper_trades(account_id, closed_at DESC);

CREATE TABLE IF NOT EXISTS nextradefinx.risk_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  account_id uuid NOT NULL REFERENCES nextradefinx.paper_accounts(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN (
    'TRADE_RISK_REJECTED', 'DAILY_LOSS_LIMIT', 'MAX_DRAWDOWN_LIMIT',
    'POSITION_LIMIT', 'STRATEGY_DISABLED', 'EMERGENCY_STOP'
  )),
  threshold_value numeric(20, 6),
  observed_value numeric(20, 6),
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS risk_events_account_time_idx
  ON nextradefinx.risk_events(account_id, occurred_at DESC);

CREATE TABLE IF NOT EXISTS nextradefinx.predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_subject text NOT NULL,
  instrument text NOT NULL,
  side text NOT NULL CHECK (side IN ('BULLISH', 'BEARISH', 'NEUTRAL')),
  thesis text NOT NULL CHECK (length(thesis) BETWEEN 8 AND 500),
  reference_price numeric(20, 8) NOT NULL CHECK (reference_price > 0),
  target_price numeric(20, 8) CHECK (target_price IS NULL OR target_price > 0),
  invalidation_price numeric(20, 8) CHECK (invalidation_price IS NULL OR invalidation_price > 0),
  self_assessed_confidence numeric(6, 5) CHECK (self_assessed_confidence BETWEEN 0 AND 1),
  horizon text NOT NULL,
  status text NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN', 'TARGET_REACHED', 'INVALIDATED', 'EXPIRED')),
  created_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  resolution_price numeric(20, 8) CHECK (resolution_price IS NULL OR resolution_price > 0),
  resolution_notes text NOT NULL DEFAULT '' CHECK (length(resolution_notes) <= 500),
  CHECK ((status = 'OPEN' AND resolved_at IS NULL) OR (status <> 'OPEN' AND resolved_at IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS predictions_owner_created_idx
  ON nextradefinx.predictions(owner_subject, created_at DESC);

CREATE TABLE IF NOT EXISTS nextradefinx.strategy_validation_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_subject text NOT NULL,
  strategy_key text NOT NULL,
  instrument text NOT NULL,
  data_start timestamptz NOT NULL,
  data_end timestamptz NOT NULL,
  bar_count integer NOT NULL CHECK (bar_count >= 100),
  in_sample_metrics jsonb NOT NULL,
  out_of_sample_metrics jsonb NOT NULL,
  assumptions jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (data_end > data_start)
);

-- Default deny: the backend must verify identity and set the transaction-local
-- app.user_subject before accessing any user-owned row. Never expose this schema
-- to anonymous clients or permit untrusted users to connect directly to Postgres.
DO $$
DECLARE
  table_name text;
BEGIN
  FOREACH table_name IN ARRAY ARRAY[
    'paper_accounts', 'paper_positions', 'paper_trades', 'risk_events', 'predictions',
    'strategy_validation_runs'
  ] LOOP
    EXECUTE format('ALTER TABLE nextradefinx.%I ENABLE ROW LEVEL SECURITY', table_name);
    EXECUTE format('ALTER TABLE nextradefinx.%I FORCE ROW LEVEL SECURITY', table_name);
  END LOOP;
END
$$;

CREATE POLICY paper_accounts_owner_policy ON nextradefinx.paper_accounts
  USING (owner_subject = nextradefinx.current_user_subject())
  WITH CHECK (owner_subject = nextradefinx.current_user_subject());

CREATE POLICY paper_positions_owner_policy ON nextradefinx.paper_positions
  USING (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ));

CREATE POLICY paper_trades_owner_policy ON nextradefinx.paper_trades
  USING (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ));

CREATE POLICY risk_events_owner_policy ON nextradefinx.risk_events
  USING (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM nextradefinx.paper_accounts a
    WHERE a.id = account_id AND a.owner_subject = nextradefinx.current_user_subject()
  ));

CREATE POLICY predictions_owner_policy ON nextradefinx.predictions
  USING (owner_subject = nextradefinx.current_user_subject())
  WITH CHECK (owner_subject = nextradefinx.current_user_subject());

CREATE POLICY validation_runs_owner_policy ON nextradefinx.strategy_validation_runs
  USING (owner_subject = nextradefinx.current_user_subject())
  WITH CHECK (owner_subject = nextradefinx.current_user_subject());

COMMIT;
