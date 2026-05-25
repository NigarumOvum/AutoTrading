# Delivery Plan

## Phase 0: Specification Lock

- Confirm target users, geography, and legal posture.
- Confirm exchange scope and whether MVP is paper trading only.
- Confirm strategy style: rules, ML, or hybrid.
- Define risk policy defaults.
- Approve stack and hosting constraints.

## Phase 1: Foundation

- Create monorepo structure.
- Set up auth, RBAC, environment management, and secrets handling.
- Build market data ingestion and storage.
- Define shared schemas for signals, orders, and audit events.

## Phase 2: Simulation First

- Build backtesting engine.
- Add paper trading mode.
- Implement baseline strategies and evaluation dashboards.
- Add prompt versioning and structured AI outputs.

## Phase 3: Risk And Execution

- Implement pre-trade risk engine.
- Build one exchange adapter.
- Add reconciliation and incident alerts.
- Add operator kill switches and approval workflows.

## Phase 4: Live Trading Pilot

- Run shadow mode.
- Compare live market decisions versus paper decisions.
- Enable low-capital live trading behind strict limits.
- Review incidents and refine controls.

## Phase 5: Expansion

- Multi-exchange routing
- Advanced analytics
- Additional asset classes if justified
- Strategy marketplace or multi-user support if needed

## Definition Of Done For Implementation Start

- Open questions are resolved or converted into explicit assumptions.
- MVP scope is frozen.
- Core risk constraints are approved.
- Exchange and environment choices are approved.