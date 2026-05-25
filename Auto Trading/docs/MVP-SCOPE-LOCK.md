# MVP Scope Lock

## Objective

Deliver a buildable first release that can ingest market data, generate structured signals, simulate execution safely, and expose operational state through a dashboard.

## Included In MVP

- Crypto spot only
- One exchange adapter implemented end-to-end
- Cloud-first deployment with local development support
- Personal/private use operating model
- Rules-based strategies with AI-generated summaries and signal ranking
- Backtesting and paper trading modes
- Deterministic risk engine with daily drawdown cap, exposure limits, and kill switch
- Operator dashboard for portfolio, signals, orders, alerts, and health
- Audit logging for strategy decisions and order lifecycle events

## Explicitly Excluded From MVP

- Stocks and forex execution
- Derivatives and leveraged trading
- Simultaneous multi-exchange live launch
- Fully autonomous live trading on day one
- Social trading, subscriptions, or multi-tenant SaaS features
- Strategy marketplace

## Release Gates

### Gate 1: Simulation Ready

- Historical ingestion works for the chosen exchange
- At least one strategy can be replayed deterministically
- Signal schema and rationale payloads are versioned

### Gate 2: Paper Trading Ready

- Risk engine blocks disallowed orders
- Paper execution tracks balances, fills, and PnL correctly
- Alerts fire on drawdown and service-health failures

### Gate 3: Live Pilot Ready

- Exchange reconciliation is stable
- Emergency stop is tested
- Paper-trading metrics meet agreed thresholds
- Live capital is capped to a predefined low-risk amount

## Deferred Roadmap

- Additional exchanges via adapter pattern
- Stocks and forex adapters
- Derivatives after leverage-specific controls are implemented
- Higher autonomy after incident-free paper and pilot live windows