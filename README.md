# NexTradeFinX

**NexTradeFinX** is IZAKHONO's multilingual financial-market education, market-intelligence and paper-trading product. **NexAI** is its AI intelligence engine.

## Product modules

- **NexAI** — multilingual financial education and general market-intelligence assistant. Inference uses only the IZAKHONO-owned Ollama-compatible runtime. If that runtime is unavailable, NexAI returns a controlled 503; prompts are not sent to an external AI provider. It must not invent live prices, news or portfolio facts.
- **Market Lab** — market displays through TradingView widgets, plus the Strategy Research Lab for local OHLC CSV import and chronological in-sample/out-of-sample testing. Availability, exchange licensing and delays vary; widgets are not a guaranteed executable quote feed.
- **NexLearn** — four self-study courses: Market Foundations, Risk Management, Trading Psychology and Seasoned Campaigners.
- **NexSim** — manual-price paper trading with virtual capital, directional stop/target and outcome validation, a 0.25% per-trade planned-risk ceiling, a 2% daily loss gate and a browser-local journal with validated JSON backup import/export.
- **Prediction Ledger** — browser-local manual recording and review of directional market views. It does not generate signals or automatically verify outcomes.
- **NexRisk** — risk-first controls embedded in the practice workflow.
- **Strategy Research Lab** — runs the existing EMA/ATR paper strategy against user-supplied OHLC candles, with separate 70% in-sample and 30% out-of-sample metrics. It is historical research only and does not submit orders.

## IZAKHONO-owned runtime\n\nThe application is configured for portable Next.js standalone output and standard Node.js hosting. It has no Vercel deployment or AI Gateway dependency. Use the owned deployment scripts under `ops/` and `scripts/` only after the separate NODE01 runtime binding, secrets, model service, database, backup and ingress checks have been verified.\n\n## Local development

Requirements: Node.js 22.x.

```bash
npm install
npm test
npm run dev
```

Production build:

```bash
npm run build
npm start
```

## Data and execution boundaries

- NexSim and Prediction Ledger records currently live in browser local storage. They are editable, can be cleared, are not tamper-proof, and are not server accounts or cross-device records. Export JSON backups regularly; imported backups are validated before use.
- The PostgreSQL model in `database/migrations/001_nextradefinx_core.sql` is staged only. It has not been applied to a database.
- The AI request limiter is best-effort per runtime. A shared edge or database limiter is required before customer-grade abuse protection.
- The owned AI adapter requires `IZAKHONO_LOCAL_MODEL_URL` and `NEXAI_MODEL` (or `IZAKHONO_LOCAL_MODEL`), with non-loopback hosts explicitly allowlisted in `IZAKHONO_MODEL_TRUSTED_HOSTS`. No inference endpoint is assumed to be connected until runtime verification succeeds. See [NexAI owned-runtime commissioning](docs/NEXAI-OWNED-RUNTIME-COMMISSIONING.md).
- Real-money broker execution is disabled. No broker credentials or live trading keys belong in source control.
- Never describe simulated performance as proof of future returns. No profit or income is guaranteed.

## Release and security hold

The repository is currently public and remains under the security hold recorded in `SECURITY-HOLD.md`. Confirm repository visibility as Private before adding any production seed, customer data or credentials. This repository contains no production secrets.

Before customer launch, commission and verify the IZAKHONO-owned runtime, private database, verified identity bridge, shared request throttling, backups and restore, legal/compliance review, market-data permissions and rollback process. Do not label the product production-live until those gates have evidence.

## Capital-preservation policy

See `NEXTRADEFINX-CAPITAL-PRESERVATION-PROTOCOL.md`. Essential household funds, borrowed money, creditor-payment funds and business operating cash must never be used for trading.
