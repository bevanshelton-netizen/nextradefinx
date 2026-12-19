# NexData ingestion and durable records

## Added modules
- `lib/storage/d1-store.ts`: append-only audit event and quote persistence using a small D1-compatible interface. Unique primary keys make retries idempotent.
- `lib/market-data/ingestion.ts`: normalises provider payloads, applies quote-quality checks and marks rejected records with reasons.
- `db/migrations/0001_nextradefinx_core.sql`: SQLite/D1-compatible tables for audit events, market quotes and simulation fills.

## Ownership and activation
The code is storage-adapter-compatible, not proof that an IZAKHONO-owned database exists or is connected. No schema has been applied and no credentials have been configured. Provision and verify the owned database first; only then bind it to the runtime. External D1-compatible services are not silently treated as IZAKHONO-owned.

## Data governance
Store source, source timestamp, receive timestamp, quality decision and rejection reason. Confirm vendor rights, exchange licensing, redistribution permissions, retention requirements and rate limits before ingestion of real market feeds. Never store API keys in these tables. Audit payloads are bounded to 64 KB and JSON-validated.

## Current limitations
- No provider adapter or live polling worker is connected.
- No database migration has been applied.
- No transactional portfolio snapshot/replay endpoint is implemented.
- Quote retention, encryption-at-rest, access control, backup/restore and deletion policy require deployment-specific verification.
- This code does not enable live trading.
