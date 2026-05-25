import assert from 'node:assert/strict';

type AuthSession = {
  email: string;
  role: string;
  expiresAt: string;
};

type AiReviewPolicy = {
  minConfidence: number;
  alignmentConfidence: number;
  lowVolatilityActionableConfidence: number;
  autoApproveLowVolatilityActionable: boolean;
  allowHighVolatilityApproval: boolean;
};

const apiBaseUrl = process.env.SMOKE_API_BASE_URL ?? 'http://localhost:3001';
const adminEmail = process.env.SMOKE_ADMIN_EMAIL ?? process.env.APP_ADMIN_EMAIL;
const adminPassword = process.env.SMOKE_ADMIN_PASSWORD ?? process.env.APP_ADMIN_PASSWORD;

async function requestJson<T>(path: string, init?: RequestInit, cookie?: string): Promise<{ data: T; cookie: string | null }> {
  const response = await fetch(`${apiBaseUrl}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(cookie ? { Cookie: cookie } : {}),
      ...(init?.headers ?? {}),
    },
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(`${path} failed: ${message || response.statusText}`);
  }

  const setCookieHeader = typeof (response.headers as Headers & { getSetCookie?: () => string[] }).getSetCookie === 'function'
    ? (response.headers as Headers & { getSetCookie: () => string[] }).getSetCookie()[0] ?? null
    : response.headers.get('set-cookie');

  return {
    data: (await response.json()) as T,
    cookie: setCookieHeader,
  };
}

async function main() {
  assert.ok(adminEmail, 'Set APP_ADMIN_EMAIL or SMOKE_ADMIN_EMAIL before running the live smoke test.');
  assert.ok(adminPassword, 'Set APP_ADMIN_PASSWORD or SMOKE_ADMIN_PASSWORD before running the live smoke test.');

  const login = await requestJson<AuthSession>('/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email: adminEmail, password: adminPassword }),
  });
  const session = login.data;
  const cookie = login.cookie;
  assert.ok(cookie, 'Expected login to set an authenticated session cookie.');
  const originalPassword = adminPassword;
  const rotatedPassword = `${adminPassword}-rotated!`;
  let passwordRotated = false;
  let activeCookie = cookie;

  const policy = (await requestJson<AiReviewPolicy>('/signal-review/policy', undefined, cookie)).data;
  const loweredPolicy: AiReviewPolicy = {
    ...policy,
    lowVolatilityActionableConfidence: Math.min(policy.lowVolatilityActionableConfidence, 0.35),
    autoApproveLowVolatilityActionable: true,
  };

  try {
    const health = (await requestJson<{ persistenceMode: string }>('/health')).data;
    assert.equal(health.persistenceMode, 'postgres');

    await requestJson('/ingestion-jobs', {
      method: 'POST',
      body: JSON.stringify({ market: 'BTC-USDT', interval: '1h', source: 'binance' }),
    }, cookie);

    await requestJson('/signal-review/policy', {
      method: 'PUT',
      body: JSON.stringify(loweredPolicy),
    }, cookie);

    const strategyName = `smoke-trend-${Date.now()}`;
    const run = (await requestJson<{ riskDecisionId: string | null; riskApproved: boolean | null; signal: string }>('/strategy-runs', {
      method: 'POST',
      body: JSON.stringify({
        market: 'BTC-USDT',
        interval: '1h',
        strategyName,
        strategyProfileId: 'trend-following',
        lookback: 24,
        buyThresholdPercent: 0.01,
        sellThresholdPercent: 0.01,
        proposedExposurePercent: 12,
        currentExposurePercent: 2,
        openPositionsCount: 1,
        dailyPnlPercent: 0.4,
        isNewPosition: true,
      }),
    }, cookie)).data;

    const decisions = (await requestJson<Array<{ id: string; approved: boolean }>>('/risk/decisions', undefined, cookie)).data;
    const dashboard = (await requestJson<{ counts: { riskDecisions: number }; recentStrategyRuns: Array<{ strategyName: string; riskDecisionId: string | null }> }>('/dashboard', undefined, cookie)).data;

    assert.equal(run.signal, 'buy');
    assert.equal(run.riskApproved, true);
    assert.ok(run.riskDecisionId, 'Expected a linked risk decision from the live smoke run.');
    assert.ok(decisions.some((decision) => decision.id === run.riskDecisionId && decision.approved));
    assert.ok(dashboard.counts.riskDecisions >= 1);
    assert.ok(dashboard.recentStrategyRuns.some((strategyRun) => strategyRun.strategyName === strategyName && strategyRun.riskDecisionId === run.riskDecisionId));

    const changedPassword = await requestJson<AuthSession>('/auth/change-password', {
      method: 'POST',
      body: JSON.stringify({
        currentPassword: originalPassword,
        newPassword: rotatedPassword,
      }),
    }, cookie);
    assert.equal(changedPassword.data.email, session.email);
    assert.ok(changedPassword.cookie, 'Expected password change to rotate the secure session cookie.');
    passwordRotated = true;
    activeCookie = changedPassword.cookie ?? activeCookie;

    const relogin = await requestJson<AuthSession>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: adminEmail, password: rotatedPassword }),
    });
    assert.ok(relogin.cookie, 'Expected rotated password to be accepted on a fresh login.');
    activeCookie = relogin.cookie ?? activeCookie;

    console.log('live-postgres-smoke: ok');
  } finally {
    await requestJson('/signal-review/policy', {
      method: 'PUT',
      body: JSON.stringify(policy),
    }, activeCookie);

    if (passwordRotated) {
      const restoredPassword = await requestJson<AuthSession>('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          currentPassword: rotatedPassword,
          newPassword: originalPassword,
        }),
      }, activeCookie);
      activeCookie = restoredPassword.cookie ?? activeCookie;

      await requestJson('/auth/logout', { method: 'POST' }, activeCookie);
      return;
    }

    await requestJson('/auth/logout', { method: 'POST' }, cookie);
  }
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});