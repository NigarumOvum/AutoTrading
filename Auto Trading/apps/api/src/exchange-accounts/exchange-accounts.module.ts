import { Module } from '@nestjs/common';
import { BinanceExchangeValidationAdapter } from './adapters/binance-exchange-validation.adapter';
import { ExchangeAccountsController } from './exchange-accounts.controller';
import { ExchangeAccountsService } from './exchange-accounts.service';

@Module({
  controllers: [ExchangeAccountsController],
  providers: [ExchangeAccountsService, BinanceExchangeValidationAdapter],
  exports: [ExchangeAccountsService],
})
export class ExchangeAccountsModule {}