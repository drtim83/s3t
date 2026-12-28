import { auth } from './firebase';

/** Build-time flag: shows billing UI and checks entitlement. The paywall itself is turned on by BILLING_ENFORCED on the server. */
export const BILLING_ENABLED = import.meta.env.VITE_BILLING_ENABLED === 'true';

export type PlanId = 'none' | 'basic' | 'pro';
export type CheckoutPlanId = 'basic' | 'pro' | 'topup_1000' | 'topup_3000';

export interface EntitlementDTO {
  plan: PlanId;
  status: string;
  periodStart: number | null;
  periodEnd: number | null;
  cancelAtPeriodEnd: boolean;
  monthlyCredits: number;
  usedCredits: number;
  topupCredits: number;
  creditsRemaining: number;
}

export interface BillingStatus {
  configured: boolean;
  enforced: boolean;
  entitlement: EntitlementDTO | null;
}

export class BillingError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.code = code;
  }
}

export const PLAN_CATALOG = {
  basic: { name: 'Basic', priceUsd: 29.99 },
  pro: { name: 'Pro', priceUsd: 69.99 },
  topup_1000: { name: '1,000 credits', priceUsd: 19 },
  topup_3000: { name: '3,000 credits', priceUsd: 49 },
} as const;

async function authHeaders(): Promise<Record<string, string>> {
  const current = auth?.currentUser;
  if (!current) return {};
  return { Authorization: `Bearer ${await current.getIdToken()}` };
}

async function readJson(res: Response): Promise<Record<string, unknown>> {
  try {
    return (await res.json()) as Record<string, unknown>;
  } catch {
    return {};
  }
}

export async function fetchBillingStatus(): Promise<BillingStatus> {
  const res = await fetch('/api/billing/status', { headers: await authHeaders() });
  const body = await readJson(res);
  if (!res.ok) {
    throw new BillingError(String(body.code ?? 'STATUS_FAILED'), 'Could not load billing status.');
  }
  return {
    configured: Boolean(body.configured),
    enforced: Boolean(body.enforced),
    entitlement: (body.entitlement as EntitlementDTO | null) ?? null,
  };
}

async function redirectTo(path: string, payload?: unknown): Promise<void> {
  const res = await fetch(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(await authHeaders()) },
    body: payload ? JSON.stringify(payload) : undefined,
  });
  const body = await readJson(res);
  if (!res.ok || typeof body.url !== 'string') {
    throw new BillingError(String(body.code ?? 'FAILED'), String(body.message ?? 'Billing request failed. Please try again.'));
  }
  window.location.href = body.url;
}

export function startCheckout(plan: CheckoutPlanId): Promise<void> {
  return redirectTo('/api/billing/checkout', { plan });
}

export function openBillingPortal(): Promise<void> {
  return redirectTo('/api/billing/portal');
}

// ─── Bring-your-own AI key (never sent to Firestore; only forwarded per request) ──────────────

export type ByokProvider = 'gemini' | 'openai';

export interface ByokConfig {
  provider: ByokProvider;
  model: string;
  key: string;
}

const BYOK_STORAGE_KEY = 's3t-byok-v1';

export function getByok(): ByokConfig | null {
  try {
    const raw = sessionStorage.getItem(BYOK_STORAGE_KEY) ?? localStorage.getItem(BYOK_STORAGE_KEY);
    if (!raw) return null;
    const cfg = JSON.parse(raw) as ByokConfig;
    return cfg.key ? cfg : null;
  } catch {
    return null;
  }
}

/** remember=true keeps the key on this device until cleared; false keeps it for this browser tab only. */
export function saveByok(cfg: ByokConfig, remember: boolean): void {
  clearByok();
  const store = remember ? localStorage : sessionStorage;
  store.setItem(BYOK_STORAGE_KEY, JSON.stringify(cfg));
}

export function clearByok(): void {
  sessionStorage.removeItem(BYOK_STORAGE_KEY);
  localStorage.removeItem(BYOK_STORAGE_KEY);
}

export function isByokRemembered(): boolean {
  return localStorage.getItem(BYOK_STORAGE_KEY) !== null;
}

/** Headers for AI calls: Firebase ID token + the user's own key only when allowed (purchased Basic plan). */
export async function aiRequestHeaders(allowByok = false): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', ...(await authHeaders()) };
  if (allowByok) {
    const byok = getByok();
    if (byok) {
      headers['X-User-AI-Key'] = byok.key;
      headers['X-User-AI-Provider'] = byok.provider;
      if (byok.model) headers['X-User-AI-Model'] = byok.model;
    }
  }
  return headers;
}
