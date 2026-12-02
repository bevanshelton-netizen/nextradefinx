# NexTradeFinX — NexBacktest and NexPortfolio

## NexPortfolio

Calculates portfolio performance from a time-ordered equity curve and closed-trade ledger. Metrics include net P&L, total return, peak-to-trough maximum drawdown, win rate, profit factor, average trade P&L, best/worst trade, annualised volatility and a zero-risk-free-rate Sharpe estimate.

Input data must be reconciled and include cash, marked positions, fees and currency conversion as appropriate. The current analytics module does not fetch prices, calculate FX conversion, or validate whether supplied equity points are economically complete.

## NexBacktest

Initial research-only long-only moving-average crossover simulator. Signals use completed closing bars; a decision made after bar close executes no earlier than the next bar open. Configurable allocation, fees and slippage are included. Remaining positions are closed at the final bar close with costs.

## Deliberate limitations

- Single instrument per run; long-only; no leverage, shorting, margin or derivatives.
- No broker connection and no order submission.
- No intrabar stop/limit execution, partial fills, queue position or market impact model.
- No dividends, splits, delistings, funding, borrow costs, taxes or FX conversion.
- No guarantee of data survivorship-bias or look-ahead-free provenance beyond the bar ordering and signal timing checks.
- Sharpe estimate assumes the caller chooses an appropriate period frequency and uses a zero risk-free rate.
- A backtest is not a live performance claim or investment recommendation.

## Next engineering requirements

1. Unit and property tests for flat, rising, falling, volatile, missing, duplicated and malformed data.
2. Walk-forward and out-of-sample evaluation; parameter-sensitivity and overfitting reports.
3. Multi-currency portfolio accounting and instrument metadata.
4. Corporate actions and dividend-adjusted price support.
5. Benchmark comparison and risk-free-rate configuration.
6. Persistent, append-only, reproducible run records including dataset hashes, engine version, parameters and timestamp.
7. Independent code and quantitative review before any external performance claims.
