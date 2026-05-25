import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  accountHaltRequestSchema,
  accountHaltSchema,
  orderProposalSchema,
  riskDecisionSchema,
  riskPolicyInputSchema,
  riskPolicySchema,
  type AccountHalt,
  type OrderProposal,
  type RiskDecision,
  type RiskPolicy,
  type RiskPolicyInput,
  type UserRole,
} from '@auto-trader/shared';
import { DatabaseService } from '../infrastructure/database.service';
import { EventBusService } from '../infrastructure/event-bus.service';

type RiskPolicyRow = {
  id: string;
  name: string;
  max_daily_drawdown_percent: string | number;
  max_position_exposure_percent: string | number;
  max_open_positions: number;
  trading_enabled: boolean;
  created_at: string | Date;
};

type AccountHaltRow = {
  id: string;
  scope: string;
  reason: string;
  active: boolean;
  created_at: string | Date;
};

type RiskDecisionRow = {
  id: string;
  owner_email: string | null;
  approved: boolean;
  rejection_reasons: string[];
  order_proposal: OrderProposal;
  policy_snapshot: RiskPolicy;
  created_at: string | Date;
};

@Injectable()
export class RiskService {
  constructor(
    private readonly database: DatabaseService,
    private readonly eventBus: EventBusService,
  ) {}

  private canViewAll(role?: UserRole): boolean {
    return !role || role === 'admin';
  }

  async listPolicies(): Promise<RiskPolicy[]> {
    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<RiskPolicyRow>(
        `
          SELECT
            id,
            name,
            max_daily_drawdown_percent,
            max_position_exposure_percent,
            max_open_positions,
            trading_enabled,
            created_at
          FROM risk_policies
          ORDER BY created_at DESC
        `,
      );
      return rows.map((row) => this.mapPolicyRow(row));
    }

    return [...this.database.getMemoryStore().riskPolicies].reverse();
  }

  async createPolicy(input: unknown): Promise<RiskPolicy> {
    const payload = riskPolicyInputSchema.parse(input) as RiskPolicyInput;
    const policy = riskPolicySchema.parse({
      id: randomUUID(),
      createdAt: new Date().toISOString(),
      ...payload,
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO risk_policies (
            id,
            name,
            max_daily_drawdown_percent,
            max_position_exposure_percent,
            max_open_positions,
            trading_enabled,
            created_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        `,
        [
          policy.id,
          policy.name,
          policy.maxDailyDrawdownPercent,
          policy.maxPositionExposurePercent,
          policy.maxOpenPositions,
          policy.tradingEnabled,
          policy.createdAt,
        ],
      );
    } else {
      this.database.getMemoryStore().riskPolicies.push(policy);
    }

    await this.eventBus.publish('risk.policy.created', policy);
    return policy;
  }

  async listHalts(): Promise<AccountHalt[]> {
    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<AccountHaltRow>(
        `
          SELECT id, scope, reason, active, created_at
          FROM account_halts
          ORDER BY created_at DESC
        `,
      );
      return rows.map((row) =>
        accountHaltSchema.parse({
          id: row.id,
          scope: row.scope,
          reason: row.reason,
          active: row.active,
          createdAt: this.toIsoString(row.created_at),
        }),
      );
    }

    return [...this.database.getMemoryStore().accountHalts].reverse();
  }

  async createHalt(input: unknown): Promise<AccountHalt> {
    const payload = accountHaltRequestSchema.parse(input);
    const halt = accountHaltSchema.parse({
      id: randomUUID(),
      scope: payload.scope,
      reason: payload.reason,
      active: true,
      createdAt: new Date().toISOString(),
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO account_halts (id, scope, reason, active, created_at)
          VALUES ($1, $2, $3, $4, $5)
        `,
        [halt.id, halt.scope, halt.reason, halt.active, halt.createdAt],
      );
    } else {
      this.database.getMemoryStore().accountHalts.push(halt);
    }

    await this.eventBus.publish('risk.halt.created', halt);
    return halt;
  }

  async listDecisions(ownerEmail?: string, role?: UserRole): Promise<RiskDecision[]> {
    if (this.database.mode === 'postgres') {
      const rows = this.canViewAll(role)
        ? await this.database.query<RiskDecisionRow>(
            `
              SELECT id, owner_email, approved, rejection_reasons, order_proposal, policy_snapshot, created_at
              FROM risk_decisions
              ORDER BY created_at DESC
            `,
          )
        : await this.database.query<RiskDecisionRow>(
            `
              SELECT id, owner_email, approved, rejection_reasons, order_proposal, policy_snapshot, created_at
              FROM risk_decisions
              WHERE owner_email = $1
              ORDER BY created_at DESC
            `,
            [ownerEmail ?? ''],
          );
      return rows.map((row) =>
        riskDecisionSchema.parse({
          id: row.id,
          ownerEmail: row.owner_email,
          approved: row.approved,
          rejectionReasons: row.rejection_reasons,
          orderProposal: row.order_proposal,
          policySnapshot: row.policy_snapshot,
          createdAt: this.toIsoString(row.created_at),
        }),
      );
    }

    return [...this.database.getMemoryStore().riskDecisions]
      .filter((decision) => this.canViewAll(role) || decision.ownerEmail === ownerEmail)
      .reverse();
  }

  async evaluateOrder(input: unknown, ownerEmail: string | null = null): Promise<RiskDecision> {
    const orderProposal = orderProposalSchema.parse(input);
    const activePolicy = (await this.listPolicies())[0];
    const activeHalt = (await this.listHalts()).find((halt) => halt.active);
    const rejectionReasons: string[] = [];

    if (!activePolicy.tradingEnabled) {
      rejectionReasons.push('Trading is disabled by policy.');
    }

    if (activeHalt) {
      rejectionReasons.push(`Active halt on ${activeHalt.scope}: ${activeHalt.reason}`);
    }

    if (Math.abs(orderProposal.dailyPnlPercent) >= activePolicy.maxDailyDrawdownPercent && orderProposal.dailyPnlPercent < 0) {
      rejectionReasons.push('Daily drawdown limit exceeded.');
    }

    if (orderProposal.currentExposurePercent + orderProposal.proposedExposurePercent > activePolicy.maxPositionExposurePercent) {
      rejectionReasons.push('Position exposure cap exceeded.');
    }

    if (orderProposal.isNewPosition && orderProposal.openPositionsCount >= activePolicy.maxOpenPositions) {
      rejectionReasons.push('Maximum open positions reached.');
    }

    const decision = riskDecisionSchema.parse({
      id: randomUUID(),
      ownerEmail,
      approved: rejectionReasons.length === 0,
      rejectionReasons,
      orderProposal,
      policySnapshot: activePolicy,
      createdAt: new Date().toISOString(),
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO risk_decisions (
            id,
            owner_email,
            approved,
            rejection_reasons,
            order_proposal,
            policy_snapshot,
            created_at
          ) VALUES ($1, $2, $3, $4::jsonb, $5::jsonb, $6::jsonb, $7)
        `,
        [
          decision.id,
          decision.ownerEmail,
          decision.approved,
          JSON.stringify(decision.rejectionReasons),
          JSON.stringify(decision.orderProposal),
          JSON.stringify(decision.policySnapshot),
          decision.createdAt,
        ],
      );
    } else {
      this.database.getMemoryStore().riskDecisions.push(decision);
    }

    await this.eventBus.publish('risk.order.evaluated', decision);
    return decision;
  }

  private mapPolicyRow(row: RiskPolicyRow): RiskPolicy {
    return riskPolicySchema.parse({
      id: row.id,
      name: row.name,
      maxDailyDrawdownPercent: Number(row.max_daily_drawdown_percent),
      maxPositionExposurePercent: Number(row.max_position_exposure_percent),
      maxOpenPositions: row.max_open_positions,
      tradingEnabled: row.trading_enabled,
      createdAt: this.toIsoString(row.created_at),
    });
  }

  private toIsoString(value: string | Date): string {
    return value instanceof Date ? value.toISOString() : value;
  }
}