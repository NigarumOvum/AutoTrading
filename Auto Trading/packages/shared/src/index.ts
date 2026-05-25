import { z } from 'zod';

export const tradingActionSchema = z.enum(['buy', 'sell', 'hold', 'reduce', 'exit']);

export const environmentSchema = z.enum(['paper', 'live']);

export const userRoleSchema = z.enum(['admin', 'operator', 'viewer']);

export const permissionProfileSchema = z.object({
  canRead: z.boolean(),
  canTrade: z.boolean(),
  canWithdraw: z.boolean().default(false),
});

export const exchangeAccountCreateSchema = z.object({
  exchange: z.string().min(2),
  accountLabel: z.string().min(1),
  environment: environmentSchema,
  apiKey: z.string().min(6),
  apiSecret: z.string().min(6),
  permissionProfile: permissionProfileSchema,
});

export const exchangeAccountSchema = z.object({
  id: z.string().min(1),
  exchange: z.string().min(2),
  accountLabel: z.string().min(1),
  ownerEmail: z.string().email().nullable(),
  environment: environmentSchema,
  apiKeyMask: z.string().min(3),
  secretReference: z.string().min(3),
  permissionProfile: permissionProfileSchema,
  validationStatus: z.enum(['pending', 'validated', 'rejected']),
  validationMessage: z.string().min(1),
  validationDetails: z.array(z.string()).default([]),
  lastValidatedAt: z.string().nullable(),
  createdAt: z.string(),
});

export const marketSyncRequestSchema = z.object({
  markets: z.array(z.string().min(3)).min(1),
  interval: z.string().min(1).default('1h'),
  source: z.string().min(2).default('binance'),
});

export const ingestionJobCreateSchema = z.object({
  market: z.string().min(3),
  interval: z.string().min(1).default('1h'),
  source: z.string().min(2).default('binance'),
});

export const ingestionJobSchema = z.object({
  id: z.string().min(1),
  market: z.string().min(3),
  interval: z.string().min(1),
  source: z.string().min(2),
  status: z.enum(['queued', 'running', 'completed', 'failed']),
  details: z.object({
    candlesRequested: z.number().int().nonnegative(),
    note: z.string().min(1),
  }),
  startedAt: z.string(),
  completedAt: z.string().nullable(),
});

export const marketCandleSchema = z.object({
  market: z.string().min(3),
  interval: z.string().min(1),
  openTime: z.string(),
  closeTime: z.string(),
  open: z.number().nonnegative(),
  high: z.number().nonnegative(),
  low: z.number().nonnegative(),
  close: z.number().nonnegative(),
  volume: z.number().nonnegative(),
  source: z.string().min(2),
});

export const candlesQuerySchema = z.object({
  interval: z.string().min(1).default('1h'),
  limit: z.coerce.number().int().positive().max(500).default(50),
});

export const tradingSignalSchema = z.object({
  market: z.string().min(3),
  action: tradingActionSchema,
  confidence: z.number().min(0).max(1),
  strategyVersion: z.string().min(1),
  rationale: z.string().min(1),
});

export const riskPolicyInputSchema = z.object({
  name: z.string().min(1),
  maxDailyDrawdownPercent: z.number().positive().max(100),
  maxPositionExposurePercent: z.number().positive().max(100),
  maxOpenPositions: z.number().int().positive(),
  tradingEnabled: z.boolean(),
});

export const riskPolicySchema = riskPolicyInputSchema.extend({
  id: z.string().min(1),
  createdAt: z.string(),
});

export const accountHaltRequestSchema = z.object({
  scope: z.string().min(1),
  reason: z.string().min(3),
});

export const accountHaltSchema = accountHaltRequestSchema.extend({
  id: z.string().min(1),
  active: z.boolean(),
  createdAt: z.string(),
});

export const orderProposalSchema = z.object({
  market: z.string().min(3),
  action: tradingActionSchema,
  currentExposurePercent: z.number().min(0).max(100),
  proposedExposurePercent: z.number().positive().max(100),
  dailyPnlPercent: z.number().min(-100).max(100),
  openPositionsCount: z.number().int().nonnegative(),
  isNewPosition: z.boolean(),
});

export const riskDecisionSchema = z.object({
  id: z.string().min(1),
  ownerEmail: z.string().email().nullable(),
  approved: z.boolean(),
  rejectionReasons: z.array(z.string()),
  orderProposal: orderProposalSchema,
  policySnapshot: riskPolicySchema,
  createdAt: z.string(),
});

export const signalReviewRequestSchema = z.object({
  market: z.string().min(3),
  strategyName: z.string().min(1),
  signal: tradingActionSchema,
  confidence: z.number().min(0).max(1),
  currentPrice: z.number().positive(),
  candles: z.array(marketCandleSchema).max(50),
});

export const signalReviewResponseSchema = z.object({
  market: z.string().min(3),
  strategyName: z.string().min(1),
  signal: tradingActionSchema,
  confidence: z.number().min(0).max(1),
  approvedForRiskEvaluation: z.boolean(),
  rationale: z.string().min(1),
  summary: z.string().min(1),
  detectedTrend: z.enum(['bullish', 'bearish', 'sideways']),
  volatilityLevel: z.enum(['low', 'medium', 'high']),
  generatedAt: z.string(),
});

export const aiReviewPolicySchema = z.object({
  minConfidence: z.number().min(0).max(1),
  alignmentConfidence: z.number().min(0).max(1),
  lowVolatilityActionableConfidence: z.number().min(0).max(1),
  autoApproveLowVolatilityActionable: z.boolean(),
  allowHighVolatilityApproval: z.boolean(),
});

export const aiReviewPolicySnapshotSchema = aiReviewPolicySchema.extend({
  source: z.enum(['live', 'fallback']),
  serviceBaseUrl: z.string().min(1),
  detail: z.string().nullable(),
});

export const authLoginRequestSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export const authChangePasswordRequestSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(12),
});

export const authSessionSchema = z.object({
  email: z.string().email(),
  role: userRoleSchema,
  expiresAt: z.string(),
});

export const storedSignalReviewSchema = signalReviewResponseSchema.extend({
  id: z.string().min(1),
  ownerEmail: z.string().email().nullable(),
  candlesAnalyzed: z.number().int().nonnegative(),
});

export const strategyRunRequestSchema = z.object({
  market: z.string().min(3),
  interval: z.string().min(1).default('1h'),
  strategyName: z.string().min(1),
  strategyProfileId: z.string().min(1).default('mean-reversion'),
  lookback: z.number().int().min(5).max(100).default(20),
  buyThresholdPercent: z.number().positive().default(0.4),
  sellThresholdPercent: z.number().positive().default(0.4),
  proposedExposurePercent: z.number().positive().max(100).default(10),
  currentExposurePercent: z.number().min(0).max(100).default(0),
  openPositionsCount: z.number().int().nonnegative().default(0),
  dailyPnlPercent: z.number().min(-100).max(100).default(0),
  isNewPosition: z.boolean().default(true),
});

export const strategyProfileSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: z.string().min(1),
  signalBias: z.enum(['trend', 'mean-reversion', 'breakout']),
  defaultLookback: z.number().int().positive(),
  defaultBuyThresholdPercent: z.number().positive(),
  defaultSellThresholdPercent: z.number().positive(),
  targetExposurePercent: z.number().positive().max(100),
});

export const strategyRunSchema = z.object({
  id: z.string().min(1),
  ownerEmail: z.string().email().nullable(),
  market: z.string().min(3),
  interval: z.string().min(1),
  strategyName: z.string().min(1),
  strategyProfileId: z.string().min(1),
  signal: tradingActionSchema,
  confidence: z.number().min(0).max(1),
  summary: z.string().min(1),
  candlesAnalyzed: z.number().int().positive(),
  latestClose: z.number().positive(),
  averageClose: z.number().positive(),
  changePercent: z.number(),
  reviewId: z.string().nullable(),
  riskDecisionId: z.string().nullable(),
  riskApproved: z.boolean().nullable(),
  orderProposal: orderProposalSchema.nullable(),
  createdAt: z.string(),
});

export type PermissionProfile = z.infer<typeof permissionProfileSchema>;
export type UserRole = z.infer<typeof userRoleSchema>;
export type ExchangeAccountCreateInput = z.infer<typeof exchangeAccountCreateSchema>;
export type ExchangeAccount = z.infer<typeof exchangeAccountSchema>;
export type MarketSyncRequest = z.infer<typeof marketSyncRequestSchema>;
export type IngestionJobCreateInput = z.infer<typeof ingestionJobCreateSchema>;
export type IngestionJob = z.infer<typeof ingestionJobSchema>;
export type MarketCandle = z.infer<typeof marketCandleSchema>;
export type RiskPolicyInput = z.infer<typeof riskPolicyInputSchema>;
export type AccountHaltRequest = z.infer<typeof accountHaltRequestSchema>;
export type AccountHalt = z.infer<typeof accountHaltSchema>;
export type OrderProposal = z.infer<typeof orderProposalSchema>;
export type RiskDecision = z.infer<typeof riskDecisionSchema>;
export type SignalReviewRequest = z.infer<typeof signalReviewRequestSchema>;
export type SignalReviewResponse = z.infer<typeof signalReviewResponseSchema>;
export type AiReviewPolicy = z.infer<typeof aiReviewPolicySchema>;
export type AiReviewPolicySnapshot = z.infer<typeof aiReviewPolicySnapshotSchema>;
export type AuthLoginRequest = z.infer<typeof authLoginRequestSchema>;
export type AuthChangePasswordRequest = z.infer<typeof authChangePasswordRequestSchema>;
export type AuthSession = z.infer<typeof authSessionSchema>;
export type StoredSignalReview = z.infer<typeof storedSignalReviewSchema>;
export type StrategyRunRequest = z.infer<typeof strategyRunRequestSchema>;
export type StrategyProfile = z.infer<typeof strategyProfileSchema>;
export type StrategyRun = z.infer<typeof strategyRunSchema>;

export type TradingSignal = z.infer<typeof tradingSignalSchema>;
export type RiskPolicy = z.infer<typeof riskPolicySchema>;