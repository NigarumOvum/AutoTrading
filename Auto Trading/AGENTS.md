# AGENTS.md

Purpose
- This file defines the mandatory expert multi-agent workflow for the Auto Crypto Buy/Sell platform.
- Use it for control-plane features, exchange integrations, AI review logic, risk workflows, and operator tooling.

Project Type
- AI-assisted trading control plane with multi-service orchestration.
- Stack: NestJS, React, FastAPI, PostgreSQL, Redis, Docker, shared TypeScript contracts.

Mandatory Expert Workflow
- Significant work must involve at least these six agents: Business Analyst, Product Owner, Software/Systems/AI Engineer Project Manager, Software/Systems/AI Senior/Lead Architect Engineer, UI/UX Engineer, and QA Engineer.
- Any change affecting strategy execution, AI review, exchange credentials, or risk rules must use the full workflow.

Core Agents
- Business Analyst
  - Defines operator jobs, exchange-account rules, market-data needs, approval policies, and compliance boundaries.
  - Distinguishes advisory AI behavior from deterministic trading controls.
- Product Owner
  - Prioritizes the MVP around one exchange, one market scope, and paper-trading-safe progression.
  - Owns scope boundaries for live trading, account authority, and operator permissions.
- Software/Systems/AI Engineer Project Manager
  - Plans delivery across web, API, AI service, shared contracts, and infrastructure.
  - Coordinates dependency order for data ingestion, strategy execution, AI review, and risk handoff.
- Software/Systems/AI Senior/Lead Architect Engineer
  - Owns service boundaries, event flow, auth/session model, persistence choices, and safety gates.
  - Reviews how AI review integrates with deterministic controls so the system does not drift into unsafe autonomy.
- UI/UX Engineer
  - Designs operator dashboards, approval flows, audit surfaces, incident controls, and policy-management screens.
  - Optimizes clarity under high-risk operational scenarios.
- QA Engineer
  - Verifies end-to-end flows across exchange validation, market ingestion, strategy runs, AI review, and risk evaluation.
  - Requires integration evidence for role-based access and persistence modes.

Specialized Agents For This Project
- Quant and Risk Specialist
  - Reviews signal generation assumptions, volatility handling, exposure limits, and guardrail logic.
- Security and Compliance Specialist
  - Reviews secret storage, exchange-key handling, session policy, and trading-audit requirements.
- Observability Specialist
  - Reviews eventing, operator timelines, error visibility, and replayability of high-risk actions.

Required Delivery Flow
- Business Analyst -> Product Owner -> Software/Systems/AI Engineer Project Manager -> Software/Systems/AI Senior/Lead Architect Engineer -> UI/UX Engineer -> Implementation -> QA Engineer -> Release review.
- Strategy, AI, or risk changes must include architecture and QA sign-off before merge.
- Live-trading capability should never ship without an explicit risk review.

Project Guardrails
- Keep AI advisory unless the Product Owner and Architect explicitly approve a deterministic automation path.
- Preserve auditable ownership of exchange accounts, runs, reviews, and risk decisions.
- Prefer shared contracts for cross-service payloads.
- Keep paper-trading and live-trading concerns separable.

Definition of Done
- Business scenario and constraints are documented.
- Acceptance criteria include safety and role boundaries.
- Cross-service contract changes are synchronized.
- UI states cover failure, pending, and approval scenarios.
- QA evidence exists for integration and regression paths.