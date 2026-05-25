import { Global, Module } from '@nestjs/common';
import { AppConfigService } from './config.service';
import { DatabaseService } from './database.service';
import { EventBusService } from './event-bus.service';

@Global()
@Module({
  providers: [AppConfigService, DatabaseService, EventBusService],
  exports: [AppConfigService, DatabaseService, EventBusService],
})
export class InfrastructureModule {}