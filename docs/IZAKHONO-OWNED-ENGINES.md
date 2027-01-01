# NexTradeFinX — IZAKHONO-Owned Core Engines

## Engineering objective

Own the core decision-support and simulation technology. External providers may supply market connectivity, broker access, hosting primitives or licensed data; they do not own NexTradeFinX strategy logic, risk policy, ledger semantics or orchestration.

## Implemented as development modules

- Quote/data-quality engine: validates positive bid/ask, timestamps, stale data, crossed quotes and spread thresholds.
- Risk engine: deterministic paper-intent checks for per-trade risk, daily loss, aggregate open risk, notional allocation, cash, short-selling and leverage constraints.
- Paper ledger: idempotent simulated fills, cash and position updates, with explicit SIMULATION_ONLY labels.
- Research strategy engine: sample moving-average comparison; produces research-only signals and can never submit orders.
- Readiness orchestrator: records blockers for market data, sessions, broker approval, jurisdiction, risk, emergency stop, persistent audit and human authorisation. Live execution is hard-disabled.

## Safety defaults

- The paper risk policy defaults to kill switch ON.
- Short selling and leverage are disabled.
- Research signals are not investment advice or orders.
- No broker SDK, order endpoint or live execution implementation is included.
- No external funds are accepted or managed.
- No real trading is enabled.

## Important engineering limitations

These are foundational pure TypeScript modules, not a production trading stack. They have not been compiled, tested, independently reviewed or deployed in this environment. They do not yet include durable database transactions, concurrency-safe idempotency, portfolio mark-to-market, fees, slippage, corporate actions, FX conversion, exchange calendars, broker reconciliation, secrets management or observability.

Before use, add unit/property tests, persistent append-only audit storage, transactional locking, replay/reconciliation, market-specific instrument metadata, validated price feeds and external security review.

## Operating model

Run market-data ingestion, session monitoring, research signals, risk checks and paper simulations as separately supervised workers. Each worker requires health checks, bounded retries, backpressure, dead-letter handling, rate limits, audit events and a global kill switch. Never infer 24/7 operation from code presence; runtime availability must be demonstrated by monitored deployment.
