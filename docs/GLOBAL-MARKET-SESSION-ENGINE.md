# NexTradeFinX Global Market Session Engine

## Objective

Provide a single, timezone-correct session view across supported global venues while keeping market status separate from quote freshness and broker execution permission.

## Current implementation scope

- Server-side provider adapter for MarketCalendars.com REST API v2.
- One provider request returns statuses for all covered venues.
- Normalisation into a small internal schema.
- Initial directory includes JSE, NYSE, Nasdaq, TSX, B3, LSE, Xetra, Euronext Paris, HKEX, Tokyo Stock Exchange and CME Equity Futures. Only venues actually returned by the provider are displayed; absence means unconfirmed coverage, not closed.
- Session board displays regular, pre-market, break, after-hours, closed and unknown phases.
- Provider timestamps and venue IANA timezone are retained.
- API key is server-only in MARKETCALENDARS_KEY; never put it in browser code or source control.
- API and UI fail closed: missing or invalid feed never implies a market is open.
- Provider responses are cached for five minutes; manual refresh is available.

## Provider assessment

MarketCalendars.com documents GET /api/v2/status as a one-request status response for all markets. Its documentation says its data is derived from pandas_market_calendars and notes that critical dates should be checked against the exchange. Its first 1,000 requests are advertised as free, but account creation, terms, permitted redistribution and coverage must be checked before production use.

Official documentation:
- https://marketcalendars.com/docs/api
- https://marketcalendars.com/docs/api/list-status
- https://marketcalendars.com/docs/api/quick-start

This adapter is provisional. No account has been created, no key has been issued, no paid plan has been selected and no provider agreement has been accepted.

## Important distinctions

1. Session status is not market data. A market can be open while a quote feed is delayed, stale or unavailable.
2. A session calendar is not broker connectivity. A market can be open while the user's broker cannot accept orders.
3. A venue schedule is not a legal permission. Jurisdiction, product, account, client and broker controls remain separate.
4. A global platform can operate 24/7 even though individual exchanges do not.
5. Crypto venue status requires its own venue-specific availability and maintenance feed; do not infer it from equity calendars.
6. FX is decentralised/OTC. A single exchange calendar must not be used as a definitive FX tradability source.

## Next stages

- Verify provider coverage for JSE and the desired African venues.
- Review provider licence and redistribution terms.
- Add exchange-primary-source overrides for critical schedules and exceptional closures.
- Add distinct market-data freshness status for each instrument/feed.
- Add venue-specific FX and crypto availability adapters.
- Add region, asset-class and instrument metadata.
- Integrate this service into a monitored IZAKHONO-owned runtime after NODE01 is reachable and accepted.
- Add tests for DST transitions, overnight futures sessions, early closes, holidays, null next-open values and stale timestamps.
- Keep order routing disabled until broker, jurisdiction and risk gates pass.

## Deployment status

This branch contains an implementation candidate only. It has not been built, tested, deployed or connected to a live provider. Production credentials and provider approval remain outstanding.
