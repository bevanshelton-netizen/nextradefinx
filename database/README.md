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
