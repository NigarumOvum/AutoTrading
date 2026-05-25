import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { ExchangeAccountsModule } from './exchange-accounts/exchange-accounts.module';
import { InfrastructureModule } from './infrastructure/infrastructure.module';
import { MarketDataModule } from './market-data/market-data.module';
import { RiskModule } from './risk/risk.module';
import { SignalReviewModule } from './signal-review/signal-review.module';
import { StrategyRunsModule } from './strategy-runs/strategy-runs.module';
import { SystemModule } from './system/system.module';

@Module({
  imports: [InfrastructureModule, AuthModule, ExchangeAccountsModule, MarketDataModule, RiskModule, SignalReviewModule, StrategyRunsModule, SystemModule],
})
export class AppModule {}