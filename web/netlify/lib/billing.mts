import Stripe from 'stripe';
import { getStore } from '@netlify/blobs';
import { getEnv } from './auth.mts';
import { PRO_MONTHLY_CREDITS, TOPUP_VALID_DAYS, type Plan } from './plans.mts';

export interface Entitlement {
  plan: Plan;
  status: string;
  customerId: string | null;
  periodStart: number | null; // unix seconds
  periodEnd: number | null; // unix seconds
  cancelAtPeriodEnd: boolean;
  monthlyCredits: number;
  usedCredits: number;
  topupCredits: number; // purchased, unexpired and not yet consumed
  creditsRemaining: number;
}

let stripeClient: Stripe | null = null;

export function getStripe(): Stripe | null {
  const key = getEnv('STRIPE_SECRET_KEY');
  if (!key) return null;
  if (!stripeClient) stripeClient = new Stripe(key);
  return stripeClient;
}

function billingStore() {
  return getStore({ name: 's3t-billing', consistency: 'strong' });
}

const round2 = (n: number) => Math.round(n * 100) / 100;

export async function findCustomerId(stripe: Stripe, uid: string): Promise<string | null> {
  const store = billingStore();
  const cached = await store.get(`customer/${uid}`, { type: 'text' });
  if (cached) return cached;

  const found = await stripe.customers.search({ query: `metadata['uid']:'${uid}'`, limit: 1 });
  const id = found.data[0]?.id ?? null;
  if (id) await store.set(`customer/${uid}`, id);
  return id;
}

export async function ensureCustomerId(stripe: Stripe, uid: string, email: string | null): Promise<string> {
  const existing = await findCustomerId(stripe, uid);
  if (existing) return existing;
  const created = await stripe.customers.create({
    email: email ?? undefined,
    metadata: { uid },
  });
  await billingStore().set(`customer/${uid}`, created.id);
  return created.id;
}

function planFromSubscription(sub: Stripe.Subscription): Plan {
  const lookup = sub.items.data[0]?.price?.lookup_key;
  if (lookup === 's3t_pro_monthly') return 'pro';
  if (lookup === 's3t_basic_monthly') return 'basic';
  return 'none';
}

interface PeriodFields {
  current_period_start?: number;
  current_period_end?: number;
}

export async function getEntitlement(uid: string): Promise<Entitlement> {
  const empty: Entitlement = {
    plan: 'none',
    status: 'none',
    customerId: null,
    periodStart: null,
    periodEnd: null,
    cancelAtPeriodEnd: false,
    monthlyCredits: 0,
    usedCredits: 0,
    topupCredits: 0,
    creditsRemaining: 0,
  };

  const stripe = getStripe();
  if (!stripe) return empty;

  const customerId = await findCustomerId(stripe, uid);
  if (!customerId) return empty;

  const subs = await stripe.subscriptions.list({ customer: customerId, status: 'all', limit: 10 });
  const live = subs.data
    .filter((s) => ['active', 'trialing', 'past_due'].includes(s.status))
    .sort((a, b) => b.created - a.created)[0];

  if (!live) return { ...empty, customerId, status: 'inactive' };

  const plan = planFromSubscription(live);
  const item = live.items.data[0] as unknown as PeriodFields;
  const sub = live as unknown as PeriodFields;
  const periodStart = item?.current_period_start ?? sub.current_period_start ?? null;
  const periodEnd = item?.current_period_end ?? sub.current_period_end ?? null;

  const store = billingStore();
  const monthlyCredits = plan === 'pro' ? PRO_MONTHLY_CREDITS : 0;

  // Usage resets automatically: it is keyed by the billing-period start.
  const usageRaw = await store.get(`usage/${uid}/${periodStart ?? 'none'}`, { type: 'text' });
  const usedCredits = usageRaw ? Number(usageRaw) || 0 : 0;

  let topupCredits = 0;
  if (plan === 'pro') {
    const since = Math.floor(Date.now() / 1000) - TOPUP_VALID_DAYS * 86400;
    const sessions = await stripe.checkout.sessions.list({ customer: customerId, limit: 100 });
    const purchased = sessions.data
      .filter(
        (s) =>
          s.mode === 'payment' &&
          s.status === 'complete' &&
          s.payment_status === 'paid' &&
          s.created >= since
      )
      .reduce((sum, s) => sum + (Number(s.metadata?.credits) || 0), 0);
    const topupUsedRaw = await store.get(`topup-used/${uid}`, { type: 'text' });
    const topupUsed = topupUsedRaw ? Number(topupUsedRaw) || 0 : 0;
    topupCredits = Math.max(0, purchased - topupUsed);
  }

  const creditsRemaining = round2(Math.max(0, monthlyCredits - usedCredits) + topupCredits);

  return {
    plan,
    status: live.status,
    customerId,
    periodStart,
    periodEnd,
    cancelAtPeriodEnd: live.cancel_at_period_end,
    monthlyCredits,
    usedCredits: round2(usedCredits),
    topupCredits: round2(topupCredits),
    creditsRemaining,
  };
}

/**
 * Deducts credits: monthly allowance first, then purchased top-ups.
 * Note: Netlify Blobs has no atomic increment, so two simultaneous calls could
 * under-count slightly. Acceptable for a soft-metered allowance.
 */
export async function chargeCredits(uid: string, ent: Entitlement, amount: number): Promise<void> {
  if (amount <= 0 || ent.plan !== 'pro') return;
  const store = billingStore();
  const monthlyLeft = Math.max(0, ent.monthlyCredits - ent.usedCredits);
  const fromMonthly = Math.min(amount, monthlyLeft);
  const fromTopup = round2(amount - fromMonthly);

  if (fromMonthly > 0) {
    await store.set(`usage/${uid}/${ent.periodStart ?? 'none'}`, String(round2(ent.usedCredits + fromMonthly)));
  }
  if (fromTopup > 0) {
    const raw = await store.get(`topup-used/${uid}`, { type: 'text' });
    const prev = raw ? Number(raw) || 0 : 0;
    await store.set(`topup-used/${uid}`, String(round2(prev + fromTopup)));
  }
}

/** Finds or creates the 8% Malaysian SST manual tax rate (Stripe Tax is not available in MY). */
export async function getSstTaxRateId(stripe: Stripe): Promise<string | null> {
  if (getEnv('S3T_APPLY_SST') === 'false') return null;
  const explicit = getEnv('S3T_TAX_RATE_ID');
  if (explicit) return explicit;

  const rates = await stripe.taxRates.list({ active: true, limit: 100 });
  const found = rates.data.find((r) => r.metadata?.s3t === 'sst' && !r.inclusive);
  if (found) return found.id;

  const created = await stripe.taxRates.create({
    display_name: 'SST',
    description: 'Malaysia Sales and Service Tax (8%)',
    jurisdiction: 'Malaysia',
    percentage: 8,
    inclusive: false,
    country: 'MY',
    metadata: { s3t: 'sst' },
  });
  return created.id;
}
