import { Injectable } from '@nestjs/common';
import type { UserRole } from '@auto-trader/shared';
import { ExchangeAccountsService } from '../exchange-accounts/exchange-accounts.service';
import { AppConfigService } from '../infrastructure/config.service';
import { EventBusService } from '../infrastructure/event-bus.service';
import { MarketDataService } from '../market-data/market-data.service';
import { RiskService } from '../risk/risk.service';
import { SignalReviewService } from '../signal-review/signal-review.service';
import { StrategyRunsService } from '../strategy-runs/strategy-runs.service';

@Injectable()
export class SystemService {
  constructor(
    private readonly config: AppConfigService,
    private readonly eventBus: EventBusService,
    private readonly exchangeAccountsService: ExchangeAccountsService,
    private readonly marketDataService: MarketDataService,
    private readonly riskService: RiskService,
    private readonly signalReviewService: SignalReviewService,
    private readonly strategyRunsService: StrategyRunsService,
  ) {}

  async getHealth() {
    return {
      status: 'ok',
      service: 'control-plane-api',
      persistenceMode: this.config.persistenceMode,
      eventBusStatus: this.eventBus.status,
    };
  }

  async getDashboard(ownerEmail?: string, role: UserRole = 'admin') {
    const [exchangeAccounts, ingestionJobs, riskPolicies, riskHalts, riskDecisions, signalReviews, strategyRuns, aiReviewPolicy] = await Promise.all([
      this.exchangeAccountsService.list(ownerEmail, role),
      this.marketDataService.listJobs(),
      this.riskService.listPolicies(),
      this.riskService.listHalts(),
      this.riskService.listDecisions(ownerEmail, role),
      this.signalReviewService.listReviews(ownerEmail, role),
      this.strategyRunsService.listRuns(ownerEmail, role),
      this.signalReviewService.getReviewPolicy(),
    ]);

    const defaultMarket = this.marketDataService.listMarkets()[0]?.symbol ?? 'BTC-USDT';
    const latestCandles = await this.marketDataService.listCandles(defaultMarket, { interval: '1h', limit: 20 });

    return {
      health: await this.getHealth(),
      counts: {
        exchangeAccounts: exchangeAccounts.length,
        ingestionJobs: ingestionJobs.length,
        riskPolicies: riskPolicies.length,
        activeHalts: riskHalts.filter((halt) => halt.active).length,
        riskDecisions: riskDecisions.length,
        signalReviews: signalReviews.length,
        strategyRuns: strategyRuns.length,
      },
      recentExchangeAccounts: exchangeAccounts.slice(0, 5),
      recentIngestionJobs: ingestionJobs.slice(0, 5),
      activeRiskPolicy: riskPolicies[0] ?? null,
      recentRiskDecisions: riskDecisions.slice(0, 5),
      recentHalts: riskHalts.slice(0, 5),
      recentSignalReviews: signalReviews.slice(0, 5),
      recentStrategyRuns: strategyRuns.slice(0, 5),
      aiReviewPolicy,
      availableStrategyProfiles: this.strategyRunsService.listProfiles(),
      supportedMarkets: this.marketDataService.listMarkets(),
      latestCandles,
    };
  }
}