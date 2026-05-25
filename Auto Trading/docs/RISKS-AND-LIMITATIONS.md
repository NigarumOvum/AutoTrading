# Risks And Limitations

## Product Reality

This system cannot guarantee profits. At best, it can improve consistency, speed, discipline, and analytical coverage. Returns remain dependent on strategy quality, market regime, costs, latency, execution quality, and risk management.

## Major Risks

### 1. Market Risk

- Sudden volatility can invalidate signals.
- Liquidity gaps and slippage can make expected edge disappear.
- Correlation spikes can break diversification assumptions.

### 2. Model And Prompt Risk

- LLM outputs can be inconsistent or non-stationary.
- Prompt changes can alter behavior materially.
- AI explanations may sound confident while being wrong.

### 3. Operational Risk

- Exchange APIs can fail or return inconsistent state.
- Network and clock drift can affect timing-sensitive workflows.
- Data outages can trigger bad decisions if not handled defensively.

### 4. Compliance And Legal Risk

- Rules differ by country, exchange, and asset type.
- Some venues restrict automated trading behaviors or account types.
- Derivatives and leveraged products materially increase legal and operational risk.

### 5. Security Risk

- API key compromise can lead to direct financial loss.
- Weak environment isolation can leak secrets or strategy IP.

## Hard Limitations For MVP

- Crypto only, ideally spot only.
- One exchange integration first.
- Paper trading before live trading.
- No autonomous bypass of risk policies.
- No black-box execution without explainability artifacts.

## Required Controls

- Read/write API keys with least privilege.
- Withdrawal disabled on exchange keys when possible.
- Portfolio and daily loss caps.
- Manual emergency stop.
- Audit logs for every decision path.
- Clear separation between testing and live credentials.