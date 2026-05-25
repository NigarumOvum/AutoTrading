# Architecture Recommendation

## Recommended Stack

- Frontend: React with Next.js or Vite + React Router
- API and orchestration: NestJS
- Quant and AI services: Python with FastAPI
- Database: PostgreSQL
- Cache and queues: Redis
- Event transport: Redis Streams for MVP, Kafka only if throughput justifies it later
- Time-series and analytics: PostgreSQL first, ClickHouse later if scale demands it
- Infra: Docker Compose for local development, Kubernetes only after the system proves operational value

## Why This Split

NestJS is strong for modular APIs, auth, RBAC, workflows, and integration-heavy backend work. Python is the better fit for backtesting, model experimentation, numerical computing, feature engineering, and LLM-assisted evaluation. React gives the operator dashboard and configuration surface.

This split keeps the product practical:

- NestJS handles the control plane.
- Python handles the intelligence plane.
- React handles the operator plane.

## Logical Services

### 1. Web App

- Operator dashboard
- Strategy configuration UI
- Risk and alert management
- Audit and explainability views

### 2. API Gateway And Auth Service

- Authentication
- RBAC
- API session management
- Tenant or account scoping if needed later

### 3. Strategy Orchestrator

- Scheduling strategy runs
- Coordinating signal generation, validation, and execution
- Managing strategy state transitions

### 4. Market Data Service

- Exchange ingestion
- Historical import jobs
- Data normalization and storage

### 5. AI And Quant Service

- Prompt templates
- Feature generation
- Signal ranking
- Backtesting and validation
- Drift and anomaly detection

### 6. Risk Engine

- Pre-trade validation
- Portfolio checks
- Circuit breakers
- Exposure and drawdown enforcement

### 7. Execution Service

- Exchange adapters
- Order placement and reconciliation
- Retry and failure handling

### 8. Notification Service

- Email, Telegram, Discord, Slack, or webhook alerts
- Operational incident notifications

## Key Design Principle

AI can recommend. AI cannot directly execute.

The execution path should always be:

1. Strategy emits signal.
2. Risk engine validates signal and order proposal.
3. Execution policy checks approval mode.
4. Execution service places order.
5. Reconciliation confirms exchange state.
6. Audit log stores the full chain.

## Suggested MVP Deployment Model

- One monorepo
- `apps/web`: React frontend
- `apps/api`: NestJS backend
- `apps/ai-service`: FastAPI service
- `packages/shared`: shared schemas, DTOs, and event contracts
- `infra/`: Docker Compose, environment templates, observability config

## Data Model Domains

- Users and roles
- Exchanges and API credentials
- Assets and markets
- Strategies and versions
- Signals and explanations
- Risk policies and breaches
- Orders, fills, and reconciliations
- Portfolios and balances
- Alerts and incidents
- Backtests and evaluation reports

## External Integrations

- Exchange APIs: start with Binance, Coinbase Advanced, Kraken, or Bybit based on legal and regional fit
- LLM provider: OpenAI, Azure OpenAI, or local model depending cost and compliance constraints
- Notifications: Slack, Telegram, email, webhooks

## Recommendation On Asset Expansion

Do not start with stocks, forex, and crypto together. The market structure, broker integrations, trading hours, and compliance requirements diverge too much. Start with spot crypto. Add derivatives only after the risk engine and simulation environment are mature.