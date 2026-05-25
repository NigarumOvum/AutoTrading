import { Body, Controller, Get, Post, Put, Req } from '@nestjs/common';
import { SignalReviewService } from './signal-review.service';

@Controller('signal-review')
export class SignalReviewController {
  constructor(private readonly signalReviewService: SignalReviewService) {}

  @Get('policy')
  getPolicy() {
    return this.signalReviewService.getReviewPolicy();
  }

  @Put('policy')
  updatePolicy(@Body() body: unknown) {
    return this.signalReviewService.updateReviewPolicy(body);
  }

  @Get()
  listReviews(@Req() req: { user?: { email: string; role: 'admin' | 'operator' | 'viewer' } }) {
    return this.signalReviewService.listReviews(req.user?.email, req.user?.role);
  }

  @Post()
  reviewSignal(@Body() body: unknown, @Req() req: { user?: { email: string } }) {
    return this.signalReviewService.reviewSignal(body, req.user?.email ?? null);
  }
}