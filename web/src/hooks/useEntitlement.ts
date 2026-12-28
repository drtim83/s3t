import { useEffect } from 'react';
import { useAuthStore } from '../store';
import { useBillingStore } from '../store/billingStore';
import { BILLING_ENABLED, type PlanId } from '../lib/billing';

export interface EntitlementView {
  /** Plan the user is effectively on (demo and ungated deployments count as pro). */
  plan: PlanId;
  isPro: boolean;
  /** True once the paywall is actually active for this user. */
  gated: boolean;
  /** False while the first billing lookup is still in flight. */
  ready: boolean;
  /** Managed AI (S3T key + credits) is allowed. */
  canUseManagedAI: boolean;
  /** Any AI at all is allowed (BYOK or managed). */
  canUseAI: boolean;
  creditsRemaining: number;
  monthlyCredits: number;
  usedCredits: number;
  topupCredits: number;
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  status: string;
  refresh: () => Promise<void>;
}

export function useEntitlement(): EntitlementView {
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const user = useAuthStore((s) => s.user);
  const { loaded, loading, configured, enforced, entitlement, load, reset } = useBillingStore();

  const checking = BILLING_ENABLED && !isDemoMode && Boolean(user);

  useEffect(() => {
    if (checking && !loaded && !loading) void load();
  }, [checking, loaded, loading, load]);

  const gated = checking && loaded && configured && enforced;
  const ready = !checking || loaded;
  const plan: PlanId = gated ? (entitlement?.plan ?? 'none') : 'pro';
  const isPro = plan === 'pro';

  return {
    plan,
    isPro,
    gated,
    ready,
    canUseManagedAI: !gated || isPro,
    canUseAI: !gated || plan === 'basic' || isPro,
    creditsRemaining: entitlement?.creditsRemaining ?? 0,
    monthlyCredits: entitlement?.monthlyCredits ?? 0,
    usedCredits: entitlement?.usedCredits ?? 0,
    topupCredits: entitlement?.topupCredits ?? 0,
    periodEnd: entitlement?.periodEnd ?? null,
    cancelAtPeriodEnd: entitlement?.cancelAtPeriodEnd ?? false,
    status: entitlement?.status ?? 'none',
    refresh: async () => {
      reset();
      await load();
    },
  };
}
