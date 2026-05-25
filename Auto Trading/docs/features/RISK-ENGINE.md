# Feature Spec: Deterministic Risk Engine

## Goal

Enforce hard trade and portfolio constraints before any execution path is allowed to proceed.

## Scope

- In scope: position sizing, daily drawdown checks, exposure caps, kill switch, environment validation
- Out of scope: discretionary human overrides outside approved policy paths

## User Stories

- As an operator, I want risky orders blocked automatically and explained clearly.
- As a system, I want every execution intent to pass through the same deterministic validation path.

## Requirements

- Evaluate every order proposal against active policy.
- Block trades when the account is halted or daily drawdown is breached.
- Enforce per-asset and portfolio-level exposure caps.
- Emit machine-readable rejection reasons.
- Persist the policy snapshot used for every approval or rejection decision.

## Data Model Impact

- `risk_policies`
- `risk_decisions`
- `account_halts`

## API Impact

- `POST /risk/evaluate-order`
- `GET /risk/policies`
- `POST /risk/policies`
- `POST /risk/halt`

## UI Impact

- Risk policy editor
- Live halt control
- Rejection reason viewer

## Risk And Controls

- Risk: policy bugs allow forbidden orders
- Control: deny-by-default behavior and exhaustive rule tests
- Risk: nondeterministic AI output changes enforcement
- Control: AI input cannot alter final risk logic

## Acceptance Criteria

- Orders that breach configured limits are rejected consistently.
- Every decision stores a reproducible policy snapshot and outcome.
- Halt state blocks new execution attempts immediately.

## Test Plan

- Unit tests for each rule
- Property-based tests for boundary conditions
- Integration tests across signal to execution-precheck path

## Dependencies

- Portfolio state service
- Signal and order proposal schema

## Rollout Plan

- Enable in simulation first
- Then enforce in paper trading
- Then make it a mandatory precondition for live execution