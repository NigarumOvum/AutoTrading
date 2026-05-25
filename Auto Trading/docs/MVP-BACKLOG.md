# MVP Backlog

## Priority 1

- Exchange credential management and secret handling
- Market data ingestion for one crypto exchange
- Portfolio, balances, and positions domain model
- Strategy configuration model and versioning
- Signal schema and structured rationale format
- Deterministic risk engine with portfolio limits and kill switch
- Paper trading execution simulator
- Operator dashboard for signals, orders, and portfolio state

## Priority 2

- Backtesting engine with evaluation reports
- Alerting via email or Telegram
- Prompt registry and model configuration management
- Audit trail viewer with filters
- Reconciliation job for order and balance consistency

## Priority 3

- Live trading adapter enablement
- Multi-exchange adapter framework hardening
- News and sentiment enrichment
- Strategy performance comparison dashboard
- Approval workflows for high-risk orders

## Gate Before Live Trading

- Paper trading results meet agreed thresholds
- No unresolved critical risk-engine defects
- Exchange reconciliation is stable
- Observability and incident alerting are active
- Emergency stop path is validated