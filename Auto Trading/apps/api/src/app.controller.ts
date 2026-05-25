import { Controller, Get } from '@nestjs/common';

@Controller()
export class AppController {
  @Get('health')
  health() {
    return {
      status: 'ok',
      service: 'control-plane-api',
      mode: 'bootstrap',
    };
  }

  @Get('roadmap')
  roadmap() {
    return {
      phases: ['market-data', 'risk-engine', 'paper-trading', 'live-gated-execution'],
    };
  }
}