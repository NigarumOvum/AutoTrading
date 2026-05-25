import { Injectable, Logger, OnModuleDestroy } from '@nestjs/common';
import { createClient, type RedisClientType } from 'redis';
import { AppConfigService } from './config.service';

@Injectable()
export class EventBusService implements OnModuleDestroy {
  private readonly logger = new Logger(EventBusService.name);
  private client?: RedisClientType;
  private connectPromise?: Promise<boolean>;
  private disabled = false;

  constructor(private readonly config: AppConfigService) {}

  get status(): 'connected' | 'degraded' | 'idle' {
    if (this.client?.isOpen) {
      return 'connected';
    }

    return this.disabled ? 'degraded' : 'idle';
  }

  async publish(channel: string, payload: unknown): Promise<void> {
    const connected = await this.ensureConnected();

    if (!connected) {
      return;
    }

    await this.client!.publish(channel, JSON.stringify(payload));
  }

  private async ensureConnected(): Promise<boolean> {
    if (this.disabled) {
      return false;
    }

    if (this.client?.isOpen) {
      return true;
    }

    if (!this.connectPromise) {
      this.connectPromise = (async () => {
        try {
          this.client = createClient({ url: this.config.redisUrl });
          this.client.on('error', () => {
            this.disabled = true;
          });
          await Promise.race([
            this.client.connect(),
            new Promise<never>((_, reject) => {
              setTimeout(() => reject(new Error('Redis connection timeout.')), 2000);
            }),
          ]);
          return true;
        } catch (error) {
          this.disabled = true;
          if (this.client?.isOpen) {
            await this.client.quit();
          }
          this.logger.warn(`Redis disabled: ${error instanceof Error ? error.message : 'unknown error'}`);
          return false;
        }
      })();
    }

    return this.connectPromise;
  }

  async onModuleDestroy(): Promise<void> {
    if (this.client?.isOpen) {
      await this.client.quit();
    }
  }
}