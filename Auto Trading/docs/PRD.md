# Product Requirements Document

## 1. Problem Statement

Retail and semi-professional traders struggle to execute consistent, risk-aware trading workflows across multiple exchanges and market conditions. Manual trading is slow, emotionally biased, and difficult to audit. Existing bots often lack explainability, guardrails, or a clean separation between AI suggestions and hard execution controls.

## 2. Product Vision

Build an AI-assisted trading platform that can analyze market data, generate and rank trade ideas, simulate strategies, and execute trades under strict risk controls. The product should support crypto first and expand to other asset classes only after the risk, compliance, and adapter model is proven.

## 3. Product Goals

- Enable configurable automated trading workflows.
- Combine quantitative signals with AI-assisted reasoning and summarization.
- Enforce strict risk management at portfolio, strategy, and trade levels.
- Provide full observability, explainability, and audit trails.
- Support progressive rollout from backtesting to paper trading to live execution.

## 4. Non-Goals For MVP

- Guaranteeing profit or outperforming the market under all conditions.
- Supporting every broker or exchange on day one.
- High-frequency trading or latency-sensitive market making.
- Fully autonomous live trading without operator controls.
- Multi-asset support beyond crypto before crypto workflows are stable.

## 5. Primary Users

- Solo trader who wants automation with strong oversight.
- Small trading team that needs auditability and role separation.
- Strategy operator who tunes prompts, rules, and risk parameters.

## 6. Core User Stories

- As an operator, I want to configure strategies, exchanges, and risk rules from a dashboard.
- As an operator, I want to run backtests and paper trading before enabling live execution.
- As an operator, I want every order to have a machine-readable rationale and risk snapshot.
- As an operator, I want to pause, override, or unwind strategies during incidents.
- As an operator, I want alerts when the system breaches limits, degrades, or acts outside expected behavior.

## 7. Functional Requirements

### 7.1 Market Data

- Ingest real-time and historical market data from supported exchanges.
- Normalize candles, trades, order books, funding, open interest, and news sentiment when available.
- Store raw and derived features for backtesting and model evaluation.

### 7.2 Strategy Engine

- Support rule-based, ML-based, and hybrid strategies.
- Allow strategies to emit `buy`, `sell`, `hold`, `reduce`, or `exit` intents with confidence scores.
- Version strategy configurations and prompt templates.
- Support feature engineering, walk-forward tests, and parameter sweeps.

### 7.3 AI Layer

- Summarize market state and detected anomalies.
- Rank candidate trades using structured prompts and model outputs.
- Produce explanations in structured JSON, not free-form text only.
- Never bypass hard risk rules or execution policy.

### 7.4 Risk Engine

- Enforce max position size, max leverage, daily loss limit, asset exposure caps, and strategy kill switches.
- Validate orders before execution.
- Trigger circuit breakers on volatility spikes, model drift, abnormal spread, or data outages.

### 7.5 Execution Layer

- Place, amend, and cancel orders through exchange adapters.
- Support retries, idempotency keys, and reconciliation jobs.
- Maintain order state and portfolio state even across exchange/API failures.

### 7.6 Backtesting And Simulation

- Replay historical data and compare strategy variants.
- Measure PnL, drawdown, Sharpe-like metrics, hit rate, turnover, slippage assumptions, and tail-risk scenarios.
- Promote strategies only after passing validation thresholds.

### 7.7 Frontend

- Dashboard for portfolio state, positions, orders, signals, alerts, and system health.
- Strategy builder and configuration editor.
- Explainability panel showing why a signal was generated and why an order was or was not executed.
- Audit trail viewer.

### 7.8 Governance And Audit

- Immutable logs for decisions, prompts, model responses, and execution events.
- Role-based access control.
- Secret management and API key rotation.

## 8. Non-Functional Requirements

- High availability for ingestion, risk checks, and execution services.
- Deterministic behavior for rule-based controls.
- Strong observability: logs, traces, metrics, alerts.
- Secure secret storage and least-privilege API permissions.
- Clear separation between simulation and live environments.

## 9. Success Metrics

- Paper trading stability over a defined evaluation window.
- Order rejection rate below acceptable operational threshold.
- Zero risk-limit bypass incidents.
- Full audit coverage for all trades and state transitions.
- Live trading enabled only after passing agreed deployment gates.

## 10. Guardrails

- No profit claims in product copy or internal specs.
- No live trading by default.
- All AI outputs must be bounded by deterministic risk logic.
- Human approval should be configurable for high-risk actions.

## 11. Acceptance Criteria For MVP

- One exchange adapter is integrated end-to-end.
- Backtesting, paper trading, and live trading modes are separated.
- Risk engine blocks prohibited trades consistently.
- Frontend shows signals, positions, orders, and rationale.
- System can be paused globally and per strategy.

## 12. Assumptions

- MVP targets spot crypto before derivatives.
- Initial geography and compliance scope are still undecided.
- AI is used as an augmentation and ranking layer, not the final authority.