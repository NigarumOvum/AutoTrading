import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
const apiBaseUrl = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:3001';
const aiBaseUrl = import.meta.env.VITE_AI_BASE_URL ?? 'http://localhost:8001';
const sectionStyle = {
    border: '1px solid rgba(15, 23, 42, 0.12)',
    borderRadius: 18,
    padding: 20,
    background: 'rgba(255, 255, 255, 0.84)',
    boxShadow: '0 20px 40px rgba(15, 23, 42, 0.08)',
};
const pageStyle = {
    minHeight: '100vh',
    fontFamily: 'ui-sans-serif, system-ui, sans-serif',
    background: 'linear-gradient(160deg, #eef6ff 0%, #f9efe3 45%, #f8fbf8 100%)',
    color: '#0f172a',
    padding: '32px 20px 64px',
};
const gridStyle = {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
    gap: 20,
};
const inputStyle = {
    width: '100%',
    padding: '12px 14px',
    borderRadius: 12,
    border: '1px solid rgba(15, 23, 42, 0.12)',
    fontSize: 14,
    boxSizing: 'border-box',
};
const buttonStyle = {
    border: 0,
    borderRadius: 12,
    padding: '12px 16px',
    background: '#0f172a',
    color: '#fff',
    fontWeight: 600,
    cursor: 'pointer',
};
async function requestJson(url, init) {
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
    return (await response.json());
}
export function App() {
    const [dashboard, setDashboard] = useState(null);
    const [health, setHealth] = useState({ api: 'loading', ai: 'loading' });
    const [authReady, setAuthReady] = useState(false);
    const [authSession, setAuthSession] = useState(null);
    const [error, setError] = useState(null);
    const [notice, setNotice] = useState(null);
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
        const data = await requestJson(`${apiBaseUrl}/dashboard`);
        setDashboard(data);
    }
    useEffect(() => {
        void (async () => {
            try {
                const [apiHealth, aiHealth] = await Promise.allSettled([
                    requestJson(`${apiBaseUrl}/health`),
                    requestJson(`${aiBaseUrl}/health`),
                ]);
                setHealth({
                    api: apiHealth.status === 'fulfilled' ? apiHealth.value.status : 'offline',
                    ai: aiHealth.status === 'fulfilled' ? aiHealth.value.status : 'offline',
                });
            }
            catch (loadError) {
                setError(loadError instanceof Error ? loadError.message : 'Failed to load dashboard');
            }
            finally {
                try {
                    const session = await requestJson(`${apiBaseUrl}/auth/me`);
                    setAuthSession(session);
                    await loadDashboard();
                }
                catch {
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
    async function runAction(action) {
        setBusy(true);
        setError(null);
        setNotice(null);
        try {
            await action();
            await loadDashboard();
        }
        catch (actionError) {
            setError(actionError instanceof Error ? actionError.message : 'Request failed');
        }
        finally {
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
        return (_jsx("main", { style: pageStyle, children: _jsx("div", { style: { maxWidth: 720, margin: '0 auto' }, children: _jsx("section", { style: { ...sectionStyle, padding: 28 }, children: _jsx("h1", { style: { margin: 0, fontSize: 32 }, children: "Loading control plane" }) }) }) }));
    }
    if (!authSession) {
        return (_jsx("main", { style: pageStyle, children: _jsxs("div", { style: { maxWidth: 720, margin: '0 auto', display: 'grid', gap: 24 }, children: [_jsxs("section", { style: { ...sectionStyle, padding: 28 }, children: [_jsx("p", { style: { textTransform: 'uppercase', letterSpacing: 2, fontSize: 12, margin: 0, color: '#b45309' }, children: "Auto Trader Control Plane" }), _jsx("h1", { style: { fontSize: 'clamp(2.2rem, 6vw, 4rem)', lineHeight: 1, margin: '12px 0 16px' }, children: "Sign in before touching live controls." }), _jsx("p", { style: { margin: 0, lineHeight: 1.6 }, children: "Access to the dashboard is now session-gated. Use the configured admin credentials for this environment." })] }), error ? (_jsx("section", { style: { ...sectionStyle, borderColor: 'rgba(185, 28, 28, 0.24)', color: '#991b1b' }, children: error })) : null, _jsx("section", { style: gridStyle, children: [
                            { label: 'API status', value: health.api },
                            { label: 'AI status', value: health.ai },
                        ].map((metric) => (_jsxs("article", { style: sectionStyle, children: [_jsx("p", { style: { margin: 0, color: '#475569', fontSize: 14 }, children: metric.label }), _jsx("strong", { style: { display: 'block', marginTop: 10, fontSize: 24 }, children: metric.value })] }, metric.label))) }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 16 }, children: [_jsxs("label", { children: ["Email", _jsx("input", { style: inputStyle, value: loginForm.email, onChange: (event) => setLoginForm({ ...loginForm, email: event.target.value }) })] }), _jsxs("label", { children: ["Password", _jsx("input", { style: inputStyle, type: "password", value: loginForm.password, onChange: (event) => setLoginForm({ ...loginForm, password: event.target.value }) })] }), _jsx("button", { style: buttonStyle, disabled: busy, onClick: () => void runAction(async () => {
                                    const session = await requestJson(`${apiBaseUrl}/auth/login`, {
                                        method: 'POST',
                                        body: JSON.stringify(loginForm),
                                    });
                                    setAuthSession(session);
                                    setNotice(`Signed in as ${session.email}.`);
                                    await loadDashboard();
                                }), children: "Sign in" })] })] }) }));
    }
    return (_jsx("main", { style: pageStyle, children: _jsxs("div", { style: { maxWidth: 1160, margin: '0 auto', display: 'grid', gap: 24 }, children: [_jsxs("section", { style: { ...sectionStyle, padding: 28 }, children: [_jsx("p", { style: { textTransform: 'uppercase', letterSpacing: 2, fontSize: 12, margin: 0, color: '#b45309' }, children: "Auto Trader Control Plane" }), _jsx("h1", { style: { fontSize: 'clamp(2.5rem, 6vw, 4.6rem)', lineHeight: 1, margin: '12px 0 16px' }, children: "AI-assisted trading with hard risk controls." }), _jsx("p", { style: { maxWidth: 760, fontSize: 18, lineHeight: 1.6, margin: 0 }, children: "The dashboard is now wired to the control plane. It shows service health, lets you register credentials, queue ingestion jobs, create risk policies, and evaluate orders against deterministic controls." }), _jsxs("div", { style: { marginTop: 20, display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }, children: [_jsxs("span", { style: { color: '#475569', fontSize: 14 }, children: ["Signed in as ", authSession.email, " \u00B7 role ", authSession.role] }), _jsx("button", { style: { ...buttonStyle, background: '#475569' }, disabled: busy, onClick: () => void runAction(async () => {
                                        await requestJson(`${apiBaseUrl}/auth/logout`, { method: 'POST' });
                                        setAuthSession(null);
                                        setDashboard(null);
                                        setNotice('Signed out.');
                                    }), children: "Sign out" })] }), !canWrite ? _jsx("p", { style: { marginTop: 12, color: '#92400e', fontSize: 14 }, children: "This session is read-only. You can inspect state, but order, policy, and account mutations are blocked." }) : null] }), error ? (_jsx("section", { style: { ...sectionStyle, borderColor: 'rgba(185, 28, 28, 0.24)', color: '#991b1b' }, children: error })) : null, notice ? (_jsx("section", { style: { ...sectionStyle, borderColor: 'rgba(21, 128, 61, 0.24)', color: '#166534' }, children: notice })) : null, _jsx("section", { style: gridStyle, children: metrics.map((metric) => (_jsxs("article", { style: sectionStyle, children: [_jsx("p", { style: { margin: 0, color: '#475569', fontSize: 14 }, children: metric.label }), _jsx("strong", { style: { display: 'block', marginTop: 10, fontSize: 24 }, children: metric.value })] }, metric.label))) }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 16 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Live system snapshot" }), _jsxs("div", { style: gridStyle, children: [_jsxs("article", { children: [_jsx("strong", { children: "Exchange accounts" }), _jsxs("p", { children: [dashboard?.counts.exchangeAccounts ?? 0, " credentials registered."] })] }), _jsxs("article", { children: [_jsx("strong", { children: "Ingestion jobs" }), _jsxs("p", { children: [dashboard?.counts.ingestionJobs ?? 0, " jobs queued or recorded."] })] }), _jsxs("article", { children: [_jsx("strong", { children: "Risk policies" }), _jsxs("p", { children: [dashboard?.counts.riskPolicies ?? 0, " policy versions available."] })] }), _jsxs("article", { children: [_jsx("strong", { children: "Active halts" }), _jsxs("p", { children: [dashboard?.counts.activeHalts ?? 0, " active safety stops."] })] }), _jsxs("article", { children: [_jsx("strong", { children: "AI reviews" }), _jsxs("p", { children: [dashboard?.counts.signalReviews ?? 0, " review artifacts stored."] })] }), _jsxs("article", { children: [_jsx("strong", { children: "Strategy runs" }), _jsxs("p", { children: [dashboard?.counts.strategyRuns ?? 0, " automated evaluations recorded."] })] })] })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Account security" }), _jsx("p", { style: { margin: 0, color: '#475569', lineHeight: 1.6 }, children: "Password changes invalidate older sessions for this account and issue a fresh secure cookie." }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Current password", _jsx("input", { style: inputStyle, type: "password", value: passwordForm.currentPassword, onChange: (event) => setPasswordForm({ ...passwordForm, currentPassword: event.target.value }) })] }), _jsxs("label", { children: ["New password", _jsx("input", { style: inputStyle, type: "password", value: passwordForm.newPassword, onChange: (event) => setPasswordForm({ ...passwordForm, newPassword: event.target.value }) })] }), _jsxs("label", { children: ["Confirm new password", _jsx("input", { style: inputStyle, type: "password", value: passwordForm.confirmPassword, onChange: (event) => setPasswordForm({ ...passwordForm, confirmPassword: event.target.value }) })] })] }), _jsx("div", { style: { display: 'flex', gap: 12, flexWrap: 'wrap' }, children: _jsx("button", { style: buttonStyle, disabled: busy, onClick: () => {
                                    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
                                        setError('New password confirmation does not match.');
                                        setNotice(null);
                                        return;
                                    }
                                    void runAction(async () => {
                                        const session = await requestJson(`${apiBaseUrl}/auth/change-password`, {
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
                                }, children: "Change password" }) })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Exchange credentials" }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Exchange", _jsx("input", { style: inputStyle, value: exchangeForm.exchange, onChange: (event) => setExchangeForm({ ...exchangeForm, exchange: event.target.value }) })] }), _jsxs("label", { children: ["Label", _jsx("input", { style: inputStyle, value: exchangeForm.accountLabel, onChange: (event) => setExchangeForm({ ...exchangeForm, accountLabel: event.target.value }) })] }), _jsxs("label", { children: ["Environment", _jsxs("select", { style: inputStyle, value: exchangeForm.environment, onChange: (event) => setExchangeForm({ ...exchangeForm, environment: event.target.value }), children: [_jsx("option", { value: "paper", children: "paper" }), _jsx("option", { value: "live", children: "live" })] })] }), _jsxs("label", { children: ["API key", _jsx("input", { style: inputStyle, value: exchangeForm.apiKey, onChange: (event) => setExchangeForm({ ...exchangeForm, apiKey: event.target.value }) })] }), _jsxs("label", { children: ["API secret", _jsx("input", { style: inputStyle, value: exchangeForm.apiSecret, onChange: (event) => setExchangeForm({ ...exchangeForm, apiSecret: event.target.value }) })] })] }), _jsxs("div", { style: { display: 'flex', gap: 16, flexWrap: 'wrap' }, children: [_jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: exchangeForm.canRead, onChange: (event) => setExchangeForm({ ...exchangeForm, canRead: event.target.checked }) }), " Read"] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: exchangeForm.canTrade, onChange: (event) => setExchangeForm({ ...exchangeForm, canTrade: event.target.checked }) }), " Trade"] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: exchangeForm.canWithdraw, onChange: (event) => setExchangeForm({ ...exchangeForm, canWithdraw: event.target.checked }) }), " Withdraw"] })] }), _jsx("div", { style: { display: 'flex', gap: 12, flexWrap: 'wrap' }, children: _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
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
                                }), children: "Register account" }) }), _jsx("div", { style: gridStyle, children: (dashboard?.recentExchangeAccounts ?? []).map((account) => (_jsxs("article", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsx("strong", { children: account.accountLabel }), _jsxs("p", { style: { marginBottom: 8 }, children: [account.exchange, " \u00B7 ", account.environment, " \u00B7 ", account.apiKeyMask] }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Owner: ", account.ownerEmail ?? 'unassigned legacy record'] }), _jsxs("p", { style: { marginTop: 0 }, children: [account.validationStatus, ": ", account.validationMessage] }), _jsx("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: account.validationDetails.join(' ') }), _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
                                            await requestJson(`${apiBaseUrl}/exchange-accounts/${account.id}/validate`, { method: 'POST' });
                                        }), children: "Validate" })] }, account.id))) })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Market ingestion" }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Market", _jsx("select", { style: inputStyle, value: ingestionForm.market, onChange: (event) => setIngestionForm({ ...ingestionForm, market: event.target.value }), children: (dashboard?.supportedMarkets ?? []).map((market) => (_jsx("option", { value: market.symbol, children: market.symbol }, market.symbol))) })] }), _jsxs("label", { children: ["Interval", _jsx("input", { style: inputStyle, value: ingestionForm.interval, onChange: (event) => setIngestionForm({ ...ingestionForm, interval: event.target.value }) })] }), _jsxs("label", { children: ["Source", _jsx("input", { style: inputStyle, value: ingestionForm.source, onChange: (event) => setIngestionForm({ ...ingestionForm, source: event.target.value }) })] })] }), _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
                                await requestJson(`${apiBaseUrl}/ingestion-jobs`, {
                                    method: 'POST',
                                    body: JSON.stringify(ingestionForm),
                                });
                            }), children: "Queue ingestion job" }), _jsx("div", { style: gridStyle, children: (dashboard?.recentIngestionJobs ?? []).map((job) => (_jsxs("article", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsx("strong", { children: job.market }), _jsxs("p", { style: { marginBottom: 8 }, children: [job.source, " \u00B7 ", job.interval, " \u00B7 ", job.status] }), _jsx("p", { style: { marginTop: 0 }, children: job.details.note })] }, job.id))) }), _jsxs("div", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsx("strong", { children: "Latest fetched candles" }), _jsx("div", { style: { overflowX: 'auto', marginTop: 12 }, children: _jsxs("table", { style: { width: '100%', borderCollapse: 'collapse' }, children: [_jsx("thead", { children: _jsxs("tr", { children: [_jsx("th", { style: { textAlign: 'left', paddingBottom: 8 }, children: "Open time" }), _jsx("th", { style: { textAlign: 'left', paddingBottom: 8 }, children: "Open" }), _jsx("th", { style: { textAlign: 'left', paddingBottom: 8 }, children: "Close" }), _jsx("th", { style: { textAlign: 'left', paddingBottom: 8 }, children: "High" }), _jsx("th", { style: { textAlign: 'left', paddingBottom: 8 }, children: "Low" })] }) }), _jsx("tbody", { children: (dashboard?.latestCandles ?? []).slice(0, 8).map((candle) => (_jsxs("tr", { children: [_jsx("td", { style: { padding: '6px 0' }, children: new Date(candle.openTime).toLocaleString() }), _jsx("td", { children: candle.open.toFixed(2) }), _jsx("td", { children: candle.close.toFixed(2) }), _jsx("td", { children: candle.high.toFixed(2) }), _jsx("td", { children: candle.low.toFixed(2) })] }, `${candle.market}-${candle.openTime}`))) })] }) })] })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Strategy evaluation pipeline" }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Market", _jsx("select", { style: inputStyle, value: strategyForm.market, onChange: (event) => setStrategyForm({ ...strategyForm, market: event.target.value }), children: (dashboard?.supportedMarkets ?? []).map((market) => (_jsx("option", { value: market.symbol, children: market.symbol }, market.symbol))) })] }), _jsxs("label", { children: ["Interval", _jsx("input", { style: inputStyle, value: strategyForm.interval, onChange: (event) => setStrategyForm({ ...strategyForm, interval: event.target.value }) })] }), _jsxs("label", { children: ["Strategy name", _jsx("input", { style: inputStyle, value: strategyForm.strategyName, onChange: (event) => setStrategyForm({ ...strategyForm, strategyName: event.target.value }) })] }), _jsxs("label", { children: ["Strategy profile", _jsx("select", { style: inputStyle, value: strategyForm.strategyProfileId, onChange: (event) => setStrategyForm({ ...strategyForm, strategyProfileId: event.target.value }), children: (dashboard?.availableStrategyProfiles ?? []).map((profile) => (_jsx("option", { value: profile.id, children: profile.name }, profile.id))) })] }), _jsxs("label", { children: ["Lookback candles", _jsx("input", { style: inputStyle, type: "number", value: strategyForm.lookback, onChange: (event) => setStrategyForm({ ...strategyForm, lookback: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Buy threshold %", _jsx("input", { style: inputStyle, type: "number", step: "0.1", value: strategyForm.buyThresholdPercent, onChange: (event) => setStrategyForm({ ...strategyForm, buyThresholdPercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Sell threshold %", _jsx("input", { style: inputStyle, type: "number", step: "0.1", value: strategyForm.sellThresholdPercent, onChange: (event) => setStrategyForm({ ...strategyForm, sellThresholdPercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Proposed exposure %", _jsx("input", { style: inputStyle, type: "number", value: strategyForm.proposedExposurePercent, onChange: (event) => setStrategyForm({ ...strategyForm, proposedExposurePercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Current exposure %", _jsx("input", { style: inputStyle, type: "number", value: strategyForm.currentExposurePercent, onChange: (event) => setStrategyForm({ ...strategyForm, currentExposurePercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Open positions", _jsx("input", { style: inputStyle, type: "number", value: strategyForm.openPositionsCount, onChange: (event) => setStrategyForm({ ...strategyForm, openPositionsCount: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Daily PnL %", _jsx("input", { style: inputStyle, type: "number", value: strategyForm.dailyPnlPercent, onChange: (event) => setStrategyForm({ ...strategyForm, dailyPnlPercent: Number(event.target.value) }) })] })] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: strategyForm.isNewPosition, onChange: (event) => setStrategyForm({ ...strategyForm, isNewPosition: event.target.checked }) }), " New position"] }), _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
                                await requestJson(`${apiBaseUrl}/strategy-runs`, {
                                    method: 'POST',
                                    body: JSON.stringify(strategyForm),
                                });
                            }), children: "Run strategy" }), _jsx("div", { style: gridStyle, children: (dashboard?.recentStrategyRuns ?? []).map((run) => (_jsx("article", { style: { ...sectionStyle, boxShadow: 'none' }, children: (() => {
                                    const review = run.reviewId ? reviewById.get(run.reviewId) : undefined;
                                    const riskDecision = run.riskDecisionId ? riskDecisionById.get(run.riskDecisionId) : undefined;
                                    return (_jsxs(_Fragment, { children: [_jsxs("strong", { children: [run.strategyName, " \u00B7 ", run.signal] }), _jsxs("p", { style: { marginBottom: 8 }, children: [run.market, " \u00B7 confidence ", run.confidence.toFixed(2)] }), _jsx("p", { style: { marginTop: 0 }, children: run.summary }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Risk handoff: ", run.riskApproved === null ? 'not sent' : run.riskApproved ? 'approved' : 'rejected'] }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Profile ", run.strategyProfileId, " \u00B7 move ", run.changePercent.toFixed(3), "% \u00B7 ", run.candlesAnalyzed, " candles"] }), review ? (_jsxs(_Fragment, { children: [_jsxs("p", { style: { marginTop: 0, color: review.approvedForRiskEvaluation ? '#166534' : '#991b1b', fontSize: 13 }, children: ["AI review: ", review.approvedForRiskEvaluation ? 'approved for risk evaluation' : 'blocked before risk evaluation'] }), _jsxs("p", { style: { marginTop: 0, fontSize: 13 }, children: [review.detectedTrend, " trend \u00B7 ", review.volatilityLevel, " volatility"] }), _jsx("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: review.rationale })] })) : null, riskDecision ? (_jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Order ", riskDecision.orderProposal.action, " at ", riskDecision.orderProposal.proposedExposurePercent, "% proposed exposure against policy ", riskDecision.policySnapshot.name, "."] })) : null] }));
                                })() }, run.id))) })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "Risk policy and evaluation" }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Policy name", _jsx("input", { style: inputStyle, value: policyForm.name, onChange: (event) => setPolicyForm({ ...policyForm, name: event.target.value }) })] }), _jsxs("label", { children: ["Max daily drawdown %", _jsx("input", { style: inputStyle, type: "number", value: policyForm.maxDailyDrawdownPercent, onChange: (event) => setPolicyForm({ ...policyForm, maxDailyDrawdownPercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Max position exposure %", _jsx("input", { style: inputStyle, type: "number", value: policyForm.maxPositionExposurePercent, onChange: (event) => setPolicyForm({ ...policyForm, maxPositionExposurePercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Max open positions", _jsx("input", { style: inputStyle, type: "number", value: policyForm.maxOpenPositions, onChange: (event) => setPolicyForm({ ...policyForm, maxOpenPositions: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Trading enabled", _jsxs("select", { style: inputStyle, value: policyForm.tradingEnabled ? 'true' : 'false', onChange: (event) => setPolicyForm({ ...policyForm, tradingEnabled: event.target.value === 'true' }), children: [_jsx("option", { value: "true", children: "true" }), _jsx("option", { value: "false", children: "false" })] })] })] }), _jsxs("div", { style: { display: 'flex', gap: 12, flexWrap: 'wrap' }, children: [_jsx("button", { style: buttonStyle, disabled: busy || !canManagePolicy, onClick: () => void runAction(async () => {
                                        await requestJson(`${apiBaseUrl}/risk/policies`, {
                                            method: 'POST',
                                            body: JSON.stringify(policyForm),
                                        });
                                    }), children: "Create policy" }), _jsx("button", { style: { ...buttonStyle, background: '#991b1b' }, disabled: busy || !canManagePolicy, onClick: () => void runAction(async () => {
                                        await requestJson(`${apiBaseUrl}/risk/halt`, {
                                            method: 'POST',
                                            body: JSON.stringify({ scope: 'global', reason: haltReason }),
                                        });
                                    }), children: "Trigger halt" })] }), _jsxs("label", { children: ["Halt reason", _jsx("input", { style: inputStyle, value: haltReason, onChange: (event) => setHaltReason(event.target.value) })] }), _jsxs("div", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsx("strong", { children: "Active policy" }), _jsx("p", { style: { marginBottom: 0 }, children: dashboard?.activeRiskPolicy
                                        ? `${dashboard.activeRiskPolicy.name} · drawdown ${dashboard.activeRiskPolicy.maxDailyDrawdownPercent}% · exposure ${dashboard.activeRiskPolicy.maxPositionExposurePercent}%`
                                        : 'No policy found.' })] }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Market", _jsx("input", { style: inputStyle, value: riskForm.market, onChange: (event) => setRiskForm({ ...riskForm, market: event.target.value }) })] }), _jsxs("label", { children: ["Action", _jsxs("select", { style: inputStyle, value: riskForm.action, onChange: (event) => setRiskForm({ ...riskForm, action: event.target.value }), children: [_jsx("option", { value: "buy", children: "buy" }), _jsx("option", { value: "sell", children: "sell" }), _jsx("option", { value: "reduce", children: "reduce" }), _jsx("option", { value: "exit", children: "exit" }), _jsx("option", { value: "hold", children: "hold" })] })] }), _jsxs("label", { children: ["Current exposure %", _jsx("input", { style: inputStyle, type: "number", value: riskForm.currentExposurePercent, onChange: (event) => setRiskForm({ ...riskForm, currentExposurePercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Proposed exposure %", _jsx("input", { style: inputStyle, type: "number", value: riskForm.proposedExposurePercent, onChange: (event) => setRiskForm({ ...riskForm, proposedExposurePercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Daily PnL %", _jsx("input", { style: inputStyle, type: "number", value: riskForm.dailyPnlPercent, onChange: (event) => setRiskForm({ ...riskForm, dailyPnlPercent: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Open positions", _jsx("input", { style: inputStyle, type: "number", value: riskForm.openPositionsCount, onChange: (event) => setRiskForm({ ...riskForm, openPositionsCount: Number(event.target.value) }) })] })] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: riskForm.isNewPosition, onChange: (event) => setRiskForm({ ...riskForm, isNewPosition: event.target.checked }) }), " New position"] }), _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
                                await requestJson(`${apiBaseUrl}/risk/evaluate-order`, {
                                    method: 'POST',
                                    body: JSON.stringify(riskForm),
                                });
                            }), children: "Evaluate order" }), _jsx("div", { style: gridStyle, children: (dashboard?.recentRiskDecisions ?? []).map((decision) => (_jsxs("article", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsxs("strong", { children: [decision.orderProposal.market, " \u00B7 ", decision.orderProposal.action] }), _jsx("p", { style: { marginBottom: 8 }, children: decision.approved ? 'approved' : 'rejected' }), _jsx("p", { style: { marginTop: 0 }, children: decision.rejectionReasons[0] ?? 'No violations.' }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Exposure ", decision.orderProposal.currentExposurePercent, "% to ", decision.orderProposal.proposedExposurePercent, "% \u00B7 ", decision.orderProposal.openPositionsCount, " open positions"] }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Policy ", decision.policySnapshot.name, ": drawdown ", decision.policySnapshot.maxDailyDrawdownPercent, "% \u00B7 exposure ", decision.policySnapshot.maxPositionExposurePercent, "%"] })] }, decision.id))) })] }), _jsxs("section", { style: { ...sectionStyle, display: 'grid', gap: 18 }, children: [_jsx("h2", { style: { margin: 0, fontSize: 24 }, children: "AI signal review" }), _jsxs("div", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsx("strong", { children: "Active review policy" }), _jsxs("p", { style: { marginBottom: 8 }, children: ["Source ", dashboard?.aiReviewPolicy.source ?? 'unknown', " \u00B7 minimum ", ((dashboard?.aiReviewPolicy.minConfidence ?? 0) * 100).toFixed(0), "% \u00B7 aligned ", ((dashboard?.aiReviewPolicy.alignmentConfidence ?? 0) * 100).toFixed(0), "%"] }), _jsxs("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: ["Low-volatility actionable threshold ", ((dashboard?.aiReviewPolicy.lowVolatilityActionableConfidence ?? 0) * 100).toFixed(0), "% \u00B7 auto-approve low-volatility signals ", dashboard?.aiReviewPolicy.autoApproveLowVolatilityActionable ? 'enabled' : 'disabled', " \u00B7 high-volatility approval ", dashboard?.aiReviewPolicy.allowHighVolatilityApproval ? 'allowed' : 'blocked'] }), dashboard?.aiReviewPolicy.detail ? _jsx("p", { style: { marginTop: 0, color: '#92400e', fontSize: 13 }, children: dashboard.aiReviewPolicy.detail }) : null] }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Minimum confidence", _jsx("input", { style: inputStyle, type: "number", step: "0.01", min: "0", max: "1", value: aiPolicyForm.minConfidence, onChange: (event) => setAiPolicyForm({ ...aiPolicyForm, minConfidence: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Alignment confidence", _jsx("input", { style: inputStyle, type: "number", step: "0.01", min: "0", max: "1", value: aiPolicyForm.alignmentConfidence, onChange: (event) => setAiPolicyForm({ ...aiPolicyForm, alignmentConfidence: Number(event.target.value) }) })] }), _jsxs("label", { children: ["Low-volatility actionable confidence", _jsx("input", { style: inputStyle, type: "number", step: "0.01", min: "0", max: "1", value: aiPolicyForm.lowVolatilityActionableConfidence, onChange: (event) => setAiPolicyForm({ ...aiPolicyForm, lowVolatilityActionableConfidence: Number(event.target.value) }) })] })] }), _jsxs("div", { style: { display: 'flex', gap: 16, flexWrap: 'wrap' }, children: [_jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: aiPolicyForm.autoApproveLowVolatilityActionable, onChange: (event) => setAiPolicyForm({ ...aiPolicyForm, autoApproveLowVolatilityActionable: event.target.checked }) }), " Auto-approve low-volatility actionable signals"] }), _jsxs("label", { children: [_jsx("input", { type: "checkbox", checked: aiPolicyForm.allowHighVolatilityApproval, onChange: (event) => setAiPolicyForm({ ...aiPolicyForm, allowHighVolatilityApproval: event.target.checked }) }), " Allow approval during high volatility"] })] }), _jsx("button", { style: buttonStyle, disabled: busy || !canManagePolicy, onClick: () => void runAction(async () => {
                                await requestJson(`${apiBaseUrl}/signal-review/policy`, {
                                    method: 'PUT',
                                    body: JSON.stringify(aiPolicyForm),
                                });
                            }), children: "Save AI review policy" }), _jsxs("div", { style: gridStyle, children: [_jsxs("label", { children: ["Market", _jsx("select", { style: inputStyle, value: signalReviewForm.market, onChange: (event) => setSignalReviewForm({ ...signalReviewForm, market: event.target.value }), children: (dashboard?.supportedMarkets ?? []).map((market) => (_jsx("option", { value: market.symbol, children: market.symbol }, market.symbol))) })] }), _jsxs("label", { children: ["Strategy name", _jsx("input", { style: inputStyle, value: signalReviewForm.strategyName, onChange: (event) => setSignalReviewForm({ ...signalReviewForm, strategyName: event.target.value }) })] }), _jsxs("label", { children: ["Signal", _jsxs("select", { style: inputStyle, value: signalReviewForm.signal, onChange: (event) => setSignalReviewForm({ ...signalReviewForm, signal: event.target.value }), children: [_jsx("option", { value: "buy", children: "buy" }), _jsx("option", { value: "sell", children: "sell" }), _jsx("option", { value: "reduce", children: "reduce" }), _jsx("option", { value: "exit", children: "exit" }), _jsx("option", { value: "hold", children: "hold" })] })] }), _jsxs("label", { children: ["Confidence", _jsx("input", { style: inputStyle, type: "number", step: "0.01", min: "0", max: "1", value: signalReviewForm.confidence, onChange: (event) => setSignalReviewForm({ ...signalReviewForm, confidence: Number(event.target.value) }) })] })] }), _jsx("button", { style: buttonStyle, disabled: busy || !canWrite, onClick: () => void runAction(async () => {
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
                            }), children: "Review signal" }), _jsx("div", { style: gridStyle, children: (dashboard?.recentSignalReviews ?? []).map((review) => (_jsxs("article", { style: { ...sectionStyle, boxShadow: 'none' }, children: [_jsxs("strong", { children: [review.market, " \u00B7 ", review.signal] }), _jsxs("p", { style: { marginBottom: 8 }, children: [review.detectedTrend, " trend \u00B7 ", review.volatilityLevel, " volatility"] }), _jsx("p", { style: { marginTop: 0 }, children: review.summary }), _jsx("p", { style: { marginTop: 0, color: review.approvedForRiskEvaluation ? '#166534' : '#991b1b', fontSize: 13 }, children: review.approvedForRiskEvaluation ? 'Eligible for deterministic risk evaluation.' : 'Stopped before deterministic risk evaluation.' }), _jsx("p", { style: { marginTop: 0, color: '#475569', fontSize: 13 }, children: review.rationale })] }, review.id))) })] })] }) }));
}
