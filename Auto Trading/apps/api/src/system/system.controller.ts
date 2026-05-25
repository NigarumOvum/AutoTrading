import { Controller, Get, Req } from '@nestjs/common';
import { SystemService } from './system.service';

@Controller()
export class SystemController {
  constructor(private readonly systemService: SystemService) {}

  @Get('health')
  health() {
    return this.systemService.getHealth();
  }

  @Get('dashboard')
  dashboard(@Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.systemService.getDashboard(req.user?.email, req.user?.role);
  }
}