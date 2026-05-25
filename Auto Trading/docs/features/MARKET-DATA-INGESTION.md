# Feature Spec: Market Data Ingestion

## Goal

Create a normalized stream of historical and near-real-time market data that powers backtesting, paper trading, and signal generation.

## Scope

- In scope: candles, trades, ticker snapshots, and exchange metadata for one crypto exchange
- Out of scope: multi-exchange smart routing

## User Stories

- As an operator, I want to select markets and ingest historical data for simulation.
- As a strategy engine, I want normalized data so signals do not depend on exchange-specific formats.

## Requirements

- Import historical candles for configured symbols and intervals.
- Support resumable ingestion jobs.
- Normalize timestamps, symbols, intervals, and source metadata.
- Detect stale or missing feeds and emit alerts.

## Data Model Impact

- `markets`
- `market_candles`
- `market_trades`
- `ingestion_jobs`

## API Impact

- `POST /markets/sync`
- `POST /ingestion-jobs`
- `GET /markets`
- `GET /ingestion-jobs/:id`

## UI Impact

- Market selector
- Ingestion status panel
- Feed health indicator

## Risk And Controls

- Risk: partial or duplicated candle history
- Control: idempotent upserts and source checksums where possible
- Risk: stale data drives bad signals
- Control: freshness thresholds and service alerts

## Acceptance Criteria

- Historical ingestion can load at least one configured symbol set successfully.
- Normalized records are queryable by market and interval.
- Stale feed conditions are visible operationally.

## Test Plan

- Parser tests for source payloads
- Integration tests for historical sync jobs
- Failure tests for retries and partial recovery

## Dependencies

- Exchange market-data adapter
- PostgreSQL storage model

## Rollout Plan

- Historical sync first
- Then scheduled polling or stream-based updates