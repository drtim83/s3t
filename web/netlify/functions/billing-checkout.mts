import { ensureCustomerId, getEntitlement, getSstTaxRateId, getStripe } from '../lib/billing.mts';
import { json, verifyFirebaseUser } from '../lib/auth.mts';
import { LOOKUP_KEYS, type CheckoutPlan } from '../lib/plans.mts';

const TOPUP_CREDITS: Record<string, number> = { topup_1000: 1000, topup_3000: 3000 };

export default async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const user = await verifyFirebaseUser(req);
  if (!user) return json({ ok: false, code: 'AUTH_REQUIRED' }, 401);

  const stripe = getStripe();
  if (!stripe) return json({ ok: false, code: 'BILLING_NOT_CONFIGURED' }, 503);

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return json({ ok: false, error: 'Invalid JSON body' }, 400);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return json({ ok: false, error: 'Invalid JSON body' }, 400);
  }

  const body = parsed as { plan?: string };
  const plan = body.plan as CheckoutPlan | undefined;
  if (!plan || !(plan in LOOKUP_KEYS)) return json({ ok: false, error: 'Unknown plan' }, 400);

  try {
    const ent = await getEntitlement(user.uid);
    const isTopup = plan.startsWith('topup_');

    if (isTopup && ent.plan !== 'pro') {
      return json({ ok: false, code: 'PRO_REQUIRED', message: 'Credit top-ups are available on the Pro plan.' }, 403);
    }
    if (!isTopup && ent.plan !== 'none') {
      return json(
        { ok: false, code: 'ALREADY_SUBSCRIBED', message: 'You already have a subscription. Use Manage Subscription to change plan.' },
        409
      );
    }

    const prices = await stripe.prices.list({ lookup_keys: [LOOKUP_KEYS[plan]], active: true, limit: 1 });
    const price = prices.data[0];
    if (!price) return json({ ok: false, code: 'PRICE_NOT_FOUND' }, 500);

    const customer = await ensureCustomerId(stripe, user.uid, user.email);
    const taxRate = await getSstTaxRateId(stripe);
    const base = process.env.URL || new URL(req.url).origin;
    const lineItem = {
      price: price.id,
      quantity: 1,
      ...(taxRate ? { tax_rates: [taxRate] } : {}),
    };

    const session = await stripe.checkout.sessions.create({
      mode: isTopup ? 'payment' : 'subscription',
      customer,
      client_reference_id: user.uid,
      line_items: [lineItem],
      allow_promotion_codes: true,
      billing_address_collection: 'required',
      tax_id_collection: { enabled: true },
      customer_update: { name: 'auto', address: 'auto' },
      success_url: `${base}/billing?checkout=success`,
      cancel_url: `${base}/billing?checkout=cancelled`,
      metadata: {
        uid: user.uid,
        plan,
        ...(isTopup ? { credits: String(TOPUP_CREDITS[plan]) } : {}),
      },
      ...(isTopup ? {} : { subscription_data: { metadata: { uid: user.uid, plan } } }),
    });

    return json({ ok: true, url: session.url });
  } catch {
    return json({ ok: false, code: 'CHECKOUT_FAILED' }, 502);
  }
};

export const config = {
  path: '/api/billing/checkout',
};
