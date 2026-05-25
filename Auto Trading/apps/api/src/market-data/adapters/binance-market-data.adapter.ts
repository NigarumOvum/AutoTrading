import { Injectable } from '@nestjs/common';
import { marketCandleSchema, type MarketCandle } from '@auto-trader/shared';

@Injectable()
export class BinanceMarketDataAdapter {
  async fetchCandles(market: string, interval: string, limit: number): Promise<{ candles: MarketCandle[]; mode: 'live' | 'fallback' }> {
    const symbol = market.replace('-', '').toUpperCase();

    try {
      const response = await Promise.race([
        fetch(`https://api.binance.com/api/v3/klines?symbol=${symbol}&interval=${interval}&limit=${limit}`, {
          signal: AbortSignal.timeout(12000),
        }),
        new Promise<Response>((_, reject) => {
          setTimeout(() => reject(new Error('Binance market data timeout.')), 5000);
        }),
      ]);

      if (!response.ok) {
        const message = await response.text();
        throw new Error(`Binance candle request failed: ${message || response.statusText}`);
      }

      const rows = (await response.json()) as Array<[
        number,
        string,
        string,
        string,
        string,
        string,
        number,
        string,
        number,
        string,
        string,
        string,
      ]>;

      return {
        candles: rows.map((row) =>
          marketCandleSchema.parse({
            market,
            interval,
            openTime: new Date(row[0]).toISOString(),
            closeTime: new Date(row[6]).toISOString(),
            open: Number(row[1]),
            high: Number(row[2]),
            low: Number(row[3]),
            close: Number(row[4]),
            volume: Number(row[5]),
            source: 'binance',
          }),
        ),
        mode: 'live',
      };
    } catch {
      return {
        candles: this.buildFallbackCandles(market, interval, Math.min(limit, 120)),
        mode: 'fallback',
      };
    }
  }

  private buildFallbackCandles(market: string, interval: string, limit: number): MarketCandle[] {
    const candles: MarketCandle[] = [];
    const closeStepMs = this.intervalToMs(interval);
    const endTime = Date.now();
    let price = 85000;

    for (let index = limit - 1; index >= 0; index -= 1) {
      const openTimeMs = endTime - closeStepMs * (index + 1);
      const closeTimeMs = openTimeMs + closeStepMs;
      const drift = Math.sin(index / 3) * 180;
      const open = price;
      const close = Math.max(100, open + drift);
      const high = Math.max(open, close) + 120;
      const low = Math.min(open, close) - 120;
      const volume = 12 + (index % 5) * 2.4;
      price = close;

      candles.push(
        marketCandleSchema.parse({
          market,
          interval,
          openTime: new Date(openTimeMs).toISOString(),
          closeTime: new Date(closeTimeMs).toISOString(),
          open,
          high,
          low,
          close,
          volume,
          source: 'binance-fallback',
        }),
      );
    }

    return candles;
  }

  private intervalToMs(interval: string): number {
    const unit = interval.slice(-1);
    const amount = Number(interval.slice(0, -1)) || 1;

    if (unit === 'm') {
      return amount * 60_000;
    }
    if (unit === 'h') {
      return amount * 3_600_000;
    }
    if (unit === 'd') {
      return amount * 86_400_000;
    }

    return 3_600_000;
  }
}