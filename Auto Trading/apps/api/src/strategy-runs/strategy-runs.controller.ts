import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { StrategyRunsService } from './strategy-runs.service';

@Controller('strategy-runs')
export class StrategyRunsController {
  constructor(private readonly strategyRunsService: StrategyRunsService) {}

  @Get('profiles')
  listProfiles() {
    return this.strategyRunsService.listProfiles();
  }

  @Get()
  listRuns(@Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.strategyRunsService.listRuns(req.user?.email, req.user?.role);
  }

  @Post()
  runStrategy(@Body() body: unknown, @Req() req: { user?: { email: string } }) {
    return this.strategyRunsService.runStrategy(body, req.user?.email ?? null);
  }
}