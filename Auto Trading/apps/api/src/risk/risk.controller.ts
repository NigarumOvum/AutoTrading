import { Body, Controller, Get, Post, Req } from '@nestjs/common';
import { RiskService } from './risk.service';

@Controller('risk')
export class RiskController {
  constructor(private readonly riskService: RiskService) {}

  @Get('policies')
  listPolicies() {
    return this.riskService.listPolicies();
  }

  @Post('policies')
  createPolicy(@Body() body: unknown) {
    return this.riskService.createPolicy(body);
  }

  @Get('halts')
  listHalts() {
    return this.riskService.listHalts();
  }

  @Post('halt')
  createHalt(@Body() body: unknown) {
    return this.riskService.createHalt(body);
  }

  @Get('decisions')
  listDecisions(@Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.riskService.listDecisions(req.user?.email, req.user?.role);
  }

  @Post('evaluate-order')
  evaluateOrder(@Body() body: unknown, @Req() req: { user?: { email: string } }) {
    return this.riskService.evaluateOrder(body, req.user?.email ?? null);
  }
}