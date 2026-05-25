import { Body, Controller, Get, Param, Post, Req } from '@nestjs/common';
import { ExchangeAccountsService } from './exchange-accounts.service';

@Controller('exchange-accounts')
export class ExchangeAccountsController {
  constructor(private readonly exchangeAccountsService: ExchangeAccountsService) {}

  @Get()
  list(@Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.exchangeAccountsService.list(req.user?.email, req.user?.role);
  }

  @Post()
  create(@Body() body: unknown, @Req() req: { user?: { email: string } }) {
    return this.exchangeAccountsService.create(body, req.user?.email);
  }

  @Post(':id/validate')
  validate(@Param('id') id: string, @Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.exchangeAccountsService.validate(id, req.user?.email, req.user?.role);
  }
}