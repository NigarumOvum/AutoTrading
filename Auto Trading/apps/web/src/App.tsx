import { useEffect, useState } from 'react';
import type {
  AiReviewPolicySnapshot,
  AuthSession,
  ExchangeAccount,
  IngestionJob,
  MarketCandle,
  RiskDecision,
  RiskPolicy,
  StoredSignalReview,
  StrategyProfile,
  StrategyRun,
} from '@auto-trader/shared';

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001';
const aiBaseUrl = import.meta.env.VITE_AI_BASE_URL ?? 'http://localhost:8001';

const sectionStyle: React.CSSProperties = {
  border: '1px solid rgba(15, 23, 42, 0.12)',
  borderRadius: 18,
  padding: 20,
  background: 'rgba(255, 255, 255, 0.84)',
  boxShadow: '0 20px 40px rgba(15, 23, 42, 0.08)',
};

const pageStyle: React.CSSProperties = {
  minHeight: '100vh',
  fontFamily: 'ui-sans-serif, system-ui, sans-serif',
  background: 'linear-gradient(160deg, #eef6ff 0%, #f9efe3 45%, #f8fbf8 100%)',
  color: '#0f172a',
  padding: '32px 20px 64px',
};

const gridStyle: React.CSSProperties = {
  display: 'grid',
  gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
  gap: 20,
};

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '12px 14px',
  borderRadius: 12,
  border: '1px solid rgba(15, 23, 42, 0.12)',
  fontSize: 14,
  boxSizing: 'border-box',
};

const buttonStyle: React.CSSProperties = {
  border: 0,
  borderRadius: 12,
  padding: '12px 16px',
  background: '#0f172a',
  color: '#fff',
  fontWeight: 600,
  cursor: 'pointer',
};

type HealthState = {
  api: string;
  ai: string;
};

type DashboardPayload = {
  health: {
    status: string;
    service: string;
    persistenceMode: string;
    eventBusStatus: string;
  };
  counts: {
    exchangeAccounts: number;
    ingestionJobs: number;
    riskPolicies: number;
    activeHalts: number;
    riskDecisions: number;
    signalReviews: number;
    strategyRuns: number;
  };
  recentExchangeAccounts: ExchangeAccount[];
  recentIngestionJobs: IngestionJob[];
  activeRiskPolicy: RiskPolicy | null;
  recentRiskDecisions: RiskDecision[];
  recentSignalReviews: StoredSignalReview[];
  recentStrategyRuns: StrategyRun[];
  recentHalts: Array<{ id: string; scope: string; reason: string; active: boolean; createdAt: string }>;
  aiReviewPolicy: AiReviewPolicySnapshot;
  availableStrategyProfiles: StrategyProfile[];
  supportedMarkets: Array<{ symbol: string; source: string; status: string }>;
  latestCandles: MarketCandle[];
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
    ...init,
  });

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed with status ${response.status}`);
  }

  return (await response.json()) as T;
}

export function App() {
  const [dashboard, setDashboard] = useState<DashboardPayload | null>(null);
  const [health, setHealth] = useState<HealthState>({ api: 'loading', ai: 'loading' });
  const [authReady, setAuthReady] = useState(false);
  const [authSession, setAuthSession] = useState<AuthSession | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loginForm, setLoginForm] = useState({ email: '', password: '' });
  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [exchangeForm, setExchangeForm] = useState({
    exchange: 'binance',
    accountLabel: 'Primary paper account',
    environment: 'paper',
    apiKey: 'demo-api-key',
    apiSecret: 'demo-api-secret',
    canRead: true,
    canTrade: true,
    canWithdraw: false,
  });
  const [ingestionForm, setIngestionForm] = useState({ market: 'BTC-USDT', interval: '1h', source: 'binance' });
  const [policyForm, setPolicyForm] = useState({
    name: 'Controlled bootstrap policy',
    maxDailyDrawdownPercent: 5,
    maxPositionExposurePercent: 25,
    maxOpenPositions: 5,
    tradingEnabled: true,
  });
  const [riskForm, setRiskForm] = useState({
    market: 'BTC-USDT',
    action: 'buy',
    currentExposurePercent: 5,
    proposedExposurePercent: 10,
    dailyPnlPercent: -1,
    openPositionsCount: 1,
    isNewPosition: true,
  });
  const [haltReason, setHaltReason] = useState('Manual operator halt');
  const [signalReviewForm, setSignalReviewForm] = useState({
    market: 'BTC-USDT',
    strategyName: 'trend-following-v1',
    signal: 'buy',
    confidence: 0.62,
  });
  const [strategyForm, setStrategyForm] = useState({
    market: 'BTC-USDT',
    interval: '1h',
    strategyName: 'mean-reversion-v1',
    strategyProfileId: 'mean-reversion',
    lookback: 20,
    buyThresholdPercent: 0.4,
    sellThresholdPercent: 0.4,
    proposedExposurePercent: 10,
    currentExposurePercent: 0,
    openPositionsCount: 0,
    dailyPnlPercent: 0,
    isNewPosition: true,
  });
  const [aiPolicyForm, setAiPolicyForm] = useState({
    minConfidence: 0.55,
    alignmentConfidence: 0.45,
    lowVolatilityActionableConfidence: 0.45,
    autoApproveLowVolatilityActionable: true,
    allowHighVolatilityApproval: false,
  });

  async function loadDashboard() {
    const data = await requestJson<DashboardPayload>(`${apiBaseUrl}/dashboard`);
    setDashboard(data);
  }

  useEffect(() => {
    void (async () => {
      try {
        const [apiHealth, aiHealth] = await Promise.allSettled([
          requestJson<{ status: string }>(`${apiBaseUrl}/health`),
          requestJson<{ status: string }>(`${aiBaseUrl}/health`),
        ]);

        setHealth({
          api: apiHealth.status === 'fulfilled' ? apiHealth.value.status : 'offline',
          ai: aiHealth.status === 'fulfilled' ? aiHealth.value.status : 'offline',
        });
      } catch (loadError) {
        setError(loadError instanceof Error ? loadError.message : 'Failed to load dashboard');
      } finally {
        try {
          const session = await requestJson<AuthSession>(`${apiBaseUrl}/auth/me`);
          setAuthSession(session);
          await loadDashboard();
        } catch {
          setAuthSession(null);
        }

        setAuthReady(true);
      }
    })();
  }, []);

  useEffect(() => {
    if (!dashboard?.aiReviewPolicy) {
      return;
    }

    setAiPolicyForm({
      minConfidence: dashboard.aiReviewPolicy.minConfidence,
      alignmentConfidence: dashboard.aiReviewPolicy.alignmentConfidence,
      lowVolatilityActionableConfidence: dashboard.aiReviewPolicy.lowVolatilityActionableConfidence,
      autoApproveLowVolatilityActionable: dashboard.aiReviewPolicy.autoApproveLowVolatilityActionable,
      allowHighVolatilityApproval: dashboard.aiReviewPolicy.allowHighVolatilityApproval,
    });
  }, [dashboard?.aiReviewPolicy]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setNotice(null);

    try {
      await action();
      await loadDashboard();
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  }

  const metrics = [
    { label: 'API status', value: health.api },
    { label: 'AI status', value: health.ai },
    { label: 'Persistence', value: dashboard?.health.persistenceMode ?? 'unknown' },
    { label: 'Event bus', value: dashboard?.health.eventBusStatus ?? 'unknown' },
  ];
  const reviewById = new Map((dashboard?.recentSignalReviews ?? []).map((review) => [review.id, review]));
  const riskDecisionById = new Map((dashboard?.recentRiskDecisions ?? []).map((decision) => [decision.id, decision]));
  const authRole = authSession?.role;
  const canWrite = authRole === 'admin' || authRole === 'operator';
  const canManagePolicy = authRole === 'admin';

  if (!authReady) {
    return (
      <main style={pageStyle}>
        <div style={{ maxWidth: 720, margin: '0 auto' }}>
          <section style={{ ...sectionStyle, padding: 28 }}>
            <h1 style={{ margin: 0, fontSize: 32 }}>Loading control plane</h1>
          </section>
        </div>
      </main>
    );
  }

  if (!authSession) {
    return (
      <main style={pageStyle}>
        <div style={{ maxWidth: 720, margin: '0 auto', display: 'grid', gap: 24 }}>
          <section style={{ ...sectionStyle, padding: 28 }}>
            <p style={{ textTransform: 'uppercase', letterSpacing: 2, fontSize: 12, margin: 0, color: '#b45309' }}>
              Auto Trader Control Plane
            </p>
            <h1 style={{ fontSize: 'clamp(2.2rem, 6vw, 4rem)', lineHeight: 1, margin: '12px 0 16px' }}>
              Sign in before touching live controls.
            </h1>
            <p style={{ margin: 0, lineHeight: 1.6 }}>
              Access to the dashboard is now session-gated. Use the configured admin credentials for this environment.
            </p>
          </section>

          {error ? (
            <section style={{ ...sectionStyle, borderColor: 'rgba(185, 28, 28, 0.24)', color: '#991b1b' }}>
              {error}
            </section>
          ) : null}

          <section style={gridStyle}>
            {[
              { label: 'API status', value: health.api },
              { label: 'AI status', value: health.ai },
            ].map((metric) => (
              <article key={metric.label} style={sectionStyle}>
                <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>{metric.label}</p>
                <strong style={{ display: 'block', marginTop: 10, fontSize: 24 }}>{metric.value}</strong>
              </article>
            ))}
          </section>

          <section style={{ ...sectionStyle, display: 'grid', gap: 16 }}>
            <label>
              Email
              <input style={inputStyle} value={loginForm.email} onChange={(event) => setLoginForm({ ...loginForm, email: event.target.value })} />
            </label>
            <label>
              Password
              <input style={inputStyle} type="password" value={loginForm.password} onChange={(event) => setLoginForm({ ...loginForm, password: event.target.value })} />
            </label>
            <button
              style={buttonStyle}
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  const session = await requestJson<AuthSession>(`${apiBaseUrl}/auth/login`, {
                    method: 'POST',
                    body: JSON.stringify(loginForm),
                  });
                  setAuthSession(session);
                  setNotice(`Signed in as ${session.email}.`);
                  await loadDashboard();
                })
              }
            >
              Sign in
            </button>
          </section>
        </div>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <div style={{ maxWidth: 1160, margin: '0 auto', display: 'grid', gap: 24 }}>
        <section style={{ ...sectionStyle, padding: 28 }}>
          <p style={{ textTransform: 'uppercase', letterSpacing: 2, fontSize: 12, margin: 0, color: '#b45309' }}>
            Auto Trader Control Plane
          </p>
          <h1 style={{ fontSize: 'clamp(2.5rem, 6vw, 4.6rem)', lineHeight: 1, margin: '12px 0 16px' }}>
            AI-assisted trading with hard risk controls.
          </h1>
          <p style={{ maxWidth: 760, fontSize: 18, lineHeight: 1.6, margin: 0 }}>
            The dashboard is now wired to the control plane. It shows service health, lets you register credentials, queue
            ingestion jobs, create risk policies, and evaluate orders against deterministic controls.
          </p>
          <div style={{ marginTop: 20, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <span style={{ color: '#475569', fontSize: 14 }}>Signed in as {authSession.email} · role {authSession.role}</span>
            <button
              style={{ ...buttonStyle, background: '#475569' }}
              disabled={busy}
              onClick={() =>
                void runAction(async () => {
                  await requestJson(`${apiBaseUrl}/auth/logout`, { method: 'POST' });
                  setAuthSession(null);
                  setDashboard(null);
                  setNotice('Signed out.');
                })
              }
            >
              Sign out
            </button>
          </div>
          {!canWrite ? <p style={{ marginTop: 12, color: '#92400e', fontSize: 14 }}>This session is read-only. You can inspect state, but order, policy, and account mutations are blocked.</p> : null}
        </section>

        {error ? (
          <section style={{ ...sectionStyle, borderColor: 'rgba(185, 28, 28, 0.24)', color: '#991b1b' }}>
            {error}
          </section>
        ) : null}

        {notice ? (
          <section style={{ ...sectionStyle, borderColor: 'rgba(21, 128, 61, 0.24)', color: '#166534' }}>
            {notice}
          </section>
        ) : null}

        <section style={gridStyle}>
          {metrics.map((metric) => (
            <article key={metric.label} style={sectionStyle}>
              <p style={{ margin: 0, color: '#475569', fontSize: 14 }}>{metric.label}</p>
              <strong style={{ display: 'block', marginTop: 10, fontSize: 24 }}>{metric.value}</strong>
            </article>
          ))}
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 16 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Live system snapshot</h2>
          <div style={gridStyle}>
            <article>
              <strong>Exchange accounts</strong>
              <p>{dashboard?.counts.exchangeAccounts ?? 0} credentials registered.</p>
            </article>
            <article>
              <strong>Ingestion jobs</strong>
              <p>{dashboard?.counts.ingestionJobs ?? 0} jobs queued or recorded.</p>
            </article>
            <article>
              <strong>Risk policies</strong>
              <p>{dashboard?.counts.riskPolicies ?? 0} policy versions available.</p>
            </article>
            <article>
              <strong>Active halts</strong>
              <p>{dashboard?.counts.activeHalts ?? 0} active safety stops.</p>
            </article>
            <article>
              <strong>AI reviews</strong>
              <p>{dashboard?.counts.signalReviews ?? 0} review artifacts stored.</p>
            </article>
            <article>
              <strong>Strategy runs</strong>
              <p>{dashboard?.counts.strategyRuns ?? 0} automated evaluations recorded.</p>
            </article>
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Account security</h2>
          <p style={{ margin: 0, color: '#475569', lineHeight: 1.6 }}>
            Password changes invalidate older sessions for this account and issue a fresh secure cookie.
          </p>
          <div style={gridStyle}>
            <label>
              Current password
              <input
                style={inputStyle}
                type="password"
                value={passwordForm.currentPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value })}
              />
            </label>
            <label>
              New password
              <input
                style={inputStyle}
                type="password"
                value={passwordForm.newPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value })}
              />
            </label>
            <label>
              Confirm new password
              <input
                style={inputStyle}
                type="password"
                value={passwordForm.confirmPassword}
                onChange={(event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value })}
              />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              style={buttonStyle}
              disabled={busy}
              onClick={() => {
                if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                  setError('New password confirmation does not match.');
                  setNotice(null);
                  return;
                }

                void runAction(async () => {
                  const session = await requestJson<AuthSession>(`${apiBaseUrl}/auth/change-password`, {
                    method: 'POST',
                    body: JSON.stringify({
                      currentPassword: passwordForm.currentPassword,
                      newPassword: passwordForm.newPassword,
                    }),
                  });
                  setAuthSession(session);
                  setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
                  setNotice('Password updated. Older sessions for this account were invalidated.');
                });
              }}
            >
              Change password
            </button>
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Exchange credentials</h2>
          <div style={gridStyle}>
            <label>
              Exchange
              <input style={inputStyle} value={exchangeForm.exchange} onChange={(event) => setExchangeForm({ ...exchangeForm, exchange: event.target.value })} />
            </label>
            <label>
              Label
              <input style={inputStyle} value={exchangeForm.accountLabel} onChange={(event) => setExchangeForm({ ...exchangeForm, accountLabel: event.target.value })} />
            </label>
            <label>
              Environment
              <select style={inputStyle} value={exchangeForm.environment} onChange={(event) => setExchangeForm({ ...exchangeForm, environment: event.target.value })}>
                <option value="paper">paper</option>
                <option value="live">live</option>
              </select>
            </label>
            <label>
              API key
              <input style={inputStyle} value={exchangeForm.apiKey} onChange={(event) => setExchangeForm({ ...exchangeForm, apiKey: event.target.value })} />
            </label>
            <label>
              API secret
              <input style={inputStyle} value={exchangeForm.apiSecret} onChange={(event) => setExchangeForm({ ...exchangeForm, apiSecret: event.target.value })} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <label><input type="checkbox" checked={exchangeForm.canRead} onChange={(event) => setExchangeForm({ ...exchangeForm, canRead: event.target.checked })} /> Read</label>
            <label><input type="checkbox" checked={exchangeForm.canTrade} onChange={(event) => setExchangeForm({ ...exchangeForm, canTrade: event.target.checked })} /> Trade</label>
            <label><input type="checkbox" checked={exchangeForm.canWithdraw} onChange={(event) => setExchangeForm({ ...exchangeForm, canWithdraw: event.target.checked })} /> Withdraw</label>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              style={buttonStyle}
              disabled={busy || !canWrite}
              onClick={() =>
                void runAction(async () => {
                  await requestJson(`${apiBaseUrl}/exchange-accounts`, {
                    method: 'POST',
                    body: JSON.stringify({
                      exchange: exchangeForm.exchange,
                      accountLabel: exchangeForm.accountLabel,
                      environment: exchangeForm.environment,
                      apiKey: exchangeForm.apiKey,
                      apiSecret: exchangeForm.apiSecret,
                      permissionProfile: {
                        canRead: exchangeForm.canRead,
                        canTrade: exchangeForm.canTrade,
                        canWithdraw: exchangeForm.canWithdraw,
                      },
                    }),
                  });
                })
              }
            >
              Register account
            </button>
          </div>
          <div style={gridStyle}>
            {(dashboard?.recentExchangeAccounts ?? []).map((account) => (
              <article key={account.id} style={{ ...sectionStyle, boxShadow: 'none' }}>
                <strong>{account.accountLabel}</strong>
                <p style={{ marginBottom: 8 }}>{account.exchange} · {account.environment} · {account.apiKeyMask}</p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>Owner: {account.ownerEmail ?? 'unassigned legacy record'}</p>
                <p style={{ marginTop: 0 }}>{account.validationStatus}: {account.validationMessage}</p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>{account.validationDetails.join(' ')}</p>
                <button
                  style={buttonStyle}
                  disabled={busy || !canWrite}
                  onClick={() =>
                    void runAction(async () => {
                      await requestJson(`${apiBaseUrl}/exchange-accounts/${account.id}/validate`, { method: 'POST' });
                    })
                  }
                >
                  Validate
                </button>
              </article>
            ))}
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Market ingestion</h2>
          <div style={gridStyle}>
            <label>
              Market
              <select style={inputStyle} value={ingestionForm.market} onChange={(event) => setIngestionForm({ ...ingestionForm, market: event.target.value })}>
                {(dashboard?.supportedMarkets ?? []).map((market) => (
                  <option key={market.symbol} value={market.symbol}>{market.symbol}</option>
                ))}
              </select>
            </label>
            <label>
              Interval
              <input style={inputStyle} value={ingestionForm.interval} onChange={(event) => setIngestionForm({ ...ingestionForm, interval: event.target.value })} />
            </label>
            <label>
              Source
              <input style={inputStyle} value={ingestionForm.source} onChange={(event) => setIngestionForm({ ...ingestionForm, source: event.target.value })} />
            </label>
          </div>
          <button
            style={buttonStyle}
            disabled={busy || !canWrite}
            onClick={() =>
              void runAction(async () => {
                await requestJson(`${apiBaseUrl}/ingestion-jobs`, {
                  method: 'POST',
                  body: JSON.stringify(ingestionForm),
                });
              })
            }
          >
            Queue ingestion job
          </button>
          <div style={gridStyle}>
            {(dashboard?.recentIngestionJobs ?? []).map((job) => (
              <article key={job.id} style={{ ...sectionStyle, boxShadow: 'none' }}>
                <strong>{job.market}</strong>
                <p style={{ marginBottom: 8 }}>{job.source} · {job.interval} · {job.status}</p>
                <p style={{ marginTop: 0 }}>{job.details.note}</p>
              </article>
            ))}
          </div>
          <div style={{ ...sectionStyle, boxShadow: 'none' }}>
            <strong>Latest fetched candles</strong>
            <div style={{ overflowX: 'auto', marginTop: 12 }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr>
                    <th style={{ textAlign: 'left', paddingBottom: 8 }}>Open time</th>
                    <th style={{ textAlign: 'left', paddingBottom: 8 }}>Open</th>
                    <th style={{ textAlign: 'left', paddingBottom: 8 }}>Close</th>
                    <th style={{ textAlign: 'left', paddingBottom: 8 }}>High</th>
                    <th style={{ textAlign: 'left', paddingBottom: 8 }}>Low</th>
                  </tr>
                </thead>
                <tbody>
                  {(dashboard?.latestCandles ?? []).slice(0, 8).map((candle) => (
                    <tr key={`${candle.market}-${candle.openTime}`}>
                      <td style={{ padding: '6px 0' }}>{new Date(candle.openTime).toLocaleString()}</td>
                      <td>{candle.open.toFixed(2)}</td>
                      <td>{candle.close.toFixed(2)}</td>
                      <td>{candle.high.toFixed(2)}</td>
                      <td>{candle.low.toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Strategy evaluation pipeline</h2>
          <div style={gridStyle}>
            <label>
              Market
              <select style={inputStyle} value={strategyForm.market} onChange={(event) => setStrategyForm({ ...strategyForm, market: event.target.value })}>
                {(dashboard?.supportedMarkets ?? []).map((market) => (
                  <option key={market.symbol} value={market.symbol}>{market.symbol}</option>
                ))}
              </select>
            </label>
            <label>
              Interval
              <input style={inputStyle} value={strategyForm.interval} onChange={(event) => setStrategyForm({ ...strategyForm, interval: event.target.value })} />
            </label>
            <label>
              Strategy name
              <input style={inputStyle} value={strategyForm.strategyName} onChange={(event) => setStrategyForm({ ...strategyForm, strategyName: event.target.value })} />
            </label>
            <label>
              Strategy profile
              <select style={inputStyle} value={strategyForm.strategyProfileId} onChange={(event) => setStrategyForm({ ...strategyForm, strategyProfileId: event.target.value })}>
                {(dashboard?.availableStrategyProfiles ?? []).map((profile) => (
                  <option key={profile.id} value={profile.id}>{profile.name}</option>
                ))}
              </select>
            </label>
            <label>
              Lookback candles
              <input style={inputStyle} type="number" value={strategyForm.lookback} onChange={(event) => setStrategyForm({ ...strategyForm, lookback: Number(event.target.value) })} />
            </label>
            <label>
              Buy threshold %
              <input style={inputStyle} type="number" step="0.1" value={strategyForm.buyThresholdPercent} onChange={(event) => setStrategyForm({ ...strategyForm, buyThresholdPercent: Number(event.target.value) })} />
            </label>
            <label>
              Sell threshold %
              <input style={inputStyle} type="number" step="0.1" value={strategyForm.sellThresholdPercent} onChange={(event) => setStrategyForm({ ...strategyForm, sellThresholdPercent: Number(event.target.value) })} />
            </label>
            <label>
              Proposed exposure %
              <input style={inputStyle} type="number" value={strategyForm.proposedExposurePercent} onChange={(event) => setStrategyForm({ ...strategyForm, proposedExposurePercent: Number(event.target.value) })} />
            </label>
            <label>
              Current exposure %
              <input style={inputStyle} type="number" value={strategyForm.currentExposurePercent} onChange={(event) => setStrategyForm({ ...strategyForm, currentExposurePercent: Number(event.target.value) })} />
            </label>
            <label>
              Open positions
              <input style={inputStyle} type="number" value={strategyForm.openPositionsCount} onChange={(event) => setStrategyForm({ ...strategyForm, openPositionsCount: Number(event.target.value) })} />
            </label>
            <label>
              Daily PnL %
              <input style={inputStyle} type="number" value={strategyForm.dailyPnlPercent} onChange={(event) => setStrategyForm({ ...strategyForm, dailyPnlPercent: Number(event.target.value) })} />
            </label>
          </div>
          <label><input type="checkbox" checked={strategyForm.isNewPosition} onChange={(event) => setStrategyForm({ ...strategyForm, isNewPosition: event.target.checked })} /> New position</label>
          <button
            style={buttonStyle}
            disabled={busy || !canWrite}
            onClick={() =>
              void runAction(async () => {
                await requestJson(`${apiBaseUrl}/strategy-runs`, {
                  method: 'POST',
                  body: JSON.stringify(strategyForm),
                });
              })
            }
          >
            Run strategy
          </button>
          <div style={gridStyle}>
            {(dashboard?.recentStrategyRuns ?? []).map((run) => (
              <article key={run.id} style={{ ...sectionStyle, boxShadow: 'none' }}>
                {(() => {
                  const review = run.reviewId ? reviewById.get(run.reviewId) : undefined;
                  const riskDecision = run.riskDecisionId ? riskDecisionById.get(run.riskDecisionId) : undefined;

                  return (
                    <>
                <strong>{run.strategyName} · {run.signal}</strong>
                <p style={{ marginBottom: 8 }}>{run.market} · confidence {run.confidence.toFixed(2)}</p>
                <p style={{ marginTop: 0 }}>{run.summary}</p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
                  Risk handoff: {run.riskApproved === null ? 'not sent' : run.riskApproved ? 'approved' : 'rejected'}
                </p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
                  Profile {run.strategyProfileId} · move {run.changePercent.toFixed(3)}% · {run.candlesAnalyzed} candles
                </p>
                {review ? (
                  <>
                    <p style={{ marginTop: 0, color: review.approvedForRiskEvaluation ? '#166534' : '#991b1b', fontSize: 13 }}>
                      AI review: {review.approvedForRiskEvaluation ? 'approved for risk evaluation' : 'blocked before risk evaluation'}
                    </p>
                    <p style={{ marginTop: 0, fontSize: 13 }}>{review.detectedTrend} trend · {review.volatilityLevel} volatility</p>
                    <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>{review.rationale}</p>
                  </>
                ) : null}
                {riskDecision ? (
                  <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
                    Order {riskDecision.orderProposal.action} at {riskDecision.orderProposal.proposedExposurePercent}% proposed exposure against policy {riskDecision.policySnapshot.name}.
                  </p>
                ) : null}
                    </>
                  );
                })()}
              </article>
            ))}
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>Risk policy and evaluation</h2>
          <div style={gridStyle}>
            <label>
              Policy name
              <input style={inputStyle} value={policyForm.name} onChange={(event) => setPolicyForm({ ...policyForm, name: event.target.value })} />
            </label>
            <label>
              Max daily drawdown %
              <input style={inputStyle} type="number" value={policyForm.maxDailyDrawdownPercent} onChange={(event) => setPolicyForm({ ...policyForm, maxDailyDrawdownPercent: Number(event.target.value) })} />
            </label>
            <label>
              Max position exposure %
              <input style={inputStyle} type="number" value={policyForm.maxPositionExposurePercent} onChange={(event) => setPolicyForm({ ...policyForm, maxPositionExposurePercent: Number(event.target.value) })} />
            </label>
            <label>
              Max open positions
              <input style={inputStyle} type="number" value={policyForm.maxOpenPositions} onChange={(event) => setPolicyForm({ ...policyForm, maxOpenPositions: Number(event.target.value) })} />
            </label>
            <label>
              Trading enabled
              <select style={inputStyle} value={policyForm.tradingEnabled ? 'true' : 'false'} onChange={(event) => setPolicyForm({ ...policyForm, tradingEnabled: event.target.value === 'true' })}>
                <option value="true">true</option>
                <option value="false">false</option>
              </select>
            </label>
          </div>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <button
              style={buttonStyle}
              disabled={busy || !canManagePolicy}
              onClick={() =>
                void runAction(async () => {
                  await requestJson(`${apiBaseUrl}/risk/policies`, {
                    method: 'POST',
                    body: JSON.stringify(policyForm),
                  });
                })
              }
            >
              Create policy
            </button>
            <button
              style={{ ...buttonStyle, background: '#991b1b' }}
              disabled={busy || !canManagePolicy}
              onClick={() =>
                void runAction(async () => {
                  await requestJson(`${apiBaseUrl}/risk/halt`, {
                    method: 'POST',
                    body: JSON.stringify({ scope: 'global', reason: haltReason }),
                  });
                })
              }
            >
              Trigger halt
            </button>
          </div>
          <label>
            Halt reason
            <input style={inputStyle} value={haltReason} onChange={(event) => setHaltReason(event.target.value)} />
          </label>
          <div style={{ ...sectionStyle, boxShadow: 'none' }}>
            <strong>Active policy</strong>
            <p style={{ marginBottom: 0 }}>
              {dashboard?.activeRiskPolicy
                ? `${dashboard.activeRiskPolicy.name} · drawdown ${dashboard.activeRiskPolicy.maxDailyDrawdownPercent}% · exposure ${dashboard.activeRiskPolicy.maxPositionExposurePercent}%`
                : 'No policy found.'}
            </p>
          </div>
          <div style={gridStyle}>
            <label>
              Market
              <input style={inputStyle} value={riskForm.market} onChange={(event) => setRiskForm({ ...riskForm, market: event.target.value })} />
            </label>
            <label>
              Action
              <select style={inputStyle} value={riskForm.action} onChange={(event) => setRiskForm({ ...riskForm, action: event.target.value })}>
                <option value="buy">buy</option>
                <option value="sell">sell</option>
                <option value="reduce">reduce</option>
                <option value="exit">exit</option>
                <option value="hold">hold</option>
              </select>
            </label>
            <label>
              Current exposure %
              <input style={inputStyle} type="number" value={riskForm.currentExposurePercent} onChange={(event) => setRiskForm({ ...riskForm, currentExposurePercent: Number(event.target.value) })} />
            </label>
            <label>
              Proposed exposure %
              <input style={inputStyle} type="number" value={riskForm.proposedExposurePercent} onChange={(event) => setRiskForm({ ...riskForm, proposedExposurePercent: Number(event.target.value) })} />
            </label>
            <label>
              Daily PnL %
              <input style={inputStyle} type="number" value={riskForm.dailyPnlPercent} onChange={(event) => setRiskForm({ ...riskForm, dailyPnlPercent: Number(event.target.value) })} />
            </label>
            <label>
              Open positions
              <input style={inputStyle} type="number" value={riskForm.openPositionsCount} onChange={(event) => setRiskForm({ ...riskForm, openPositionsCount: Number(event.target.value) })} />
            </label>
          </div>
          <label><input type="checkbox" checked={riskForm.isNewPosition} onChange={(event) => setRiskForm({ ...riskForm, isNewPosition: event.target.checked })} /> New position</label>
          <button
            style={buttonStyle}
            disabled={busy || !canWrite}
            onClick={() =>
              void runAction(async () => {
                await requestJson(`${apiBaseUrl}/risk/evaluate-order`, {
                  method: 'POST',
                  body: JSON.stringify(riskForm),
                });
              })
            }
          >
            Evaluate order
          </button>
          <div style={gridStyle}>
            {(dashboard?.recentRiskDecisions ?? []).map((decision) => (
              <article key={decision.id} style={{ ...sectionStyle, boxShadow: 'none' }}>
                <strong>{decision.orderProposal.market} · {decision.orderProposal.action}</strong>
                <p style={{ marginBottom: 8 }}>{decision.approved ? 'approved' : 'rejected'}</p>
                <p style={{ marginTop: 0 }}>{decision.rejectionReasons[0] ?? 'No violations.'}</p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
                  Exposure {decision.orderProposal.currentExposurePercent}% to {decision.orderProposal.proposedExposurePercent}% · {decision.orderProposal.openPositionsCount} open positions
                </p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
                  Policy {decision.policySnapshot.name}: drawdown {decision.policySnapshot.maxDailyDrawdownPercent}% · exposure {decision.policySnapshot.maxPositionExposurePercent}%
                </p>
              </article>
            ))}
          </div>
        </section>

        <section style={{ ...sectionStyle, display: 'grid', gap: 18 }}>
          <h2 style={{ margin: 0, fontSize: 24 }}>AI signal review</h2>
          <div style={{ ...sectionStyle, boxShadow: 'none' }}>
            <strong>Active review policy</strong>
            <p style={{ marginBottom: 8 }}>
              Source {dashboard?.aiReviewPolicy.source ?? 'unknown'} · minimum {((dashboard?.aiReviewPolicy.minConfidence ?? 0) * 100).toFixed(0)}% · aligned {((dashboard?.aiReviewPolicy.alignmentConfidence ?? 0) * 100).toFixed(0)}%
            </p>
            <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>
              Low-volatility actionable threshold {((dashboard?.aiReviewPolicy.lowVolatilityActionableConfidence ?? 0) * 100).toFixed(0)}% · auto-approve low-volatility signals {dashboard?.aiReviewPolicy.autoApproveLowVolatilityActionable ? 'enabled' : 'disabled'} · high-volatility approval {dashboard?.aiReviewPolicy.allowHighVolatilityApproval ? 'allowed' : 'blocked'}
            </p>
            {dashboard?.aiReviewPolicy.detail ? <p style={{ marginTop: 0, color: '#92400e', fontSize: 13 }}>{dashboard.aiReviewPolicy.detail}</p> : null}
          </div>
          <div style={gridStyle}>
            <label>
              Minimum confidence
              <input style={inputStyle} type="number" step="0.01" min="0" max="1" value={aiPolicyForm.minConfidence} onChange={(event) => setAiPolicyForm({ ...aiPolicyForm, minConfidence: Number(event.target.value) })} />
            </label>
            <label>
              Alignment confidence
              <input style={inputStyle} type="number" step="0.01" min="0" max="1" value={aiPolicyForm.alignmentConfidence} onChange={(event) => setAiPolicyForm({ ...aiPolicyForm, alignmentConfidence: Number(event.target.value) })} />
            </label>
            <label>
              Low-volatility actionable confidence
              <input style={inputStyle} type="number" step="0.01" min="0" max="1" value={aiPolicyForm.lowVolatilityActionableConfidence} onChange={(event) => setAiPolicyForm({ ...aiPolicyForm, lowVolatilityActionableConfidence: Number(event.target.value) })} />
            </label>
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <label><input type="checkbox" checked={aiPolicyForm.autoApproveLowVolatilityActionable} onChange={(event) => setAiPolicyForm({ ...aiPolicyForm, autoApproveLowVolatilityActionable: event.target.checked })} /> Auto-approve low-volatility actionable signals</label>
            <label><input type="checkbox" checked={aiPolicyForm.allowHighVolatilityApproval} onChange={(event) => setAiPolicyForm({ ...aiPolicyForm, allowHighVolatilityApproval: event.target.checked })} /> Allow approval during high volatility</label>
          </div>
          <button
            style={buttonStyle}
            disabled={busy || !canManagePolicy}
            onClick={() =>
              void runAction(async () => {
                await requestJson(`${apiBaseUrl}/signal-review/policy`, {
                  method: 'PUT',
                  body: JSON.stringify(aiPolicyForm),
                });
              })
            }
          >
            Save AI review policy
          </button>
          <div style={gridStyle}>
            <label>
              Market
              <select style={inputStyle} value={signalReviewForm.market} onChange={(event) => setSignalReviewForm({ ...signalReviewForm, market: event.target.value })}>
                {(dashboard?.supportedMarkets ?? []).map((market) => (
                  <option key={market.symbol} value={market.symbol}>{market.symbol}</option>
                ))}
              </select>
            </label>
            <label>
              Strategy name
              <input style={inputStyle} value={signalReviewForm.strategyName} onChange={(event) => setSignalReviewForm({ ...signalReviewForm, strategyName: event.target.value })} />
            </label>
            <label>
              Signal
              <select style={inputStyle} value={signalReviewForm.signal} onChange={(event) => setSignalReviewForm({ ...signalReviewForm, signal: event.target.value })}>
                <option value="buy">buy</option>
                <option value="sell">sell</option>
                <option value="reduce">reduce</option>
                <option value="exit">exit</option>
                <option value="hold">hold</option>
              </select>
            </label>
            <label>
              Confidence
              <input style={inputStyle} type="number" step="0.01" min="0" max="1" value={signalReviewForm.confidence} onChange={(event) => setSignalReviewForm({ ...signalReviewForm, confidence: Number(event.target.value) })} />
            </label>
          </div>
          <button
            style={buttonStyle}
            disabled={busy || !canWrite}
            onClick={() =>
              void runAction(async () => {
                const candles = (dashboard?.latestCandles ?? []).filter((candle) => candle.market === signalReviewForm.market);
                const currentPrice = candles[0]?.close ?? 1;
                await requestJson(`${apiBaseUrl}/signal-review`, {
                  method: 'POST',
                  body: JSON.stringify({
                    market: signalReviewForm.market,
                    strategyName: signalReviewForm.strategyName,
                    signal: signalReviewForm.signal,
                    confidence: signalReviewForm.confidence,
                    currentPrice,
                    candles,
                  }),
                });
              })
            }
          >
            Review signal
          </button>
          <div style={gridStyle}>
            {(dashboard?.recentSignalReviews ?? []).map((review) => (
              <article key={review.id} style={{ ...sectionStyle, boxShadow: 'none' }}>
                <strong>{review.market} · {review.signal}</strong>
                <p style={{ marginBottom: 8 }}>{review.detectedTrend} trend · {review.volatilityLevel} volatility</p>
                <p style={{ marginTop: 0 }}>{review.summary}</p>
                <p style={{ marginTop: 0, color: review.approvedForRiskEvaluation ? '#166534' : '#991b1b', fontSize: 13 }}>
                  {review.approvedForRiskEvaluation ? 'Eligible for deterministic risk evaluation.' : 'Stopped before deterministic risk evaluation.'}
                </p>
                <p style={{ marginTop: 0, color: '#475569', fontSize: 13 }}>{review.rationale}</p>
              </article>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}