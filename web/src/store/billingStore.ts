import { create } from 'zustand';
import { fetchBillingStatus, type EntitlementDTO } from '../lib/billing';

interface BillingState {
  loaded: boolean;
  loading: boolean;
  configured: boolean;
  enforced: boolean;
  entitlement: EntitlementDTO | null;
  error: string | null;
  load: () => Promise<void>;
  reset: () => void;
}

export const useBillingStore = create<BillingState>()((set, get) => ({
  loaded: false,
  loading: false,
  configured: false,
  enforced: false,
  entitlement: null,
  error: null,
  load: async () => {
    if (get().loading) return;
    set({ loading: true, error: null });
    try {
      const status = await fetchBillingStatus();
      set({ ...status, loaded: true, loading: false });
    } catch (err) {
      // Fail open: a billing outage must not lock people out of their own work.
      set({
        loaded: true,
        loading: false,
        configured: false,
        enforced: false,
        entitlement: null,
        error: err instanceof Error ? err.message : 'Billing unavailable',
      });
    }
  },
  reset: () =>
    set({ loaded: false, loading: false, configured: false, enforced: false, entitlement: null, error: null }),
}));
