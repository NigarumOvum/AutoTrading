import { Module } from '@nestjs/common';
import { BinanceMarketDataAdapter } from './adapters/binance-market-data.adapter';
import { MarketDataController } from './market-data.controller';
import { MarketDataService } from './market-data.service';

@Module({
  controllers: [MarketDataController],
  providers: [MarketDataService, BinanceMarketDataAdapter],
  exports: [MarketDataService],
})
export class MarketDataModule {}