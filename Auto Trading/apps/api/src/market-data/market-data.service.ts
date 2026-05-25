import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  candlesQuerySchema,
  ingestionJobCreateSchema,
  ingestionJobSchema,
  marketCandleSchema,
  marketSyncRequestSchema,
  type IngestionJob,
  type IngestionJobCreateInput,
  type MarketCandle,
  type MarketSyncRequest,
} from '@auto-trader/shared';
import { BinanceMarketDataAdapter } from './adapters/binance-market-data.adapter';
import { DatabaseService } from '../infrastructure/database.service';
import { EventBusService } from '../infrastructure/event-bus.service';

type IngestionJobRow = {
  id: string;
  market: string;
  interval: string;
  source: string;
  status: IngestionJob['status'];
  details: IngestionJob['details'];
  started_at: string | Date;
  completed_at: string | Date | null;
};

type MarketCandleRow = {
  market: string;
  interval: string;
  open_time: string | Date;
  close_time: string | Date;
  open: string | number;
  high: string | number;
  low: string | number;
  close: string | number;
  volume: string | number;
  source: string;
};

@Injectable()
export class MarketDataService {
  private readonly supportedMarkets = [
    { symbol: 'BTC-USDT', source: 'binance', status: 'ready' },
    { symbol: 'ETH-USDT', source: 'binance', status: 'ready' },
    { symbol: 'SOL-USDT', source: 'binance', status: 'ready' },
  ];

  constructor(
    private readonly database: DatabaseService,
    private readonly eventBus: EventBusService,
    private readonly binanceAdapter: BinanceMarketDataAdapter,
  ) {}

  listMarkets() {
    return this.supportedMarkets;
  }

  async listJobs(): Promise<IngestionJob[]> {
    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<IngestionJobRow>(
        `
          SELECT id, market, interval, source, status, details, started_at, completed_at
          FROM ingestion_jobs
          ORDER BY started_at DESC
        `,
      );
      return rows.map((row) => this.mapRow(row));
    }

    return [...this.database.getMemoryStore().ingestionJobs].reverse();
  }

  async getJob(id: string): Promise<IngestionJob | undefined> {
    const jobs = await this.listJobs();
    return jobs.find((job) => job.id === id);
  }

  async createSync(input: unknown): Promise<IngestionJob[]> {
    const payload = marketSyncRequestSchema.parse(input) as MarketSyncRequest;
    const jobs = await Promise.all(
      payload.markets.map((market) =>
        this.createJob({ market, interval: payload.interval, source: payload.source }),
      ),
    );

    return jobs;
  }

  async createJob(input: unknown): Promise<IngestionJob> {
    const payload = ingestionJobCreateSchema.parse(input) as IngestionJobCreateInput;
    const result = payload.source === 'binance'
      ? await this.binanceAdapter.fetchCandles(payload.market, payload.interval, 100)
      : { candles: [], mode: 'fallback' as const };
    const candles = result.candles;

    await this.storeCandles(candles);

    const job: IngestionJob = ingestionJobSchema.parse({
      id: randomUUID(),
      market: payload.market,
      interval: payload.interval,
      source: payload.source,
      status: 'completed',
      details: {
        candlesRequested: candles.length,
        note:
          candles.length > 0
            ? `Fetched ${candles.length} candles from ${payload.source}${result.mode === 'fallback' ? ' using fallback data.' : '.'}`
            : 'No candles fetched.',
      },
      startedAt: new Date().toISOString(),
      completedAt: new Date().toISOString(),
    });

    if (this.database.mode === 'postgres') {
      await this.database.query(
        `
          INSERT INTO ingestion_jobs (
            id,
            market,
            interval,
            source,
            status,
            details,
            started_at,
            completed_at
          ) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7, $8)
        `,
        [
          job.id,
          job.market,
          job.interval,
          job.source,
          job.status,
          JSON.stringify(job.details),
          job.startedAt,
          job.completedAt,
        ],
      );
    } else {
      this.database.getMemoryStore().ingestionJobs.push(job);
    }

    await this.eventBus.publish('market-data.ingestion-job.created', job);
    return job;
  }

  async listCandles(market: string, query: unknown): Promise<MarketCandle[]> {
    const parsedQuery = candlesQuerySchema.parse(query);

    if (this.database.mode === 'postgres') {
      const rows = await this.database.query<MarketCandleRow>(
        `
          SELECT market, interval, open_time, close_time, open, high, low, close, volume, source
          FROM market_candles
          WHERE market = $1 AND interval = $2
          ORDER BY open_time DESC
          LIMIT $3
        `,
        [market, parsedQuery.interval, parsedQuery.limit],
      );
      return rows.map((row) => this.mapCandleRow(row));
    }

    return this.database
      .getMemoryStore()
      .marketCandles
      .filter((candle) => candle.market === market && candle.interval === parsedQuery.interval)
      .slice(-parsedQuery.limit)
      .reverse();
  }

  private async storeCandles(candles: MarketCandle[]): Promise<void> {
    if (candles.length === 0) {
      return;
    }

    if (this.database.mode === 'postgres') {
      for (const candle of candles) {
        await this.database.query(
          `
            INSERT INTO market_candles (
              market,
              interval,
              open_time,
              close_time,
              open,
              high,
              low,
              close,
              volume,
              source
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            ON CONFLICT (market, interval, open_time, source)
            DO UPDATE SET
              close_time = EXCLUDED.close_time,
              open = EXCLUDED.open,
              high = EXCLUDED.high,
              low = EXCLUDED.low,
              close = EXCLUDED.close,
              volume = EXCLUDED.volume
          `,
          [
            candle.market,
            candle.interval,
            candle.openTime,
            candle.closeTime,
            candle.open,
            candle.high,
            candle.low,
            candle.close,
            candle.volume,
            candle.source,
          ],
        );
      }
      return;
    }

    const store = this.database.getMemoryStore().marketCandles;
    for (const candle of candles) {
      const index = store.findIndex(
        (item) =>
          item.market === candle.market &&
          item.interval === candle.interval &&
          item.openTime === candle.openTime &&
          item.source === candle.source,
      );

      if (index >= 0) {
        store[index] = candle;
      } else {
        store.push(marketCandleSchema.parse(candle));
      }
    }
  }

  private mapRow(row: IngestionJobRow): IngestionJob {
    return ingestionJobSchema.parse({
      id: row.id,
      market: row.market,
      interval: row.interval,
      source: row.source,
      status: row.status,
      details: row.details,
      startedAt: this.toIsoString(row.started_at),
      completedAt: row.completed_at ? this.toIsoString(row.completed_at) : null,
    });
  }

  private mapCandleRow(row: MarketCandleRow): MarketCandle {
    return marketCandleSchema.parse({
      market: row.market,
      interval: row.interval,
      openTime: this.toIsoString(row.open_time),
      closeTime: this.toIsoString(row.close_time),
      open: Number(row.open),
      high: Number(row.high),
      low: Number(row.low),
      close: Number(row.close),
      volume: Number(row.volume),
      source: row.source,
    });
  }

  private toIsoString(value: string | Date): string {
    return value instanceof Date ? value.toISOString() : value;
  }
}