import os
from statistics import mean
from typing import Iterable

from fastapi import FastAPI
from pydantic import BaseModel, Field


class Candle(BaseModel):
    market: str
    interval: str
    openTime: str
    closeTime: str
    open: float
    high: float
    low: float
    close: float
    volume: float
    source: str


class SignalReviewRequest(BaseModel):
    market: str = Field(..., examples=["BTC-USDT"])
    strategy_name: str = Field(..., examples=["trend-following-v1"])
    signal: str = Field(..., examples=["buy"])
    confidence: float = Field(..., ge=0.0, le=1.0)
    current_price: float = Field(..., gt=0)
    candles: list[Candle] = Field(default_factory=list)


class ReviewPolicy(BaseModel):
    minConfidence: float = Field(..., ge=0.0, le=1.0)
    alignmentConfidence: float = Field(..., ge=0.0, le=1.0)
    lowVolatilityActionableConfidence: float = Field(..., ge=0.0, le=1.0)
    autoApproveLowVolatilityActionable: bool
    allowHighVolatilityApproval: bool


app = FastAPI(title="Auto Trader AI Service", version="0.1.0")
policy_overrides: dict[str, float | bool] = {}


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok", "service": "ai-service", "mode": "heuristic-review"}


def env_float(name: str, default: float) -> float:
    try:
        return float(os.getenv(name, default))
    except (TypeError, ValueError):
        return default


def env_bool(name: str, default: bool) -> bool:
    value = os.getenv(name)
    if value is None:
        return default
    return value.lower() == "true"


def current_policy() -> dict[str, float | bool]:
    defaults = {
        "minConfidence": env_float("AI_REVIEW_MIN_CONFIDENCE", 0.55),
        "alignmentConfidence": env_float("AI_REVIEW_ALIGNMENT_CONFIDENCE", 0.45),
        "lowVolatilityActionableConfidence": env_float(
            "AI_REVIEW_LOW_VOLATILITY_ACTIONABLE_CONFIDENCE", 0.45
        ),
        "autoApproveLowVolatilityActionable": env_bool(
            "AI_REVIEW_AUTO_APPROVE_LOW_VOLATILITY_ACTIONABLE", True
        ),
        "allowHighVolatilityApproval": env_bool("AI_REVIEW_ALLOW_HIGH_VOLATILITY_APPROVAL", False),
    }
    return {**defaults, **policy_overrides}


@app.get("/policy")
def policy() -> dict[str, float | bool]:
    return current_policy()


@app.put("/policy")
def update_policy(payload: ReviewPolicy) -> dict[str, float | bool]:
    global policy_overrides
    policy_overrides = payload.model_dump()
    return current_policy()


def ordered_candles(candles: Iterable[Candle]) -> list[Candle]:
    return sorted(candles, key=lambda candle: candle.openTime)


def detect_trend(candles: list[Candle], current_price: float) -> str:
    if len(candles) < 2:
        return "sideways"

    ordered = ordered_candles(candles)
    first_close = ordered[0].close
    last_close = ordered[-1].close

    if current_price >= last_close and last_close > first_close:
        return "bullish"
    if current_price <= last_close and last_close < first_close:
        return "bearish"
    return "sideways"


def detect_volatility(candles: list[Candle]) -> str:
    if len(candles) < 2:
        return "low"

    ranges = [max(candle.high - candle.low, 0.0) / max(candle.close, 1e-6) for candle in candles]
    avg_range = mean(ranges)

    if avg_range >= 0.03:
        return "high"
    if avg_range >= 0.01:
        return "medium"
    return "low"


@app.post("/signals/review")
def review_signal(payload: SignalReviewRequest) -> dict[str, object]:
    candles = payload.candles
    policy = current_policy()
    trend = detect_trend(candles, payload.current_price)
    volatility = detect_volatility(candles)
    normalized_confidence = round(payload.confidence, 2)
    actionable_signal = payload.signal != "hold"
    alignment_bonus = payload.signal == "buy" and trend == "bullish"
    alignment_bonus = alignment_bonus or (payload.signal == "sell" and trend == "bearish")
    volatility_allowed = bool(policy["allowHighVolatilityApproval"]) or volatility != "high"
    approved = normalized_confidence >= float(policy["minConfidence"]) and volatility_allowed
    if alignment_bonus and normalized_confidence >= float(policy["alignmentConfidence"]) and volatility_allowed:
        approved = True
    if (
        bool(policy["autoApproveLowVolatilityActionable"])
        and actionable_signal
        and volatility == "low"
        and normalized_confidence >= float(policy["lowVolatilityActionableConfidence"])
    ):
        approved = True

    rationale = (
        f"Signal {payload.signal} on {payload.market} with confidence {normalized_confidence:.2f}. "
        f"Trend detected as {trend} and volatility as {volatility}. "
        "This remains a heuristic review and must still pass deterministic risk checks."
    )
    summary = (
        f"{payload.strategy_name} reviewed {len(candles)} candles. "
        f"Current price is {payload.current_price:.2f}. "
        f"The signal is {'aligned' if alignment_bonus else 'not aligned'} with short-horizon trend."
    )
    return {
        "market": payload.market,
        "strategyName": payload.strategy_name,
        "signal": payload.signal,
        "confidence": normalized_confidence,
        "approvedForRiskEvaluation": approved,
        "rationale": rationale,
        "summary": summary,
        "detectedTrend": trend,
        "volatilityLevel": volatility,
        "generatedAt": __import__("datetime").datetime.utcnow().isoformat() + "Z",
    }