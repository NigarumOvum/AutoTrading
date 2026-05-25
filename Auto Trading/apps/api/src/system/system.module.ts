import { Module } from '@nestjs/common';
import { ExchangeAccountsModule } from '../exchange-accounts/exchange-accounts.module';
import { MarketDataModule } from '../market-data/market-data.module';
import { RiskModule } from '../risk/risk.module';
import { SignalReviewModule } from '../signal-review/signal-review.module';
import { StrategyRunsModule } from '../strategy-runs/strategy-runs.module';
import { SystemController } from './system.controller';
import { SystemService } from './system.service';

@Module({
  imports: [ExchangeAccountsModule, MarketDataModule, RiskModule, SignalReviewModule, StrategyRunsModule],
  controllers: [SystemController],
  providers: [SystemService],
})
export class SystemModule {}