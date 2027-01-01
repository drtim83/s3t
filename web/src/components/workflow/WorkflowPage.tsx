import { useState, useCallback, useEffect } from 'react';
import { Bell, Zap, Mail, CheckCircle2, AlertCircle, ChevronRight, Info, Trash2, Loader2, Send } from 'lucide-react';
import { useAuthStore, useUIStore, useToast } from '../../store';
import { auth, isFirebaseConfigured } from '../../lib/firebase';

interface WebhookRule {
  id: string;
  trigger: string;
  condition: string;
  action: string;
  recipient: string;
  enabled: boolean;
}

interface EventLogEntry {
  id: string;
  kind: 'success' | 'muted' | 'info';
  msg: string;
  time: string;
}

const TRIGGER_OPTIONS = [
  'WBS Status → completed',
  'WBS Status → blocked',
  'WBS Status → in_progress',
  'WBS Element Created',
  'Approval Gate Signed',
  'Budget Variance > 5%',
];

const ACTION_OPTIONS = [
  'Send Email Notification',
  'Post to Webhook URL',
  'Create Dashboard Alert',
];

const EXAMPLE_RULES: WebhookRule[] = [
  { id: '1', trigger: 'WBS Status → completed', condition: 'Level = 1 (Phase)', action: 'Send Email Notification', recipient: 'pm@company.com', enabled: true },
  { id: '2', trigger: 'WBS Status → blocked',   condition: 'Any element',        action: 'Create Dashboard Alert', recipient: '',                 enabled: true },
  { id: '3', trigger: 'Approval Gate Signed',   condition: 'Both gates signed',  action: 'Send Email Notification', recipient: 'mgmt@company.com', enabled: false },
];

const INITIAL_EVENTS: EventLogEntry[] = [
  { id: 'ev-1', kind: 'success', msg: 'Status → completed triggered', time: 'Just now' },
  { id: 'ev-2', kind: 'muted',   msg: 'Blocked alert suppressed (disabled)', time: '2m ago' },
  { id: 'ev-3', kind: 'info',    msg: 'Email sent to pm@company.com', time: '1h ago' },
];

interface StoredWorkflowState {
  rules: WebhookRule[];
  webhookUrl: string;
  events: EventLogEntry[];
}

function storageKeyFor(projectId: string | undefined): string {
  return `s3t-workflow-rules-${projectId || 'global'}`;
}

function loadWorkflowState(projectId: string | undefined): StoredWorkflowState {
  if (typeof window !== 'undefined') {
    try {
      const raw = window.localStorage.getItem(storageKeyFor(projectId));
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredWorkflowState>;
        if (Array.isArray(parsed.rules)) {
          return {
            rules: parsed.rules,
            webhookUrl: typeof parsed.webhookUrl === 'string' ? parsed.webhookUrl : '',
            events: Array.isArray(parsed.events) ? parsed.events : INITIAL_EVENTS,
          };
        }
      }
    } catch {
      // ignore corrupt storage
    }
  }
  return { rules: EXAMPLE_RULES, webhookUrl: '', events: INITIAL_EVENTS };
}

export function WorkflowPage() {
  const { activeProject } = useUIStore();
  const { isDemoMode, user } = useAuthStore();
  const { success, error: toastError, info } = useToast();
  const storageKey = storageKeyFor(activeProject?.id);

  const [stateRecord, setStateRecord] = useState<{ key: string; data: StoredWorkflowState }>(() => ({
    key: storageKey,
    data: loadWorkflowState(activeProject?.id),
  }));
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [emailFromLabel, setEmailFromLabel] = useState('');
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);

  const current = stateRecord.key === storageKey
    ? stateRecord.data
    : loadWorkflowState(activeProject?.id);
  const { rules, webhookUrl, events } = current;

  const firstRuleEmail = rules.find(
    r => r.action === 'Send Email Notification' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.recipient.trim())
  )?.recipient.trim();
  const [testEmailTo, setTestEmailTo] = useState(() => firstRuleEmail || user?.email || '');

  useEffect(() => {
    if (isDemoMode || !isFirebaseConfigured || !auth?.currentUser) return;
    let cancelled = false;
    void (async () => {
      try {
        const token = await auth.currentUser?.getIdToken();
        if (!token || cancelled) return;
        const res = await fetch('/api/workflow/dispatch', {
          method: 'GET',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as { emailConfigured?: boolean; fromEmail?: string };
        if (!cancelled) {
          setEmailConfigured(Boolean(data.emailConfigured));
          if (data.fromEmail) setEmailFromLabel(data.fromEmail);
        }
      } catch {
        // Non-fatal status probe failure
      }
    })();
    return () => { cancelled = true; };
  }, [isDemoMode]);

  const persist = useCallback((nextRules: WebhookRule[], nextUrl: string, nextEvents: EventLogEntry[]) => {
    const nextData: StoredWorkflowState = {
      rules: nextRules,
      webhookUrl: nextUrl,
      events: nextEvents.slice(0, 15),
    };
    setStateRecord({ key: storageKey, data: nextData });
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(nextData));
    } catch {
      // ignore quota errors
    }
  }, [storageKey]);

  const pushEvent = (kind: EventLogEntry['kind'], msg: string, nextRules = rules, nextUrl = webhookUrl) => {
    const entry: EventLogEntry = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind,
      msg,
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };
    const nextEvents = [entry, ...events].slice(0, 15);
    persist(nextRules, nextUrl, nextEvents);
  };

  const toggleRule = (id: string) => {
    const target = rules.find(r => r.id === id);
    const nextRules = rules.map(r => r.id === id ? { ...r, enabled: !r.enabled } : r);
    pushEvent(
      target?.enabled ? 'muted' : 'success',
      `Rule ${target?.enabled ? 'paused' : 'enabled'}: ${target?.trigger ?? 'workflow rule'}`,
      nextRules
    );
  };

  const updateRule = (id: string, patch: Partial<WebhookRule>) => {
    const nextRules = rules.map(r => r.id === id ? { ...r, ...patch } : r);
    persist(nextRules, webhookUrl, events);
  };

  const addRule = () => {
    const newRule: WebhookRule = {
      id: Date.now().toString(),
      trigger: TRIGGER_OPTIONS[0],
      condition: 'Any element',
      action: ACTION_OPTIONS[0],
      recipient: '',
      enabled: false,
    };
    const nextRules = [...rules, newRule];
    pushEvent('info', `Added rule: ${newRule.trigger}`, nextRules);
  };

  const deleteRule = (id: string) => {
    const target = rules.find(r => r.id === id);
    const nextRules = rules.filter(r => r.id !== id);
    pushEvent('muted', `Deleted rule: ${target?.trigger ?? 'workflow rule'}`, nextRules);
  };

  const handleWebhookUrlChange = (val: string) => {
    persist(rules, val, events);
  };

  const handleTestEndpoint = async () => {
    const trimmed = webhookUrl.trim();
    if (!trimmed) {
      toastError('Webhook URL required', 'Enter a valid https:// endpoint URL before testing.');
      pushEvent('muted', 'Webhook test skipped: empty endpoint URL');
      return;
    }
    try {
      const parsed = new URL(trimmed);
      const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1';
      if (parsed.protocol !== 'https:' && !(isLocal && parsed.protocol === 'http:')) {
        throw new Error('Use https://');
      }
    } catch {
      toastError('Invalid webhook URL', 'Enter a valid https:// endpoint URL before testing.');
      pushEvent('muted', `Webhook validation failed: ${trimmed}`);
      return;
    }

    if (isDemoMode) {
      success('Simulated 200 OK', `Demo test payload logged for ${trimmed}`);
      pushEvent('success', `Simulated webhook POST → 200 OK (${trimmed})`);
      return;
    }

    setTestingWebhook(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      if (!token) {
        toastError('Sign in required', 'Sign in to dispatch live webhook requests.');
        return;
      }
      const res = await fetch('/api/workflow/dispatch', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'webhook',
          url: trimmed,
          event: 'Test Webhook',
          projectName: activeProject?.name ?? 'S3T Project',
        }),
      });
      const data = (await res.json()) as { ok?: boolean; status?: number; error?: string };
      if (res.ok && data.ok) {
        success('Webhook delivered', `HTTP ${data.status ?? 200} from ${trimmed}`);
        pushEvent('success', `Webhook POST → HTTP ${data.status ?? 200} (${trimmed})`);
      } else {
        const msg = data.error || `HTTP ${data.status ?? res.status}`;
        toastError('Webhook failed', msg);
        pushEvent('muted', `Webhook failed: ${msg}`);
      }
    } catch {
      toastError('Webhook error', 'Could not reach /api/workflow/dispatch.');
      pushEvent('muted', 'Webhook dispatch error');
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleTestEmail = async () => {
    const to = testEmailTo.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
      toastError('Valid email required', 'Enter a valid recipient email address to send a test notification.');
      pushEvent('muted', 'Email test skipped: invalid recipient');
      return;
    }

    if (isDemoMode) {
      success('Simulated email sent', `Demo notification logged for ${to}`);
      pushEvent('success', `Simulated test email → ${to}`);
      return;
    }

    setTestingEmail(true);
    try {
      const token = await auth?.currentUser?.getIdToken();
      if (!token) {
        toastError('Sign in required', 'Sign in to send live workflow emails.');
        return;
      }
      const res = await fetch('/api/workflow/dispatch', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          action: 'email',
          to,
          subject: `[S3T Workflow] Test notification — ${activeProject?.name ?? 'Workspace'}`,
          text: `Hi,\n\nThis is a test workflow notification from S3T for project "${activeProject?.name ?? 'Workspace'}".\n\nActive rules: ${rules.filter(r => r.enabled).length} / ${rules.length}`,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string; code?: string };
      if (res.ok && data.ok) {
        success('Test email sent', `Delivered via Resend to ${to}`);
        pushEvent('success', `Test email sent → ${to}`);
      } else if (data.code === 'EMAIL_NOT_CONFIGURED') {
        info('Email not configured', 'Set RESEND_API_KEY in Netlify site environment variables to enable live emails.');
        pushEvent('muted', 'Email skipped: RESEND_API_KEY not configured');
      } else {
        const msg = data.error || `HTTP ${res.status}`;
        toastError('Email failed', msg);
        pushEvent('muted', `Email failed: ${msg}`);
      }
    } catch {
      toastError('Email error', 'Could not reach /api/workflow/dispatch.');
      pushEvent('muted', 'Email dispatch error');
    } finally {
      setTestingEmail(false);
    }
  };

  const activeCount = rules.filter(r => r.enabled).length;

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Workflow Automation</h1>
        <p className="text-sm text-muted-foreground mt-0.5">
          {activeProject ? activeProject.name + ' · ' : ''}Trigger-based notifications and actions (saved per project)
        </p>
      </div>

      {/* Status bar */}
      <div className="flex flex-wrap gap-3">
        <div className="card px-4 py-3 flex items-center gap-3">
          <Zap className="w-4 h-4 text-brand-400" />
          <div>
            <p className="text-[10px] text-muted-foreground/80 uppercase font-bold">Active Rules</p>
            <p className="text-lg font-black text-foreground">{activeCount} / {rules.length}</p>
          </div>
        </div>
        <div className={`card px-4 py-3 flex items-center gap-3 ${emailConfigured ? 'border-emerald-500/30' : 'border-amber-500/20'}`}>
          <Mail className={`w-4 h-4 ${emailConfigured ? 'text-emerald-400' : 'text-amber-400'}`} />
          <div>
            <p className="text-[10px] text-muted-foreground/80 uppercase font-bold">Email (Resend)</p>
            <p className={`text-sm font-bold ${emailConfigured ? 'text-emerald-400' : 'text-amber-400'}`}>
              {emailConfigured ? 'Connected (Resend)' : 'Not connected'}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Rules list */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground/80">Automation Rules</h3>
            <button className="btn-primary btn-sm" onClick={addRule}>
              + Add Rule
            </button>
          </div>

          <div className="space-y-3">
            {rules.map(rule => (
              <div key={rule.id} className={`card p-5 transition-all ${rule.enabled ? 'border-brand-500/20' : 'opacity-60'}`}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 space-y-2">
                    {/* Trigger */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] bg-brand-500/20 text-brand-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                        WHEN
                      </span>
                      <select
                        className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs text-foreground outline-none focus:border-brand-500"
                        value={rule.trigger}
                        onChange={e => updateRule(rule.id, { trigger: e.target.value })}
                      >
                        {TRIGGER_OPTIONS.map(t => <option key={t}>{t}</option>)}
                      </select>
                    </div>

                    {/* Condition */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] bg-secondary text-muted-foreground px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                        IF
                      </span>
                      <input
                        aria-label="Rule condition"
                        className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs text-foreground outline-none focus:border-brand-500 w-56"
                        placeholder="Condition (e.g. Level = 1)"
                        value={rule.condition}
                        onChange={e => updateRule(rule.id, { condition: e.target.value })}
                      />
                    </div>

                    {/* Action */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <ChevronRight className="w-3 h-3 text-muted-foreground" />
                      <span className="text-[10px] bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full font-bold uppercase tracking-widest">
                        THEN
                      </span>
                      <select
                        aria-label="Rule action"
                        className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs text-foreground outline-none focus:border-brand-500"
                        value={rule.action}
                        onChange={e => updateRule(rule.id, { action: e.target.value })}
                      >
                        {ACTION_OPTIONS.map(a => <option key={a}>{a}</option>)}
                      </select>
                      {rule.action === 'Send Email Notification' && (
                        <div className="flex flex-col">
                          <input
                            aria-label="Recipient email"
                            className={`bg-secondary border rounded-lg px-2 py-1 text-xs text-foreground outline-none w-48 ${
                              rule.recipient.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rule.recipient.trim())
                                ? 'border-red-500 focus:border-red-500'
                                : 'border-input focus:border-brand-500'
                            }`}
                            placeholder="recipient@email.com"
                            value={rule.recipient}
                            onChange={e => updateRule(rule.id, { recipient: e.target.value })}
                          />
                          {rule.recipient.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rule.recipient.trim()) && (
                            <span className="text-[10px] text-red-600 dark:text-red-400 mt-0.5">Enter a valid email address</span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => toggleRule(rule.id)}
                      className={`w-11 h-6 rounded-full relative transition-all border-2 shrink-0 ${rule.enabled ? 'bg-brand-600 border-brand-500' : 'bg-slate-300 dark:bg-white/15 border-slate-400/60 dark:border-white/20'}`}
                      aria-label={rule.enabled ? 'Disable rule' : 'Enable rule'}
                    >
                      <div className={`absolute top-0.5 w-4 h-4 bg-white rounded-full transition-all shadow-sm ${rule.enabled ? 'right-0.5' : 'left-0.5'}`} />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteRule(rule.id)}
                      className="p-1.5 rounded-lg text-muted-foreground hover:text-red-500 dark:hover:text-red-400 hover:bg-red-500/10 transition-colors"
                      title="Delete rule"
                      aria-label="Delete rule"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
            {rules.length === 0 && (
              <div className="card p-8 text-center text-sm text-muted-foreground">
                No automation rules yet. Click &ldquo;+ Add Rule&rdquo; to create one.
              </div>
            )}
          </div>
        </div>

        {/* Integration panel */}
        <div className="space-y-4">
          <div className="card p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Webhook Endpoint</h3>
            <input
              className="input text-xs"
              placeholder="https://hooks.yourapp.com/..."
              value={webhookUrl}
              onChange={e => handleWebhookUrlChange(e.target.value)}
            />
            <button type="button" onClick={() => void handleTestEndpoint()} disabled={testingWebhook} className="btn-primary btn-sm w-full justify-center">
              {testingWebhook ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Testing...</> : 'Test Endpoint'}
            </button>
          </div>

          <div className="card p-5 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-2">
              <Mail className="w-3.5 h-3.5" /> Email Setup (Resend / Netlify)
            </h3>
            <p className="text-xs text-muted-foreground/80 leading-relaxed">
              Send real workflow emails via <code className="text-foreground">/api/workflow/dispatch</code> by setting these Netlify environment variables:
            </p>
            <div className="bg-secondary rounded-lg p-3 font-mono text-[10px] text-muted-foreground space-y-1">
              <p className="text-brand-600 dark:text-brand-400"># Netlify Site Env Vars</p>
              <p>RESEND_API_KEY=re_xxx...</p>
              <p>WORKFLOW_FROM_EMAIL=S3T &lt;notifications@s3t.app&gt;</p>
            </div>
            <div className="space-y-2 pt-1">
              <label htmlFor="workflow-test-email" className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground block">
                Send Test Email
              </label>
              <input
                id="workflow-test-email"
                type="email"
                className="input text-xs"
                placeholder="recipient@company.com"
                value={testEmailTo}
                onChange={e => setTestEmailTo(e.target.value)}
              />
              <button
                type="button"
                onClick={() => void handleTestEmail()}
                disabled={testingEmail}
                className="btn-secondary btn-sm w-full justify-center"
              >
                {testingEmail ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Sending...</> : <><Send className="w-3.5 h-3.5" /> Send Test Email</>}
              </button>
            </div>
            {emailConfigured ? (
              <div className="flex items-start gap-2 bg-emerald-500/10 rounded-lg p-3 border border-emerald-500/20">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <p className="text-[10px] text-emerald-700 dark:text-emerald-300 leading-relaxed">
                  Resend is active{emailFromLabel ? ` (${emailFromLabel})` : ''}. Test emails dispatch live.
                </p>
              </div>
            ) : (
              <div className="flex items-start gap-2 bg-amber-500/10 rounded-lg p-3 border border-amber-500/20">
                <Info className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-700 dark:text-amber-300 leading-relaxed">
                  Add <code className="text-foreground">RESEND_API_KEY</code> in Netlify to enable live emails. Demo Mode simulates delivery locally.
                </p>
              </div>
            )}
          </div>

          <div className="glass p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground/80">Recent Events</h3>
            {events.slice(0, 6).map(ev => {
              const Icon = ev.kind === 'success' ? CheckCircle2 : ev.kind === 'muted' ? AlertCircle : Bell;
              const color = ev.kind === 'success' ? 'text-emerald-400' : ev.kind === 'muted' ? 'text-muted-foreground/80' : 'text-brand-400';
              return (
                <div key={ev.id} className="flex items-start gap-2.5 text-[11px]">
                  <Icon className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${color}`} />
                  <div className="min-w-0">
                    <p className="text-foreground/80 break-words">{ev.msg}</p>
                    <p className="text-gray-600">{ev.time}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
