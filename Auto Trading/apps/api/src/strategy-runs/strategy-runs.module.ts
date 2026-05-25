import { Module } from '@nestjs/common';
import { MarketDataModule } from '../market-data/market-data.module';
import { RiskModule } from '../risk/risk.module';
import { SignalReviewModule } from '../signal-review/signal-review.module';
import { StrategyRunsController } from './strategy-runs.controller';
import { StrategyRunsService } from './strategy-runs.service';

@Module({
  imports: [MarketDataModule, SignalReviewModule, RiskModule],
  controllers: [StrategyRunsController],
  providers: [StrategyRunsService],
  exports: [StrategyRunsService],
})
export class StrategyRunsModule {}