# Auto Crypto Buy/Sell

Monorepo for an AI-assisted crypto trading control plane with a React dashboard, NestJS backend, and FastAPI review service.

## Current Status

This repository is no longer just a scaffold. It already contains a working first vertical slice with:

- authenticated control-plane roles for `admin`, `operator`, and `viewer`
- exchange-account management with Binance-specific credential validation
- market-data ingestion and candle persistence
- strategy-run orchestration that consumes stored candles
- a FastAPI-backed signal-review service using configurable heuristic review rules
- deterministic risk evaluation downstream of AI review
- optional PostgreSQL persistence and optional Redis event publication
- a React operator dashboard backed by shared contracts

The current implementation is still best described as an operator-facing MVP foundation. It proves the end-to-end workflow, but it is not yet a production-grade trading system.

## Repository Layout

- `apps/web`: React dashboard for authenticated operators
- `apps/api`: NestJS control plane and domain modules
- `apps/ai-service`: FastAPI service for policy-driven signal review
- `packages/shared`: shared contracts and build artifacts for cross-service consistency
- `infra/docker`: local PostgreSQL and Redis infrastructure
- `docs/`: PRD, architecture, scope, risks, roadmap, and feature specs

## Product Positioning

This system should be treated as risk-constrained, AI-assisted trading software. It is designed to improve workflow discipline, visibility, and signal triage, not to promise profit. Human oversight, hard limits, and auditability remain central design constraints.

## Implemented Flow

At a high level, the current flow is:

1. An authenticated operator configures exchange access.
2. The platform validates exchange credentials and ingests market data.
3. A strategy run evaluates stored candles and produces a candidate signal.
4. The signal is reviewed by the FastAPI AI service using configurable heuristics.
5. Approved signals continue into deterministic risk evaluation.
6. Results are stored and exposed through the dashboard and API.

## Local Development

### JavaScript services

1. Run `npm install` at the repository root.
2. Start infrastructure with `npm run infra:up` if you want PostgreSQL and Redis.
3. Run `npm run dev:api` to start the NestJS API.
4. Run `npm run dev:web` to start the React dashboard.
5. Run `npm run typecheck` to build and validate the TypeScript workspaces.

### Python AI service

1. Create a virtual environment in `apps/ai-service` or use a shared local environment.
2. Install the service package from `apps/ai-service`.
3. Run `uvicorn app.main:app --reload --port 8001`.

## Environment Notes

Copy `.env.example` to `.env` if you want local overrides.

Important variables:

- `PERSISTENCE_MODE=memory` for a lightweight local flow without infrastructure
- `PERSISTENCE_MODE=postgres` for database-backed repositories and sessions
- `DATABASE_URL` for PostgreSQL persistence
- `REDIS_URL` for optional event publication
- `AI_SERVICE_BASE_URL` to connect the NestJS API to the FastAPI review service
- `APP_ADMIN_EMAIL` and `APP_ADMIN_PASSWORD` to bootstrap the first admin user
- `APP_OPERATOR_EMAIL` and `APP_OPERATOR_PASSWORD` to bootstrap an operator user
- `APP_VIEWER_EMAIL` and `APP_VIEWER_PASSWORD` to bootstrap a read-only user
- `AUTH_COOKIE_SECURE` for HTTPS deployments
- AI policy variables for confidence and volatility thresholds

## Access Model

- `admin`: platform policy, halts, and privileged control-plane actions
- `operator`: exchange management, strategy execution, and operational workflows
- `viewer`: read-only access to authenticated dashboard views

Session handling is designed so the browser only receives an `HttpOnly` session cookie while sensitive auth state remains server-side.

## Validation

- `npm run test:integration` exercises the in-memory strategy, AI review, and risk flow.
- `npm run test:smoke:postgres` smoke-tests the PostgreSQL-backed flow against running services.

## Next Steps

1. Add paper-trading order simulation and portfolio accounting before expanding further into live execution.
2. Introduce hard risk controls such as max drawdown, exposure caps, cooldowns, and per-market kill switches.
3. Expand observability with audit trails, structured events, operator timelines, and decision explainability.
4. Add replayable backtesting and scenario testing so strategy changes can be evaluated before deployment.
5. Tighten operational readiness around secrets, exchange key rotation, failure recovery, and deployment topology.

## Suggestions

- Keep the MVP narrow: one exchange, spot crypto, paper trading first. The fastest way to stall this project is to broaden asset classes too early.
- Treat the AI service as advisory infrastructure, not autonomous authority. Deterministic risk controls should remain the final gate.
- Add a clear event model shared across API, dashboard, and future workers so auditability does not become an afterthought.
- Write one operator runbook covering exchange onboarding, strategy execution, failure handling, and halt procedures. This will expose missing product assumptions quickly.
- Plan for environment parity early. The current local flow is workable, but production-like staging will matter once persistence and live integrations become central.