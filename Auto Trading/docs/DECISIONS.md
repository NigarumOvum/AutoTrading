# Current Decisions And Recommendations

## User-Stated Direction

- Asset scope ambition: crypto, stocks, and forex
- Execution ambition: fully automatic live trading
- Initial strategy style: rules-based with AI summaries
- Exchange preference: exchange-agnostic with as many exchanges as possible in MVP
- Deployment preference: cloud-first
- Initial usage model: personal/private use
- Legal region: Costa Rica
- Initial hard risk limit: max daily drawdown 3-5%

## Engineering Assessment

The requested end-state is feasible as a long-term roadmap, but it is too broad and high-risk for an MVP if the goal is a reliable, auditable system.

## Recommended MVP Constraint Set

- Start with crypto spot only
- Start with one exchange adapter end-to-end
- Run paper trading first
- Enable fully automatic live trading only after validation gates are met
- Keep architecture adapter-based so stocks and forex can be added later without rewriting the core platform

## Why Narrow The MVP

- Stocks, forex, and crypto have different market structures, trading sessions, broker APIs, and regulatory considerations.
- Fully autonomous live trading multiplies risk before the strategy, risk engine, and reconciliation workflows are proven.
- Exchange-agnostic design is good. Simultaneous multi-exchange launch is not a good MVP tradeoff.

## Decision Still Needed

- Initial capital range and portfolio size
- Whether leveraged products are in or out for MVP
- Whether autonomous execution requires any trade-size threshold approval rules