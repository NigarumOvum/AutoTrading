import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  strategyProfileSchema,
  strategyRunRequestSchema,
  strategyRunSchema,
  type OrderProposal,
  type StrategyProfile,
  type StrategyRun,
  type StrategyRunRequest,
  type UserRole,
} from '@auto-trader/shared';
import { DatabaseService } from '../infrastructure/database.service';
import { EventBusService } from '../infrastructure/event-bus.service';
import { MarketDataService } from '../market-data/market-data.service';
import { RiskService } from '../risk/risk.service';
import { SignalReviewService } from '../signal-review/signal-review.service';

type StrategyRunRow = {
  id: string;
  owner_email: string | null;
  market: string;
  interval: string;
  strategy_name: string;
  strategy_profile_id: string;
  signal: StrategyRun['signal'];
  confidence: string | number;
  summary: string;
  candles_analyzed: number;
  latest_close: string | number;
  average_close: string | number;
  change_percent: string | number;
  review_id: string | null;
  risk_decision_id: string | null;
  risk_approved: boolean | null;
  order_proposal: OrderProposal | null;
  created_at: string | Date;
};

const strategyProfiles: StrategyProfile[] = [
  strategyProfileSchema.parse({
    id: 'mean-reversion',
    name: 'Mean Reversion',
    description: 'Fades short-term overextensions back toward the recent average close.',
    signalBias: 'mean-reversion',
    defaultLookback: 20,
    defaultBuyThresholdPercent: 0.4,
    defaultSellThresholdPercent: 0.4,
    targetExposurePercent: 10,
  }),
  strategyProfileSchema.parse({
    id: 'trend-following',
    name: 'Trend Following',
    description: 'Follows directional momentum when latest close diverges in the direction of the recent trend.',
    signalBias: 'trend',
    defaultLookback: 24,
    defaultBuyThresholdPercent: 0.6,
    defaultSellThresholdPercent: 0.6,
    targetExposurePercent: 12,
  }),
  strategyProfileSchema.parse({
    id: 'breakout',
    name: 'Breakout',
    description: 'Acts when price expands beyond recent range extremes with higher confidence thresholds.',
    signalBias: 'breakout',
    defaultLookback: 30,
    defaultBuyThresholdPercent: 0.9,
    defaultSellThresholdPercent: 0.9,
    targetExposurePercent: 8,
  }),
];

@Injectable()
export class StrategyRunsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly eventBus: EventBusService,
    private readonly marketDataService: MarketDataService,
    private readonly signalReviewService: SignalReviewService,
    private readonly riskService: RiskService,
  ) {}

  private canViewAll(role?: UserRole): boolean {
    return !role || role === 'admin';
  }

  listProfiles(): StrategyProfile[] {
    return strategyProfiles;
  }

  async listRuns(ownerEmail?: string, role?: UserRole): Promise<StrategyRun[]> {
    if (this.database.mode === 'postgres') {
      const rows = this.canViewAll(role)
        ? await this.database.query<StrategyRunRow>(
            `
              SELECT
                id,
                owner_email,
                market,
                interval,
                strategy_name,
                strategy_profile_id,
                signal,
                confidence,
                summary,
                candles_analyzed,
                latest_close,
                average_close,
                change_percent,
                review_id,
                risk_decision_id,
                risk_approved,
                order_proposal,
                created_at
              FROM strategy_runs
              ORDER BY created_at DESC
            `,
          )
        : await this.database.query<StrategyRunRow>(
            `
              SELECT
                id,
                owner_email,
                market,
                interval,
                strategy_name,
                strategy_profile_id,
                signal,
                confidence,
                summary,
                candles_analyzed,
                latest_close,
                average_close,
                change_percent,
                review_id,
                risk_decision_id,
                risk_approved,
                order_proposal,
                created_at
              FROM strategy_runs
              WHERE owner_email = $1
              ORDER BY created_at DESC
            `,
            [ownerEmail ?? ''],
          );
      return rows.map((row) => this.mapRow(row));
    }

    return [...this.database.getMemoryStore().strategyRuns]
      .filter((run) => this.canViewAll(role) || run.ownerEmail === ownerEmail)
      .reverse();
  }

  async runStrategy(input: unknown, ownerEmail: string | null = null): Promise<StrategyRun> {
    const payload = strategyRunRequestSchema.parse(input) as StrategyRunRequest;
    const profile = this.getProfile(payload.strategyProfileId);
    const candles = await this.marketDataService.listCandles(payload.market, {
      interval: payload.interval,
      limit: payload.lookback,
    });

    if (candles.length < 5) {
      throw new Error('Not enough candle history is available. Run market ingestion first.');
    }

    const closes = candles.map((candle) => candle.close);
    const latestClose = closes[0];
    const averageClose = closes.reduce((sum, value) => sum + value, 0) / closes.length;
    const changePercent = ((latestClose - averageClose) / averageClose) * 100;
    const highestClose = Math.max(...closes);
    const lowestClose = Math.min(...closes);

    let signal: StrategyRun['signal'] = 'hold';
    let confidenceBase = Math.min(0.95, Math.max(0.35, Math.abs(changePercent) / 4));

    if (profile.signalBias === 'mean-reversion') {
      if (changePercent <= -payload.buyThresholdPercent) {
        signal = 'buy';
      } else if (changePercent >= payload.sellThresholdPercent) {
        signal = 'sell';
      }
    } else if (profile.signalBias === 'trend') {
      if (changePercent >= payload.buyThresholdPercent) {
        signal = 'buy';
      } else if (changePercent <= -payload.sellThresholdPercent) {
        signal = 'sell';
      }
      confidenceBase = Math.min(0.95, confidenceBase + 0.1);
    } else {
      const breakoutUp = ((latestClose - highestClose) / highestClose) * 100;
      const breakoutDown = ((lowestClose - latestClose) / lowestClose) * 100;
      if (breakoutUp >= -payload.buyThresholdPercent / 3) {
        signal = 'buy';
      } else if (breakoutDown >= -payload.sellThresholdPercent / 3) {
        signal = 'sell';
      }
      confidenceBase = Math.min(0.95, confidenceBase + 0.08);
    }

    const confidence = confidenceBase;
    const review = await this.signalReviewService.reviewSignal({
      market: payload.market,
      strategyName: payload.strategyName,
      signal,
      confidence,
      currentPrice: latestClose,
      candles,
    }, ownerEmail);

    let orderProposal: OrderProposal | null = null;
    let riskDecisionId: string | null = null;
    let riskApproved: boolean | null = null;

    if (signal !== 'hold' && review.approvedForRiskEvaluation) {
      orderProposal = {
        market: payload.market,
        action: signal,
        currentExposurePercent: payload.currentExposurePercent,
        proposedExposurePercent: payload.proposedExposurePercent,
        dailyPnlPercent: payload.dailyPnlPercent,
        openPositionsCount: payload.openPositionsCount,
        isNewPosition: payload.isNewPosition,
      };
      const riskDecision = await this.riskService.evaluateOrder(orderProposal, ownerEmail);
      riskDecisionId = riskDecision.id;
      riskApproved = riskDecision.approved;
    }

    const run = strategyRunSchema.parse({
      id: randomUUID(),
      ownerEmail,
      market: payload.market,
      interval: payload.interval,
      strategyName: payload.strategyName,
      strategyProfileId: profile.id,
      signal,
      confidence,
      summary: `${profile.name} compared latest close ${latestClose.toFixed(2)} against mean ${averageClose.toFixed(2)} and produced ${signal}.`,
      candlesAnalyzed: candles.length,
      latestClose,
      averageClose,
      changePercent,
      reviewId: review.id,
      riskDecisionId,
      riskApproved,
      orderProposal,
      createdAt: new Date().toISOString(),
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO strategy_runs (
            id,
            owner_email,
            market,
            interval,
            strategy_name,
            strategy_profile_id,
            signal,
            confidence,
            summary,
            candles_analyzed,
            latest_close,
            average_close,
            change_percent,
            review_id,
            risk_decision_id,
            risk_approved,
            order_proposal,
            created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
        `,
        [
          run.id,
          run.ownerEmail,
          run.market,
          run.interval,
          run.strategyName,
          run.strategyProfileId,
          run.signal,
          run.confidence,
          run.summary,
          run.candlesAnalyzed,
          run.latestClose,
          run.averageClose,
          run.changePercent,
          run.reviewId,
          run.riskDecisionId,
          run.riskApproved,
          JSON.stringify(run.orderProposal),
          run.createdAt,
        ],
      );
    } else {
      this.database.getMemoryStore().strategyRuns.push(run);
    }

    await this.eventBus.publish('strategy-run.completed', run);
    return run;
  }

  private mapRow(row: StrategyRunRow): StrategyRun {
    return strategyRunSchema.parse({
      id: row.id,
      ownerEmail: row.owner_email,
      market: row.market,
      interval: row.interval,
      strategyName: row.strategy_name,
      strategyProfileId: row.strategy_profile_id,
      signal: row.signal,
      confidence: Number(row.confidence),
      summary: row.summary,
      candlesAnalyzed: row.candles_analyzed,
      latestClose: Number(row.latest_close),
      averageClose: Number(row.average_close),
      changePercent: Number(row.change_percent),
      reviewId: row.review_id,
      riskDecisionId: row.risk_decision_id,
      riskApproved: row.risk_approved,
      orderProposal: row.order_proposal,
      createdAt: this.toIsoString(row.created_at),
    });
  }

  private getProfile(profileId: string): StrategyProfile {
    return strategyProfiles.find((profile) => profile.id === profileId) ?? strategyProfiles[0];
  }

  private toIsoString(value: string | Date): string {
    return value instanceof Date ? value.toISOString() : value;
  }
}