# NexTradeFinX database commissioning

The SQL migration in `migrations/001_nextradefinx_core.sql` defines the initial PostgreSQL model for **paper-only** accounts, open positions, closed trade journals, risk events and strategy-validation evidence.

## Security contract

- The schema is not connected to an active database yet.
- Do not apply the migration until an IZAKHONO-controlled PostgreSQL service, private network path, verified identity bridge, backup/restore test and least-privilege runtime role exist.
- The application server must verify the user's identity token, then set `app.user_subject` transaction-locally for each database transaction.
- The database must not be directly exposed to anonymous browsers. Do not trust a client-supplied subject value.
- Run the runtime role without superuser or `BYPASSRLS`; keep schema ownership separate from the application role.
- Never store broker credentials or live-execution permissions in this schema.
- The database contains paper-trading records only. Live execution is a separate, disabled product capability.

## Required commissioning sequence

1. Provision the IZAKHONO-owned PostgreSQL service and private connectivity.
2. Establish the identity provider and a verified server-side subject mapping.
3. Create a non-owner runtime role with only required schema/table privileges.
4. Apply the migration through the controlled migration runner.
5. Test cross-user isolation, one-open-position uniqueness, daily risk-event recording, backup, restore and rollback.
6. Replace browser-local NexSim storage only after the server-side path passes these tests.

Until then, the dashboard correctly labels its practice journal as browser-local and non-synchronised.

## Least-privilege runtime grants

After creating a dedicated non-owner role in the private database, grant only the required access. Replace the role identifier below with the actual role created by IZAKHONO's provisioning process; do not use a superuser, schema owner or `BYPASSRLS` role.

```sql
GRANT USAGE ON SCHEMA nextradefinx TO nextradefinx_app;
GRANT SELECT, INSERT, UPDATE ON nextradefinx.paper_accounts TO nextradefinx_app;
GRANT SELECT, INSERT, UPDATE ON nextradefinx.paper_positions TO nextradefinx_app;
GRANT SELECT, INSERT ON nextradefinx.paper_trades TO nextradefinx_app;
GRANT SELECT, INSERT ON nextradefinx.risk_events TO nextradefinx_app;
GRANT SELECT, INSERT, UPDATE ON nextradefinx.predictions TO nextradefinx_app;
GRANT SELECT, INSERT ON nextradefinx.strategy_validation_runs TO nextradefinx_app;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA nextradefinx TO nextradefinx_app;
```

The migration uses UUID primary keys and does not require sequence grants; the sequence grant above is harmless if no sequences exist. The runtime must set the verified subject with `SET LOCAL app.user_subject = '...'` inside the same transaction as each query. Clear the setting automatically at transaction end. Verify RLS isolation using two unrelated test identities before allowing any customer data.
