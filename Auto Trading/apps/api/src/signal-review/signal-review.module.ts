import { Module } from '@nestjs/common';
import { SignalReviewController } from './signal-review.controller';
import { SignalReviewService } from './signal-review.service';

@Module({
  controllers: [SignalReviewController],
  providers: [SignalReviewService],
  exports: [SignalReviewService],
})
export class SignalReviewModule {}