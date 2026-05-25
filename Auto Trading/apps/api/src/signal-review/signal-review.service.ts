import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  aiReviewPolicySchema,
  aiReviewPolicySnapshotSchema,
  signalReviewRequestSchema,
  signalReviewResponseSchema,
  storedSignalReviewSchema,
  type AiReviewPolicySnapshot,
  type SignalReviewRequest,
  type StoredSignalReview,
  type UserRole,
} from '@auto-trader/shared';
import { AppConfigService } from '../infrastructure/config.service';
import { DatabaseService } from '../infrastructure/database.service';
import { EventBusService } from '../infrastructure/event-bus.service';

type SignalReviewRow = {
  id: string;
  owner_email: string | null;
  market: string;
  strategy_name: string;
  signal: 'buy' | 'sell' | 'hold' | 'reduce' | 'exit';
  confidence: string | number;
  approved_for_risk_evaluation: boolean;
  rationale: string;
  summary: string;
  detected_trend: 'bullish' | 'bearish' | 'sideways';
  volatility_level: 'low' | 'medium' | 'high';
  generated_at: string | Date;
  candles_analyzed: number;
};

@Injectable()
export class SignalReviewService {
  constructor(
    private readonly config: AppConfigService,
    private readonly database: DatabaseService,
    private readonly eventBus: EventBusService,
  ) {}

  private canViewAll(role?: UserRole): boolean {
    return !role || role === 'admin';
  }

  async listReviews(ownerEmail?: string, role?: UserRole): Promise<StoredSignalReview[]> {
    if (this.database.mode === 'postgres') {
      const rows = this.canViewAll(role)
        ? await this.database.query<SignalReviewRow>(
            `
              SELECT
                id,
                owner_email,
                market,
                strategy_name,
                signal,
                confidence,
                approved_for_risk_evaluation,
                rationale,
                summary,
                detected_trend,
                volatility_level,
                generated_at,
                candles_analyzed
              FROM signal_reviews
              ORDER BY generated_at DESC
            `,
          )
        : await this.database.query<SignalReviewRow>(
            `
              SELECT
                id,
                owner_email,
                market,
                strategy_name,
                signal,
                confidence,
                approved_for_risk_evaluation,
                rationale,
                summary,
                detected_trend,
                volatility_level,
                generated_at,
                candles_analyzed
              FROM signal_reviews
              WHERE owner_email = $1
              ORDER BY generated_at DESC
            `,
            [ownerEmail ?? ''],
          );
      return rows.map((row) => this.mapRow(row));
    }

    return [...this.database.getMemoryStore().signalReviews]
      .filter((review) => this.canViewAll(role) || review.ownerEmail === ownerEmail)
      .reverse();
  }

  async getReviewPolicy(): Promise<AiReviewPolicySnapshot> {
    try {
      const response = await fetch(`${this.config.aiServiceBaseUrl}/policy`);

      if (!response.ok) {
        const message = await response.text();
        throw new Error(message || response.statusText);
      }

      const policy = aiReviewPolicySchema.parse(await response.json());
      return aiReviewPolicySnapshotSchema.parse({
        ...policy,
        source: 'live',
        serviceBaseUrl: this.config.aiServiceBaseUrl,
        detail: null,
      });
    } catch (error) {
      return aiReviewPolicySnapshotSchema.parse({
        source: 'fallback',
        serviceBaseUrl: this.config.aiServiceBaseUrl,
        minConfidence: this.config.aiReviewMinConfidence,
        alignmentConfidence: this.config.aiReviewAlignmentConfidence,
        lowVolatilityActionableConfidence: this.config.aiReviewLowVolatilityActionableConfidence,
        autoApproveLowVolatilityActionable: this.config.aiReviewAutoApproveLowVolatilityActionable,
        allowHighVolatilityApproval: this.config.aiReviewAllowHighVolatilityApproval,
        detail: error instanceof Error ? error.message : 'Unable to load AI review policy.',
      });
    }
  }

  async updateReviewPolicy(input: unknown): Promise<AiReviewPolicySnapshot> {
    const payload = aiReviewPolicySchema.parse(input);
    const response = await fetch(`${this.config.aiServiceBaseUrl}/policy`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`AI service policy update failed: ${message || response.statusText}`);
    }

    const policy = aiReviewPolicySchema.parse(await response.json());
    return aiReviewPolicySnapshotSchema.parse({
      ...policy,
      source: 'live',
      serviceBaseUrl: this.config.aiServiceBaseUrl,
      detail: null,
    });
  }

  async reviewSignal(input: unknown, ownerEmail: string | null = null): Promise<StoredSignalReview> {
    const payload = signalReviewRequestSchema.parse(input) as SignalReviewRequest;
    const response = await fetch(`${this.config.aiServiceBaseUrl}/signals/review`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        market: payload.market,
        strategy_name: payload.strategyName,
        signal: payload.signal,
        confidence: payload.confidence,
        current_price: payload.currentPrice,
        candles: payload.candles,
      }),
    });

    if (!response.ok) {
      const message = await response.text();
      throw new Error(`AI service review failed: ${message || response.statusText}`);
    }

    const review = signalReviewResponseSchema.parse(await response.json());
    const storedReview = storedSignalReviewSchema.parse({
      id: randomUUID(),
      ownerEmail,
      ...review,
      candlesAnalyzed: payload.candles.length,
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO signal_reviews (
            id,
            owner_email,
            market,
            strategy_name,
            signal,
            confidence,
            approved_for_risk_evaluation,
            rationale,
            summary,
            detected_trend,
            volatility_level,
            generated_at,
            candles_analyzed
          ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        `,
        [
          storedReview.id,
          storedReview.ownerEmail,
          storedReview.market,
          storedReview.strategyName,
          storedReview.signal,
          storedReview.confidence,
          storedReview.approvedForRiskEvaluation,
          storedReview.rationale,
          storedReview.summary,
          storedReview.detectedTrend,
          storedReview.volatilityLevel,
          storedReview.generatedAt,
          storedReview.candlesAnalyzed,
        ],
      );
    } else {
      this.database.getMemoryStore().signalReviews.push(storedReview);
    }

    await this.eventBus.publish('signal-review.completed', storedReview);
    return storedReview;
  }

  private mapRow(row: SignalReviewRow): StoredSignalReview {
    return storedSignalReviewSchema.parse({
      id: row.id,
      ownerEmail: row.owner_email,
      market: row.market,
      strategyName: row.strategy_name,
      signal: row.signal,
      confidence: Number(row.confidence),
      approvedForRiskEvaluation: row.approved_for_risk_evaluation,
      rationale: row.rationale,
      summary: row.summary,
      detectedTrend: row.detected_trend,
      volatilityLevel: row.volatility_level,
      generatedAt: this.toIsoString(row.generated_at),
      candlesAnalyzed: row.candles_analyzed,
    });
  }

  private toIsoString(value: string | Date): string {
    return value instanceof Date ? value.toISOString() : value;
  }
}