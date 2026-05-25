import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { MarketDataService } from './market-data.service';

@Controller()
export class MarketDataController {
  constructor(private readonly marketDataService: MarketDataService) {}

  @Get('markets')
  listMarkets() {
    return this.marketDataService.listMarkets();
  }

  @Get('ingestion-jobs')
  listJobs() {
    return this.marketDataService.listJobs();
  }

  @Get('ingestion-jobs/:id')
  getJob(@Param('id') id: string) {
    return this.marketDataService.getJob(id);
  }

  @Get('markets/:market/candles')
  listCandles(@Param('market') market: string) {
    return this.marketDataService.listCandles(market, {});
  }

  @Post('markets/sync')
  createSync(@Body() body: unknown) {
    return this.marketDataService.createSync(body);
  }

  @Post('ingestion-jobs')
  createJob(@Body() body: unknown) {
    return this.marketDataService.createJob(body);
  }
}