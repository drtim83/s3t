import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Check, CreditCard, KeyRound, Loader2, Lock, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';
import { useEntitlement } from '../../hooks/useEntitlement';
import { useBillingStore } from '../../store/billingStore';
import { useToast } from '../../store';
import {
  BILLING_ENABLED,
  clearByok,
  getByok,
  isByokRemembered,
  openBillingPortal,
  saveByok,
  startCheckout,
  PLAN_CATALOG,
  type ByokProvider,
  type CheckoutPlanId,
} from '../../lib/billing';

const BASIC_FEATURES = [
  'Full sizing suite: Config, Rate Card, Effort Plan, P&L, Simulator',
  'WBS Editor, Gantt, Milestones & Cashflow, RAID & Risk Reserve',
  'RFP Document Vault and manual Compliance Matrix import / edit / export',
  'Excel, DOCX and PDF export',
  'AI RFP & SOW Parser with your own API key (Bring Your Own Key)',
];

const PRO_FEATURES = [
  'All core sizing, WBS, Gantt, Milestones, RAID, RFP Vault & Compliance Matrix tools',
  '1,500 managed AI credits every month, no API key needed',
  'Gemini Helium by default, premium Gemini Neon option',
  'Portfolio & Capacity Heatmap',
  'Margin-Floor Governance with immutable approval audit trail',
  'Pricing Version Snapshots & BAFO Diff, Client Share Links',
  'Credit top-up packs (1,000 / 3,000) + BYOK overage fallback if credits reach 0',
];

const PROVIDER_DEFAULT_MODEL: Record<ByokProvider, string> = {
  gemini: 'gemini-helium',
  openai: 'gpt-4o-mini',
};

function formatDate(unixSeconds: number | null): string {
  if (!unixSeconds) return '—';
  return new Date(unixSeconds * 1000).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

export function BillingPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { isDemoMode, signOut } = useAuth();
  const { success, error: toastError, info } = useToast();
  const view = useEntitlement();
  const { entitlement, configured, enforced, loaded } = useBillingStore();
  const [busy, setBusy] = useState<string | null>(null);

  const checkout = params.get('checkout');
  useEffect(() => {
    if (checkout === 'success' && !isDemoMode) {
      const store = useBillingStore.getState();
      store.reset();
      void store.load();
    }
  }, [checkout, isDemoMode]);

  const actualPlan = entitlement?.plan ?? 'none';
  const subscribed = actualPlan !== 'none';
  const billingLive = BILLING_ENABLED && configured;
  const proInOverage = actualPlan === 'pro' && (entitlement?.creditsRemaining ?? 0) <= 0;
  const canUseByok = !isDemoMode && (actualPlan === 'basic' || proInOverage);

  async function run(key: string, fn: () => Promise<void>) {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toastError('Billing', err instanceof Error ? err.message : 'Something went wrong. Please try again.');
      setBusy(null);
    }
  }

  async function demoSignup() {
    await signOut();
    navigate('/auth/signup');
  }

  function planAction(plan: 'basic' | 'pro') {
    if (isDemoMode) return void demoSignup();
    if (!billingLive) return info('Billing is not live yet', 'Subscriptions will open here shortly.');
    if (subscribed) return void run('portal', openBillingPortal);
    return void run(plan, () => startCheckout(plan));
  }

  function ctaLabel(plan: 'basic' | 'pro'): string {
    if (isDemoMode) return 'Create account to subscribe';
    if (!billingLive) return 'Coming soon';
    if (actualPlan === plan) return 'Current plan';
    if (subscribed) return plan === 'pro' ? 'Upgrade in billing portal' : 'Change in billing portal';
    return `Subscribe to ${PLAN_CATALOG[plan].name}`;
  }

  const usedPct =
    entitlement && entitlement.monthlyCredits > 0
      ? Math.min(100, Math.round((entitlement.usedCredits / entitlement.monthlyCredits) * 100))
      : 0;

  return (
    <div className="space-y-8 animate-fade-in max-w-5xl">
      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl bg-brand-600/20 border border-brand-500/30 flex items-center justify-center shrink-0">
          <CreditCard className="w-6 h-6 text-brand-400" />
        </div>
        <div>
          <h1 className="text-2xl font-bold text-foreground">Plans &amp; Billing</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Two simple plans. No free trial: use the Demo Sandbox and the guided walkthroughs to evaluate S3T first.
          </p>
        </div>
      </div>

      {checkout === 'success' && !isDemoMode && (
        <div className="card p-4 border border-emerald-500/30 bg-emerald-500/10 text-sm text-emerald-700 dark:text-emerald-300">
          Payment received. Your plan is being activated; this page refreshes automatically.
        </div>
      )}
      {checkout === 'cancelled' && (
        <div className="card p-4 border border-amber-500/30 bg-amber-500/10 text-sm text-amber-700 dark:text-amber-300">
          Checkout was cancelled. You have not been charged.
        </div>
      )}
      {!isDemoMode && loaded && billingLive && !enforced && (
        <div className="card p-4 border border-border text-xs text-muted-foreground">
          Preview mode: billing is connected but the paywall is not enforced yet, so every feature is currently unlocked.
        </div>
      )}

      {/* Current subscription */}
      {!isDemoMode && subscribed && entitlement && (
        <div className="card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-widest text-muted-foreground">Current plan</p>
              <p className="text-xl font-bold text-foreground">
                S3T {PLAN_CATALOG[actualPlan as 'basic' | 'pro'].name}
                <span className="ml-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-secondary border border-border text-muted-foreground align-middle">
                  {entitlement.status}
                </span>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                {entitlement.cancelAtPeriodEnd ? 'Ends' : 'Renews'} on {formatDate(entitlement.periodEnd)}
              </p>
            </div>
            <button
              type="button"
              disabled={busy === 'portal'}
              onClick={() => void run('portal', openBillingPortal)}
              className="btn-secondary inline-flex items-center gap-1.5"
            >
              {busy === 'portal' ? <Loader2 className="w-4 h-4 animate-spin" /> : <CreditCard className="w-4 h-4" />}
              Manage subscription
            </button>
          </div>

          {actualPlan === 'pro' && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-foreground">Managed AI credits this cycle</span>
                <span className="text-muted-foreground">
                  {entitlement.usedCredits.toLocaleString()} / {entitlement.monthlyCredits.toLocaleString()} used
                  {entitlement.topupCredits > 0 && ` · +${entitlement.topupCredits.toLocaleString()} top-up`}
                </span>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <div className={`h-full ${usedPct >= 95 ? 'bg-red-500' : usedPct >= 80 ? 'bg-amber-500' : 'bg-brand-500'}`} style={{ width: `${usedPct}%` }} />
              </div>
              <p className="text-[11px] text-muted-foreground">
                {view.creditsRemaining.toLocaleString()} credits left. Monthly credits reset on {formatDate(entitlement.periodEnd)}. At 0 credits managed AI pauses
                (your data stays fully accessible) until you top up, the cycle resets, or you connect your own API key (BYOK) below.
              </p>
              <div className="flex flex-wrap gap-2 pt-1">
                {(['topup_1000', 'topup_3000'] as CheckoutPlanId[]).map((id) => (
                  <button
                    key={id}
                    type="button"
                    disabled={busy === id}
                    onClick={() => void run(id, () => startCheckout(id))}
                    className="btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5"
                  >
                    {busy === id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Zap className="w-3.5 h-3.5" />}
                    Add {PLAN_CATALOG[id as 'topup_1000'].name} — ${PLAN_CATALOG[id as 'topup_1000'].priceUsd}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Plan cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {(['basic', 'pro'] as const).map((plan) => {
          const isPro = plan === 'pro';
          const current = !isDemoMode && actualPlan === plan;
          return (
            <div
              key={plan}
              className={`card p-6 flex flex-col gap-4 ${isPro ? 'border-2 border-brand-500/60 bg-brand-500/5' : 'border border-border'}`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-bold text-foreground">{PLAN_CATALOG[plan].name}</h2>
                  <p className="text-xs text-muted-foreground">
                    {isPro ? 'Turnkey managed AI + enterprise governance' : 'Solo architects, bring your own AI key'}
                  </p>
                </div>
                {isPro && <span className="badge-brand text-[10px] px-2 py-0.5">Most complete</span>}
              </div>
              <p className="text-3xl font-black text-foreground">
                ${PLAN_CATALOG[plan].priceUsd}
                <span className="text-sm font-medium text-muted-foreground"> / month</span>
              </p>
              <p className="text-[11px] text-muted-foreground -mt-2">USD, excluding Malaysian SST (8%) where applicable.</p>
              <ul className="space-y-2 flex-1">
                {(isPro ? PRO_FEATURES : BASIC_FEATURES).map((f) => (
                  <li key={f} className="flex items-start gap-2 text-xs text-muted-foreground leading-relaxed">
                    <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                disabled={current || busy === plan || (!isDemoMode && !billingLive)}
                onClick={() => planAction(plan)}
                className={`${isPro ? 'btn-primary' : 'btn-secondary'} w-full justify-center inline-flex items-center gap-1.5 disabled:opacity-60`}
              >
                {busy === plan && <Loader2 className="w-4 h-4 animate-spin" />}
                {ctaLabel(plan)}
              </button>
            </div>
          );
        })}
      </div>

      {canUseByok ? (
        <ByokPanel
          isProOverage={proInOverage}
          onSaved={() => success('AI key saved', 'Used only for your own AI requests. S3T never stores it on its servers.')}
          onCleared={() => info('AI key removed', 'Your key was cleared from this browser.')}
          onError={(m) => toastError('AI key', m)}
        />
      ) : (
        <div className="card p-6 border border-border bg-secondary/20 space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-secondary border border-border flex items-center justify-center shrink-0">
                <Lock className="w-4 h-4 text-muted-foreground" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-sm font-bold text-foreground">Bring your own AI key (BYOK)</h2>
                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary border border-border text-muted-foreground">
                    Basic Plan · Pro Overage
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-1 leading-relaxed">
                  {actualPlan === 'pro'
                    ? `Your Pro ($69.99/mo) plan currently has ${(entitlement?.creditsRemaining ?? 0).toLocaleString()} managed AI credits remaining. BYOK unlocks automatically if your balance reaches 0.`
                    : 'Available after purchasing the Basic ($29.99/mo) plan, or on Pro ($69.99/mo) once monthly credits reach 0. Subscribe to unlock.'}
                </p>
              </div>
            </div>
            {actualPlan !== 'pro' && (
              <button
                type="button"
                disabled={busy === 'basic' || (!isDemoMode && !billingLive)}
                onClick={() => planAction('basic')}
                className="btn-secondary text-xs py-1.5 px-3 shrink-0 inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                {busy === 'basic' && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {isDemoMode ? 'Create account to subscribe' : billingLive ? 'Subscribe to Basic — $29.99/mo' : 'Coming soon'}
              </button>
            )}
          </div>
          <div className="flex items-start gap-2 text-[11px] text-muted-foreground bg-background/40 border border-border rounded-lg p-3">
            <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-400" />
            <span>
              Once unlocked, your API key stays strictly inside your browser and is forwarded over HTTPS per request — S3T never stores or logs it.
            </span>
          </div>
        </div>
      )}

      <div className="card p-5 text-xs text-muted-foreground leading-relaxed space-y-2">
        <p className="font-semibold text-foreground flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-brand-400" /> How AI credits work
        </p>
        <p>
          One credit equals about US$0.01 of model usage at list price, measured from the real tokens each request uses (including thinking tokens). Parsing an RFP
          typically costs a few credits; a very large tender can cost a few dozen. Re-running a document costs credits again, so edit rows instead of re-running whole files when you can.
        </p>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-2 border-t border-border/60">
          <Link to="/terms" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Terms of Service</Link>
          <span>·</span>
          <Link to="/privacy" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Privacy Policy</Link>
          <span>·</span>
          <Link to="/help#support" className="text-brand-600 dark:text-brand-400 hover:underline font-medium">Billing Support</Link>
        </div>
      </div>
    </div>
  );
}

function ByokPanel({
  isProOverage = false,
  onSaved,
  onCleared,
  onError,
}: {
  isProOverage?: boolean;
  onSaved: () => void;
  onCleared: () => void;
  onError: (message: string) => void;
}) {
  const [saved, setSaved] = useState(getByok());
  const [provider, setProvider] = useState<ByokProvider>(saved?.provider ?? 'gemini');
  const [model, setModel] = useState(saved?.model ?? '');
  const [key, setKey] = useState('');
  const [remember, setRemember] = useState(isByokRemembered());

  function handleSave() {
    const trimmed = key.trim();
    if (trimmed.length < 12) return onError('Paste a valid API key.');
    const cfg = { provider, model: model.trim(), key: trimmed };
    saveByok(cfg, remember);
    setSaved(cfg);
    setKey('');
    onSaved();
  }

  function handleClear() {
    clearByok();
    setSaved(null);
    setKey('');
    onCleared();
  }

  return (
    <div className="card p-6 space-y-4">
      <div className="flex items-start gap-2.5">
        <div className="w-8 h-8 rounded-lg bg-brand-600/20 flex items-center justify-center shrink-0">
          <KeyRound className="w-4 h-4 text-brand-400" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-foreground">Bring your own AI key</h2>
          <p className="text-xs text-muted-foreground mt-0.5">
            {isProOverage
              ? 'Overage mode unlocked on your Pro plan — requests use your own API key until your credits reset or you top up.'
              : 'Included with your Basic ($29.99/mo) plan. Your usage is billed directly by your AI provider.'}
          </p>
        </div>
      </div>

      <div className="flex items-start gap-2 text-[11px] text-emerald-300/90 bg-emerald-500/10 border border-emerald-500/20 rounded-lg p-3">
        <ShieldCheck className="w-3.5 h-3.5 shrink-0 mt-0.5" />
        <span>
          Your key is kept only in this browser and sent over HTTPS with each AI request. S3T forwards it to your provider in memory and never stores or logs it.
        </span>
      </div>

      {saved && (
        <p className="text-xs text-foreground">
          Active key: <span className="font-semibold">{saved.provider === 'gemini' ? 'Gemini' : 'OpenAI'}</span>
          {saved.model ? ` · ${saved.model}` : ''} · <span className="font-mono">••••{saved.key.slice(-4)}</span>
        </p>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div>
          <label htmlFor="byok-provider" className="label">Provider</label>
          <select
            id="byok-provider"
            value={provider}
            onChange={(e) => setProvider(e.target.value as ByokProvider)}
            className="input"
          >
            <option value="gemini">Google Gemini</option>
            <option value="openai">OpenAI</option>
          </select>
        </div>
        <div>
          <label htmlFor="byok-model" className="label">Model (optional)</label>
          <input
            id="byok-model"
            value={model}
            onChange={(e) => setModel(e.target.value)}
            placeholder={PROVIDER_DEFAULT_MODEL[provider]}
            className="input"
            autoComplete="off"
          />
        </div>
        <div>
          <label htmlFor="byok-key" className="label">API key</label>
          <input
            id="byok-key"
            type="password"
            value={key}
            onChange={(e) => setKey(e.target.value)}
            placeholder={saved ? 'Enter a new key to replace' : 'Paste your key'}
            className="input"
            autoComplete="off"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} />
          Remember on this device (otherwise cleared when you close the tab)
        </label>
        <div className="flex gap-2">
          {saved && (
            <button type="button" onClick={handleClear} className="btn-secondary text-xs py-1.5 px-3">
              Remove key
            </button>
          )}
          <button type="button" onClick={handleSave} className="btn-primary text-xs py-1.5 px-3">
            Save key
          </button>
        </div>
      </div>
    </div>
  );
}
