import { Injectable } from '@nestjs/common';
import type { UserRole } from '@auto-trader/shared';

export type PersistenceMode = 'memory' | 'postgres';

export type AuthCredential = {
  role: UserRole;
  email: string;
  password: string;
};

@Injectable()
export class AppConfigService {
  private readonly defaultAiReviewMinConfidence = 0.55;
  private readonly defaultAiReviewAlignmentConfidence = 0.45;
  private readonly defaultAiReviewLowVolatilityActionableConfidence = 0.45;

  get persistenceMode(): PersistenceMode {
    return process.env.PERSISTENCE_MODE === 'postgres' ? 'postgres' : 'memory';
  }

  get databaseUrl(): string {
    return process.env.DATABASE_URL ?? 'postgresql://postgres:postgres@localhost:5432/auto_trader';
  }

  get redisUrl(): string {
    return process.env.REDIS_URL ?? 'redis://localhost:6379';
  }

  get apiPort(): number {
    const value = Number(process.env.API_PORT ?? '3001');
    return Number.isFinite(value) ? value : 3001;
  }

  get aiServiceBaseUrl(): string {
    return process.env.AI_SERVICE_BASE_URL ?? 'http://localhost:8001';
  }

  get aiReviewMinConfidence(): number {
    return this.parseNumber(process.env.AI_REVIEW_MIN_CONFIDENCE, this.defaultAiReviewMinConfidence);
  }

  get aiReviewAlignmentConfidence(): number {
    return this.parseNumber(process.env.AI_REVIEW_ALIGNMENT_CONFIDENCE, this.defaultAiReviewAlignmentConfidence);
  }

  get aiReviewLowVolatilityActionableConfidence(): number {
    return this.parseNumber(
      process.env.AI_REVIEW_LOW_VOLATILITY_ACTIONABLE_CONFIDENCE,
      this.defaultAiReviewLowVolatilityActionableConfidence,
    );
  }

  get aiReviewAutoApproveLowVolatilityActionable(): boolean {
    return this.parseBoolean(process.env.AI_REVIEW_AUTO_APPROVE_LOW_VOLATILITY_ACTIONABLE, true);
  }

  get aiReviewAllowHighVolatilityApproval(): boolean {
    return this.parseBoolean(process.env.AI_REVIEW_ALLOW_HIGH_VOLATILITY_APPROVAL, false);
  }

  get appAdminEmail(): string | null {
    return process.env.APP_ADMIN_EMAIL ?? null;
  }

  get appAdminPassword(): string | null {
    return process.env.APP_ADMIN_PASSWORD ?? null;
  }

  get appOperatorEmail(): string | null {
    return process.env.APP_OPERATOR_EMAIL ?? null;
  }

  get appOperatorPassword(): string | null {
    return process.env.APP_OPERATOR_PASSWORD ?? null;
  }

  get appViewerEmail(): string | null {
    return process.env.APP_VIEWER_EMAIL ?? null;
  }

  get appViewerPassword(): string | null {
    return process.env.APP_VIEWER_PASSWORD ?? null;
  }

  get authSessionTtlHours(): number {
    return this.parseNumber(process.env.AUTH_SESSION_TTL_HOURS, 12);
  }

  get authCookieName(): string {
    return process.env.AUTH_COOKIE_NAME ?? 'auto_trader_session';
  }

  get authCookieSecure(): boolean {
    return this.parseBoolean(process.env.AUTH_COOKIE_SECURE, process.env.NODE_ENV === 'production');
  }

  get authCredentials(): AuthCredential[] {
    return [
      this.buildCredential('admin', this.appAdminEmail, this.appAdminPassword),
      this.buildCredential('operator', this.appOperatorEmail, this.appOperatorPassword),
      this.buildCredential('viewer', this.appViewerEmail, this.appViewerPassword),
    ].filter((credential): credential is AuthCredential => credential !== null);
  }

  private parseNumber(value: string | undefined, fallback: number): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
  }

  private parseBoolean(value: string | undefined, fallback: boolean): boolean {
    if (value === undefined) {
      return fallback;
    }

    return value.toLowerCase() === 'true';
  }

  private buildCredential(role: UserRole, email: string | null, password: string | null): AuthCredential | null {
    if (!email || !password) {
      return null;
    }

    return { role, email, password };
  }
}