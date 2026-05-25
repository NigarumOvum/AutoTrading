import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import type { MarketCandle } from '@auto-trader/shared';
import { AppConfigService } from '../src/infrastructure/config.service';
import { DatabaseService } from '../src/infrastructure/database.service';
import { MarketDataService } from '../src/market-data/market-data.service';
import { RiskService } from '../src/risk/risk.service';
import { SignalReviewService } from '../src/signal-review/signal-review.service';
import { StrategyRunsService } from '../src/strategy-runs/strategy-runs.service';

function buildCandles(limit: number): MarketCandle[] {
  const candles: MarketCandle[] = [];
  const baseTime = Date.UTC(2026, 3, 3, 0, 0, 0, 0);
  let price = 60000;

  for (let index = 0; index < limit; index += 1) {
    const openTime = new Date(baseTime + index * 3_600_000).toISOString();
    const closeTime = new Date(baseTime + (index + 1) * 3_600_000 - 1).toISOString();
    const open = price;
    const close = price + 120 + index * 2;
    const high = close + 45;
    const low = open - 35;
    const volume = 100 + index;
    price = close;

    candles.push({
      market: 'BTC-USDT',
      interval: '1h',
      openTime,
      closeTime,
      open,
      high,
      low,
      close,
      volume,
      source: 'integration-fixture',
    });
  }

  return candles;
}

async function main() {
  process.env.PERSISTENCE_MODE = 'memory';

  const aiServer = createServer(async (request, response) => {
    if (request.method === 'GET' && request.url === '/policy') {
      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify({
          minConfidence: 0.55,
          alignmentConfidence: 0.45,
          lowVolatilityActionableConfidence: 0.45,
          autoApproveLowVolatilityActionable: true,
          allowHighVolatilityApproval: false,
        }),
      );
      return;
    }

    if (request.method === 'POST' && request.url === '/signals/review') {
      const chunks: Buffer[] = [];
      for await (const chunk of request) {
        chunks.push(Buffer.from(chunk));
      }

      const payload = JSON.parse(Buffer.concat(chunks).toString('utf8')) as {
        market: string;
        strategy_name: string;
        signal: string;
        confidence: number;
        candles: Array<{ close: number }>;
      };

      response.writeHead(200, { 'Content-Type': 'application/json' });
      response.end(
        JSON.stringify({
          market: payload.market,
          strategyName: payload.strategy_name,
          signal: payload.signal,
          confidence: payload.confidence,
          approvedForRiskEvaluation: true,
          rationale: 'Integration fixture approved the signal for deterministic risk checks.',
          summary: `${payload.strategy_name} reviewed ${payload.candles.length} candles in the integration fixture.`,
          detectedTrend: 'bullish',
          volatilityLevel: 'low',
          generatedAt: new Date().toISOString(),
        }),
      );
      return;
    }

    response.writeHead(404);
    response.end();
  });

  aiServer.listen(0, '127.0.0.1');
  await once(aiServer, 'listening');
  const address = aiServer.address();
  if (!address || typeof address === 'string') {
    throw new Error('AI fixture server failed to bind to a TCP port.');
  }

  process.env.AI_SERVICE_BASE_URL = `http://127.0.0.1:${address.port}`;

  const config = new AppConfigService();
  const database = new DatabaseService(config);
  const noopEventBus = {
    status: 'degraded' as const,
    publish: async () => undefined,
  };
  const marketDataService = new MarketDataService(database, noopEventBus as never, {
    fetchCandles: async () => ({ candles: buildCandles(36), mode: 'fallback' as const }),
  } as never);
  const riskService = new RiskService(database, noopEventBus as never);
  const signalReviewService = new SignalReviewService(config, database, noopEventBus as never);
  const strategyRunsService = new StrategyRunsService(
    database,
    noopEventBus as never,
    marketDataService,
    signalReviewService,
    riskService,
  );

  await marketDataService.createJob({ market: 'BTC-USDT', interval: '1h', source: 'binance' });

  const run = await strategyRunsService.runStrategy({
    market: 'BTC-USDT',
    interval: '1h',
    strategyName: 'integration-trend-risk',
    strategyProfileId: 'trend-following',
    lookback: 24,
    buyThresholdPercent: 0.01,
    sellThresholdPercent: 0.01,
    proposedExposurePercent: 12,
    currentExposurePercent: 2,
    openPositionsCount: 1,
    dailyPnlPercent: 0.4,
    isNewPosition: true,
  });

  const reviews = await signalReviewService.listReviews();
  const decisions = await riskService.listDecisions();

  assert.equal(run.signal, 'buy');
  assert.equal(reviews.length, 1);
  assert.equal(reviews[0]?.approvedForRiskEvaluation, true);
  assert.ok(run.riskDecisionId, 'Strategy run should persist the linked risk decision id.');
  assert.equal(run.riskApproved, true);
  assert.deepEqual(run.orderProposal, {
    market: 'BTC-USDT',
    action: 'buy',
    currentExposurePercent: 2,
    proposedExposurePercent: 12,
    dailyPnlPercent: 0.4,
    openPositionsCount: 1,
    isNewPosition: true,
  });
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0]?.approved, true);
  assert.equal(decisions[0]?.orderProposal.market, 'BTC-USDT');

  aiServer.close();
  await once(aiServer, 'close');
  console.log('strategy-risk.integration: ok');
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});