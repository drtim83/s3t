import { findCustomerId, getStripe } from '../lib/billing.mts';
import { json, verifyFirebaseUser } from '../lib/auth.mts';

export default async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  const stripe = getStripe();
  if (!stripe) return json({ ok: false, code: 'BILLING_NOT_CONFIGURED' }, 503);

  const user = await verifyFirebaseUser(req);
  if (!user) return json({ ok: false, code: 'AUTH_REQUIRED' }, 401);

  try {
    const customer = await findCustomerId(stripe, user.uid);
    if (!customer) return json({ ok: false, code: 'NO_CUSTOMER', message: 'Subscribe to a plan first.' }, 404);

    const base = process.env.URL || new URL(req.url).origin;
    const session = await stripe.billingPortal.sessions.create({
      customer,
      return_url: `${base}/billing`,
    });
    return json({ ok: true, url: session.url });
  } catch {
    return json({ ok: false, code: 'PORTAL_FAILED' }, 502);
  }
};

export const config = {
  path: '/api/billing/portal',
  method: ['POST'],
};
