# NexSim and NexMonitor — development modules

## NexSim
NexSim joins quote-quality checks, deterministic paper risk evaluation and the simulation-only ledger. It refuses mismatched instruments/currencies, invalid or stale quotes, future/invalid intent timestamps, invalid quantities and risk-policy rejections. Buy simulations use ask; sell simulations use bid. No broker or exchange order API is called.

## NexMonitor
NexMonitor evaluates heartbeat age, consecutive failures, queue depth and recent error signals. It is a pure health evaluator; a scheduler, persistent metrics store, alert delivery and always-on runtime are not included yet.

## Safety and limitations
- Simulation results are explicitly labelled SIMULATION_ONLY.
- The paper ledger is in-memory and not transactionally durable.
- No production monitoring/alerting or uptime guarantee.
- Risk policy must be explicitly configured; the default paper risk policy keeps its kill switch on.
- No real-money order placement exists in these modules.

## Validation status
Source files committed and re-fetched from the development branch. No compiler, automated test suite or runtime test has been executed in this environment.
