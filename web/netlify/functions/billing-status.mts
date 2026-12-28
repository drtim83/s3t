import { getEntitlement } from '../lib/billing.mts';
import { getEnv, isBillingEnforced, json, verifyFirebaseUser } from '../lib/auth.mts';

export default async (req: Request) => {
  if (req.method !== 'GET') return json({ ok: false, error: 'Method not allowed' }, 405);

  const configured = Boolean(getEnv('STRIPE_SECRET_KEY'));
  const user = await verifyFirebaseUser(req);
  if (!user) {
    return json({ ok: false, code: 'AUTH_REQUIRED', configured, enforced: isBillingEnforced() }, 401);
  }
  if (!configured) {
    return json({ ok: true, configured: false, enforced: isBillingEnforced(), entitlement: null });
  }

  try {
    const ent = await getEntitlement(user.uid);
    const { customerId: _customerId, ...safe } = ent;
    void _customerId;
    return json({ ok: true, configured: true, enforced: isBillingEnforced(), entitlement: safe });
  } catch {
    return json({ ok: false, code: 'BILLING_LOOKUP_FAILED' }, 502);
  }
};

export const config = {
  path: '/api/billing/status',
  method: ['GET'],
};
