import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { Pool } from 'pg';
import type {
  AccountHalt,
  ExchangeAccount,
  IngestionJob,
  MarketCandle,
  RiskDecision,
  RiskPolicy,
  StrategyRun,
  StoredSignalReview,
} from '@auto-trader/shared';
import { AppConfigService } from './config.service';

type MemoryStore = {
  exchangeAccounts: ExchangeAccount[];
  ingestionJobs: IngestionJob[];
  marketCandles: MarketCandle[];
  riskPolicies: RiskPolicy[];
  accountHalts: AccountHalt[];
  riskDecisions: RiskDecision[];
  signalReviews: StoredSignalReview[];
  strategyRuns: StrategyRun[];
  secretStore: Record<string, { apiKey: string; apiSecret: string }>;
};

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool?: Pool;
  private schemaPromise?: Promise<void>;
  private readonly memoryStore: MemoryStore = {
    exchangeAccounts: [],
    ingestionJobs: [],
    marketCandles: [],
    riskPolicies: [
      {
        id: 'default-risk-policy',
        name: 'Default bootstrap policy',
        maxDailyDrawdownPercent: 5,
        maxPositionExposurePercent: 25,
        maxOpenPositions: 5,
        tradingEnabled: true,
        createdAt: new Date().toISOString(),
      },
    ],
    accountHalts: [],
    riskDecisions: [],
    signalReviews: [],
    strategyRuns: [],
    secretStore: {},
  };

  constructor(private readonly config: AppConfigService) {}

  get mode() {
    return this.config.persistenceMode;
  }

  getMemoryStore(): MemoryStore {
    return this.memoryStore;
  }

  async query<T>(text: string, params: unknown[] = []): Promise<T[]> {
    if (this.mode !== 'postgres') {
      throw new Error('PostgreSQL mode is not enabled.');
    }

    await this.ensureSchema();
    const result = await this.pool!.query(text, params);
    return result.rows as T[];
  }

  private async ensureSchema(): Promise<void> {
    if (this.mode !== 'postgres') {
      return;
    }

    if (!this.schemaPromise) {
      this.schemaPromise = this.initializeSchema();
    }

    await this.schemaPromise;
  }

  private async initializeSchema(): Promise<void> {
    this.pool = new Pool({ connectionString: this.config.databaseUrl });

    const statements = [
      `
        CREATE TABLE IF NOT EXISTS exchange_accounts (
          id TEXT PRIMARY KEY,
          exchange_name TEXT NOT NULL,
          account_label TEXT NOT NULL,
          owner_email TEXT,
          environment TEXT NOT NULL,
          api_key_mask TEXT NOT NULL,
          secret_reference TEXT NOT NULL,
          permission_profile JSONB NOT NULL,
          validation_status TEXT NOT NULL,
          validation_message TEXT NOT NULL,
          validation_details JSONB NOT NULL DEFAULT '[]'::jsonb,
          last_validated_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL
        );
      `,
      `ALTER TABLE exchange_accounts ADD COLUMN IF NOT EXISTS owner_email TEXT;`,
      `ALTER TABLE exchange_accounts ADD COLUMN IF NOT EXISTS validation_details JSONB NOT NULL DEFAULT '[]'::jsonb;`,
      `
        CREATE TABLE IF NOT EXISTS secret_store (
          secret_reference TEXT PRIMARY KEY,
          api_key TEXT NOT NULL,
          api_secret TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `,
      `
        CREATE TABLE IF NOT EXISTS ingestion_jobs (
          id TEXT PRIMARY KEY,
          market TEXT NOT NULL,
          interval TEXT NOT NULL,
          source TEXT NOT NULL,
          status TEXT NOT NULL,
          details JSONB NOT NULL,
          started_at TIMESTAMPTZ NOT NULL,
          completed_at TIMESTAMPTZ
        );
      `,
      `
        CREATE TABLE IF NOT EXISTS market_candles (
          market TEXT NOT NULL,
          interval TEXT NOT NULL,
          open_time TIMESTAMPTZ NOT NULL,
          close_time TIMESTAMPTZ NOT NULL,
          open NUMERIC NOT NULL,
          high NUMERIC NOT NULL,
          low NUMERIC NOT NULL,
          close NUMERIC NOT NULL,
          volume NUMERIC NOT NULL,
          source TEXT NOT NULL,
          PRIMARY KEY (market, interval, open_time, source)
        );
      `,
      `
        CREATE TABLE IF NOT EXISTS risk_policies (
          id TEXT PRIMARY KEY,
          name TEXT NOT NULL,
          max_daily_drawdown_percent NUMERIC NOT NULL,
          max_position_exposure_percent NUMERIC NOT NULL,
          max_open_positions INTEGER NOT NULL,
          trading_enabled BOOLEAN NOT NULL,
          created_at TIMESTAMPTZ NOT NULL
        );
      `,
      `
        CREATE TABLE IF NOT EXISTS signal_reviews (
          id TEXT PRIMARY KEY,
          owner_email TEXT,
          market TEXT NOT NULL,
          strategy_name TEXT NOT NULL,
          signal TEXT NOT NULL,
          confidence NUMERIC NOT NULL,
          approved_for_risk_evaluation BOOLEAN NOT NULL,
          rationale TEXT NOT NULL,
          summary TEXT NOT NULL,
          detected_trend TEXT NOT NULL,
          volatility_level TEXT NOT NULL,
          generated_at TIMESTAMPTZ NOT NULL,
          candles_analyzed INTEGER NOT NULL
        );
      `,
      `ALTER TABLE signal_reviews ADD COLUMN IF NOT EXISTS owner_email TEXT;`,
      `
        CREATE TABLE IF NOT EXISTS strategy_runs (
          id TEXT PRIMARY KEY,
          owner_email TEXT,
          market TEXT NOT NULL,
          interval TEXT NOT NULL,
          strategy_name TEXT NOT NULL,
          strategy_profile_id TEXT NOT NULL,
          signal TEXT NOT NULL,
          confidence NUMERIC NOT NULL,
          summary TEXT NOT NULL,
          candles_analyzed INTEGER NOT NULL,
          latest_close NUMERIC NOT NULL,
          average_close NUMERIC NOT NULL,
          change_percent NUMERIC NOT NULL,
          review_id TEXT,
          risk_decision_id TEXT,
          risk_approved BOOLEAN,
          order_proposal JSONB,
          created_at TIMESTAMPTZ NOT NULL
        );
      `,
      `ALTER TABLE strategy_runs ADD COLUMN IF NOT EXISTS owner_email TEXT;`,
      `
        CREATE TABLE IF NOT EXISTS account_halts (
          id TEXT PRIMARY KEY,
          scope TEXT NOT NULL,
          reason TEXT NOT NULL,
          active BOOLEAN NOT NULL,
          created_at TIMESTAMPTZ NOT NULL
        );
      `,
      `
        CREATE TABLE IF NOT EXISTS risk_decisions (
          id TEXT PRIMARY KEY,
          owner_email TEXT,
          approved BOOLEAN NOT NULL,
          rejection_reasons JSONB NOT NULL,
          order_proposal JSONB NOT NULL,
          policy_snapshot JSONB NOT NULL,
          created_at TIMESTAMPTZ NOT NULL
        );
      `,
      `ALTER TABLE risk_decisions ADD COLUMN IF NOT EXISTS owner_email TEXT;`,
      `
        CREATE TABLE IF NOT EXISTS auth_users (
          email TEXT PRIMARY KEY,
          role TEXT NOT NULL,
          password_hash TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          last_login_at TIMESTAMPTZ,
          last_password_changed_at TIMESTAMPTZ
        );
      `,
      `ALTER TABLE auth_users ADD COLUMN IF NOT EXISTS last_password_changed_at TIMESTAMPTZ;`,
      `
        CREATE TABLE IF NOT EXISTS auth_sessions_secure (
          token_hash TEXT PRIMARY KEY,
          email TEXT NOT NULL,
          role TEXT NOT NULL,
          expires_at TIMESTAMPTZ NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `,
      `ALTER TABLE strategy_runs ADD COLUMN IF NOT EXISTS strategy_profile_id TEXT NOT NULL DEFAULT 'mean-reversion';`,
      `ALTER TABLE strategy_runs ADD COLUMN IF NOT EXISTS risk_decision_id TEXT;`,
      `ALTER TABLE strategy_runs ADD COLUMN IF NOT EXISTS risk_approved BOOLEAN;`,
      `ALTER TABLE strategy_runs ADD COLUMN IF NOT EXISTS order_proposal JSONB;`,
      `
        INSERT INTO risk_policies (
          id,
          name,
          max_daily_drawdown_percent,
          max_position_exposure_percent,
          max_open_positions,
          trading_enabled,
          created_at
        ) VALUES (
          'default-risk-policy',
          'Default bootstrap policy',
          5,
          25,
          5,
          true,
          NOW()
        ) ON CONFLICT (id) DO NOTHING;
      `,
    ];

    for (const statement of statements) {
      await this.pool.query(statement);
    }

    this.logger.log('PostgreSQL schema ready.');
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool?.end();
  }
}