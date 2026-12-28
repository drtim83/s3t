// Shared plan, pricing and AI-credit constants for S3T billing (server side).

export type Plan = 'none' | 'basic' | 'pro';

/** Stripe price lookup keys (created in Stripe, one per sellable item). */
export const LOOKUP_KEYS = {
  basic: 's3t_basic_monthly',
  pro: 's3t_pro_monthly',
  topup_1000: 's3t_topup_1000',
  topup_3000: 's3t_topup_3000',
} as const;

export type CheckoutPlan = keyof typeof LOOKUP_KEYS;

/** Managed AI credits included with Pro each billing cycle. */
export const PRO_MONTHLY_CREDITS = 1500;

/** 1 credit = USD 0.01 of model cost at list price (so 1,500 credits = USD 15 worst-case COGS). */
export const CREDIT_USD = 0.01;

/** Top-up credits stay valid for this many days after purchase. */
export const TOPUP_VALID_DAYS = 90;

/** USD per 1M tokens (input / output incl. thinking tokens). */
export const MODEL_PRICES: Record<string, { in: number; out: number }> = {
  'gemini-helium': { in: 1.5, out: 7.5 },
  'gemini-4-neon': { in: 3.0, out: 15.0 },
};

const DEFAULT_PRICE = MODEL_PRICES['gemini-helium'];

export function priceFor(model: string): { in: number; out: number } {
  return MODEL_PRICES[model] ?? DEFAULT_PRICE;
}

/** Credits consumed by a call, rounded up to 0.01 credit. */
export function creditsForUsage(model: string, inputTokens: number, outputTokens: number): number {
  const p = priceFor(model);
  const usd = (inputTokens * p.in + outputTokens * p.out) / 1_000_000;
  return Math.ceil((usd / CREDIT_USD) * 100) / 100;
}

/** Cheap pre-flight estimate from document length (≈4 chars per token, input only). */
export function estimateInputCredits(model: string, chars: number): number {
  return creditsForUsage(model, Math.ceil(chars / 4), 0);
}

export function isPaidPlan(plan: Plan): boolean {
  return plan === 'basic' || plan === 'pro';
}
