import { useState } from 'react';
import { useUIStore, useAuthStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import {
  calcResource,
  calcTotals,
  evaluateGovernanceTier,
  formatCurrency,
  formatPercent,
  formatPM,
} from '../../lib/calculations';
import { FileCheck, Info, LayoutDashboard, ShieldCheck, History, AlertTriangle } from 'lucide-react';
import { cn } from '../../lib/utils';

function ApprovalGate({ title, subtitle, approver, isApproved, required, refCode, onToggle, onApproverChange }: {
  title: string;
  subtitle?: string;
  approver: string;
  isApproved: boolean;
  required: boolean;
  refCode: string;
  onToggle: () => void;
  onApproverChange: (v: string) => void;
}) {
  return (
    <div className={cn(
      'p-5 rounded-2xl border transition-all duration-300',
      isApproved
        ? 'bg-emerald-500/10 border-emerald-500/30 shadow-[0_0_20px_rgba(16,185,129,0.08)]'
        : required
          ? 'bg-amber-500/5 border-amber-500/30'
          : 'bg-secondary/40 border-border'
    )}>
      <div className="flex items-start justify-between mb-3">
        <div className="space-y-0.5 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[10px] font-black text-foreground/60 uppercase tracking-widest">{title}</p>
            {required ? (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300">
                Required
              </span>
            ) : (
              <span className="text-[9px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-secondary text-muted-foreground">
                Optional
              </span>
            )}
          </div>
          {subtitle && <p className="text-[10px] text-muted-foreground">{subtitle}</p>}
          <input
            type="text"
            placeholder="Assign Approver Name"
            className="bg-transparent border-none text-sm font-black text-foreground w-full outline-none placeholder:text-muted-foreground/50 mt-1"
            value={approver}
            onChange={e => onApproverChange(e.target.value)}
          />
        </div>
        <button
          type="button"
          aria-label={`Toggle approval for ${title}`}
          onClick={onToggle}
          className={cn(
            'w-12 h-7 rounded-full relative transition-all border-2 shrink-0 ml-3',
            isApproved ? 'bg-emerald-500 border-emerald-400' : 'bg-slate-300 dark:bg-white/15 border-slate-400/60 dark:border-white/20'
          )}
        >
          <div className={cn(
            'absolute top-1 w-4 h-4 bg-white rounded-full transition-all shadow-sm',
            isApproved ? 'right-1' : 'left-1'
          )} />
        </button>
      </div>
      {isApproved ? (
        <div className="pt-3 border-t border-border flex items-center justify-between">
          <p className="text-[10px] text-emerald-700 dark:text-emerald-400 font-black flex items-center gap-1.5">
            <FileCheck className="w-3 h-3" /> DIGITALLY SIGNED
          </p>
          <span className="text-[8px] text-muted-foreground font-mono italic">{refCode}</span>
        </div>
      ) : (
        <div className="pt-3 border-t border-border">
          <p className="text-[10px] text-muted-foreground italic">Awaiting signature…</p>
        </div>
      )}
    </div>
  );
}

export function ApprovalPage() {
  const { activeProject } = useUIStore();
  const { user } = useAuthStore();
  const { success, error: toastError } = useToast();
  const {
    getResources,
    getRateCard,
    getConfig,
    getExpenses,
    updateConfig,
    getApprovalLogs,
    appendApprovalLog,
    governancePolicy,
    setGovernancePolicy,
  } = useEngagementStore();

  const pid = activeProject?.id ?? '';
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const config = getConfig(pid);
  const expenses = getExpenses(pid);
  const auditLogs = getApprovalLogs(pid);

  const calcResources = resources.filter(r => r.code).map(r => calcResource(r, config, rateCard));
  const totals = calcTotals(calcResources, expenses, config.risk_reserve ?? 0);
  const marginPct = totals.revenue > 0 ? totals.margin / totals.revenue : 0;

  const tierInfo = evaluateGovernanceTier(marginPct, governancePolicy);
  const actorName = user?.full_name || 'Demo User';

  const logGateToggle = (
    gateLabel: string,
    field: 'is_approved1' | 'is_approved2' | 'is_approved3',
    approverName: string
  ) => {
    const nextVal = !config[field];
    if (field === 'is_approved3' && nextVal && !config.exception_justification?.trim()) {
      toastError(
        'Justification required',
        'Provide a CFO Exception Justification before signing Tier 3.'
      );
      return;
    }
    updateConfig(pid, { [field]: nextVal });
    appendApprovalLog(pid, {
      id: `audit-${crypto.randomUUID().slice(0, 8)}`,
      project_id: pid,
      timestamp: new Date().toISOString(),
      actor: approverName.trim() || actorName,
      gate: gateLabel,
      action: nextVal ? 'approved' : 'revoked',
      margin_pct: marginPct,
      revenue: totals.revenue,
      note: nextVal && field === 'is_approved3' ? config.exception_justification : undefined,
    });
    success(
      `${gateLabel} ${nextVal ? 'approved' : 'revoked'}`,
      `Logged in immutable audit trail at ${formatPercent(marginPct)} margin.`
    );
  };

  const [stdDraft, setStdDraft] = useState<string | null>(null);
  const [execDraft, setExecDraft] = useState<string | null>(null);

  const handlePolicyChange = (key: 'standardFloorPct' | 'executiveFloorPct', rawStr: string) => {
    const pctValue = Math.max(0, Math.min(80, Math.round(parseFloat(rawStr) || 0)));
    const decimal = pctValue / 100;
    const prevStd = Math.round(governancePolicy.standardFloorPct * 100);
    const prevExec = Math.round(governancePolicy.executiveFloorPct * 100);
    const next = { ...governancePolicy, [key]: decimal };
    // Enforce invariant: standardFloorPct >= executiveFloorPct
    if (key === 'standardFloorPct' && next.executiveFloorPct > next.standardFloorPct) {
      next.executiveFloorPct = next.standardFloorPct;
    } else if (key === 'executiveFloorPct' && next.standardFloorPct < next.executiveFloorPct) {
      next.standardFloorPct = next.executiveFloorPct;
    }
    const nextStd = Math.round(next.standardFloorPct * 100);
    const nextExec = Math.round(next.executiveFloorPct * 100);
    setStdDraft(null);
    setExecDraft(null);
    if (nextStd === prevStd && nextExec === prevExec) return;
    setGovernancePolicy(next);
    if (pid) {
      appendApprovalLog(pid, {
        id: `audit-${crypto.randomUUID().slice(0, 8)}`,
        project_id: pid,
        timestamp: new Date().toISOString(),
        actor: actorName,
        gate: 'Governance Policy',
        action: 'policy_updated',
        margin_pct: marginPct,
        revenue: totals.revenue,
        note: `Updated floors: Standard ${nextStd}%, CFO Exception ${nextExec}%.`,
      });
    }
  };

  const tierStyles: Record<1 | 2 | 3, string> = {
    1: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    2: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    3: 'border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300',
  };

  if (!activeProject) return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-foreground">Approval &amp; Governance</h1>
      <div className="card p-16 flex items-center justify-center">
        <p className="text-muted-foreground text-sm">Select a project first.</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Executive Brief &amp; Margin-Floor Governance</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name} · Policy-enforced approval gates &amp; audit trail</p>
        </div>
        <span className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${tierStyles[tierInfo.tier]}`}>
          {tierInfo.tier === 1 ? <ShieldCheck className="w-4 h-4" /> : <AlertTriangle className="w-4 h-4" />}
          {tierInfo.label}
        </span>
      </div>

      {/* Margin-Floor Governance Policy Bar */}
      <div className="card p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-brand-500/20">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-xs font-black uppercase tracking-widest text-foreground">Margin-Floor Policy</h3>
            <span className="text-xs text-muted-foreground">
              Deal Margin: <strong className={tierInfo.tier === 1 ? 'text-emerald-400' : tierInfo.tier === 2 ? 'text-amber-400' : 'text-red-400'}>{formatPercent(marginPct)}</strong>
            </span>
          </div>
          <p className="text-xs text-muted-foreground">{tierInfo.description}</p>
        </div>
        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            Standard Floor %
            <input
              type="number"
              min={0}
              max={80}
              className="bg-secondary border border-input rounded-lg px-2 py-1 w-16 text-right text-foreground font-mono text-xs"
              value={stdDraft ?? String(Math.round(governancePolicy.standardFloorPct * 100))}
              onChange={e => setStdDraft(e.target.value)}
              onBlur={() => handlePolicyChange('standardFloorPct', stdDraft ?? String(Math.round(governancePolicy.standardFloorPct * 100)))}
              onKeyDown={e => { if (e.key === 'Enter') handlePolicyChange('standardFloorPct', stdDraft ?? String(Math.round(governancePolicy.standardFloorPct * 100))); }}
            />
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            CFO Exception %
            <input
              type="number"
              min={0}
              max={80}
              className="bg-secondary border border-input rounded-lg px-2 py-1 w-16 text-right text-foreground font-mono text-xs"
              value={execDraft ?? String(Math.round(governancePolicy.executiveFloorPct * 100))}
              onChange={e => setExecDraft(e.target.value)}
              onBlur={() => handlePolicyChange('executiveFloorPct', execDraft ?? String(Math.round(governancePolicy.executiveFloorPct * 100)))}
              onKeyDown={e => { if (e.key === 'Enter') handlePolicyChange('executiveFloorPct', execDraft ?? String(Math.round(governancePolicy.executiveFloorPct * 100))); }}
            />
          </label>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* KPI Row */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Total Contract Value', value: `RM ${formatCurrency(totals.revenue)}`, color: 'text-brand-400', bg: 'bg-brand-500/10' },
              { label: 'Estimated Margin', value: formatPercent(marginPct), color: marginPct >= governancePolicy.standardFloorPct ? 'text-emerald-400' : marginPct >= governancePolicy.executiveFloorPct ? 'text-amber-400' : 'text-red-400', bg: marginPct >= governancePolicy.standardFloorPct ? 'bg-emerald-500/10' : 'bg-amber-500/10' },
              { label: 'Resource Volume', value: `${formatPM(totals.pm)} PM`, color: 'text-foreground', bg: 'bg-white/5' },
              { label: 'Other Costs Total', value: `RM ${formatCurrency(totals.expenseCost)}`, color: 'text-amber-400', bg: 'bg-amber-500/10' },
            ].map(kpi => (
              <div key={kpi.label} className={`${kpi.bg} rounded-2xl border border-white/5 p-5 hover:border-white/10 transition-all group`}>
                <p className="text-[10px] font-black text-muted-foreground/80 uppercase tracking-widest mb-2">{kpi.label}</p>
                <p className={`text-2xl font-black tracking-tighter group-hover:scale-105 transition-transform origin-left ${kpi.color}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          {/* Business Case */}
          <div className="card p-6 space-y-6">
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-black text-foreground/80 uppercase tracking-widest">
                <div className="p-1.5 bg-brand-500/20 text-brand-400 rounded-lg"><Info className="w-3.5 h-3.5" /></div>
                Business Case &amp; Painpoints
              </label>
              <textarea
                rows={5}
                className="input resize-none text-sm leading-relaxed"
                placeholder="Detail the customer's current challenges and why this engagement is strategic…"
                value={config.background ?? ''}
                onChange={e => updateConfig(pid, { background: e.target.value })}
              />
            </div>
            <div className="space-y-3">
              <label className="flex items-center gap-2 text-xs font-black text-foreground/80 uppercase tracking-widest">
                <div className="p-1.5 bg-emerald-500/20 text-emerald-400 rounded-lg"><LayoutDashboard className="w-3.5 h-3.5" /></div>
                Proposed Solution &amp; Strategic Delivery Model
              </label>
              <textarea
                rows={5}
                className="input resize-none text-sm leading-relaxed"
                placeholder="Explain how we solve the problems and the core delivery model…"
                value={config.solution ?? ''}
                onChange={e => updateConfig(pid, { solution: e.target.value })}
              />
            </div>
            {tierInfo.tier === 3 && (
              <div className="space-y-2 pt-3 border-t border-red-500/20">
                <label className="flex items-center gap-2 text-xs font-black text-red-400 uppercase tracking-widest">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  CFO Exception Justification (Required below {(governancePolicy.executiveFloorPct * 100).toFixed(0)}%)
                </label>
                <textarea
                  rows={3}
                  className="input resize-none text-sm border-red-500/30"
                  placeholder="Document strategic rationale, upsell path, or margin-recovery plan…"
                  value={config.exception_justification ?? ''}
                  onChange={e => updateConfig(pid, { exception_justification: e.target.value })}
                />
              </div>
            )}
          </div>

          {/* Immutable Audit Trail */}
          <div className="card p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-black uppercase tracking-widest text-foreground flex items-center gap-2">
                <History className="w-4 h-4 text-brand-400" />
                Immutable Approval Audit Trail
              </h3>
              <span className="text-[11px] text-muted-foreground">{auditLogs.length} events</span>
            </div>
            {auditLogs.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">No approval events logged yet. Toggle a gate to record a signed entry.</p>
            ) : (
              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {auditLogs.map(entry => (
                  <div key={entry.id} className="p-3 rounded-xl border border-border bg-secondary/30 flex items-start justify-between gap-3">
                    <div className="space-y-0.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                          entry.action === 'approved' ? 'bg-emerald-500/20 text-emerald-400' :
                          entry.action === 'revoked' ? 'bg-red-500/20 text-red-400' :
                          'bg-blue-500/20 text-blue-400'
                        }`}>
                          {entry.action.replace('_', ' ')}
                        </span>
                        <span className="text-xs font-semibold text-foreground">{entry.gate}</span>
                        <span className="text-[11px] text-muted-foreground">by {entry.actor}</span>
                      </div>
                      {entry.note && <p className="text-[11px] text-muted-foreground italic">{entry.note}</p>}
                    </div>
                    <div className="text-right shrink-0 text-[10px] text-muted-foreground font-mono">
                      <div>{formatPercent(entry.margin_pct)} · RM {formatCurrency(entry.revenue)}</div>
                      <div>{new Date(entry.timestamp).toLocaleString()}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Approval Gates */}
        <div className="space-y-4">
          <div className="glass p-6 space-y-6 relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-white/3 rounded-full blur-3xl -mr-16 -mt-16" />
            <div className="relative z-10">
              <div className="flex items-center justify-between border-b border-white/10 pb-4 mb-6">
                <h3 className="text-xs font-black uppercase tracking-widest text-foreground">Approval Gates</h3>
                <span className="text-[10px] px-2 py-1 bg-brand-500/20 text-brand-400 rounded-full font-bold">
                  {tierInfo.requiredGates} Required
                </span>
              </div>
              <div className="space-y-4">
                <ApprovalGate
                  title="Delivery Lead"
                  subtitle="Scope, effort & delivery feasibility"
                  approver={config.approver1 ?? ''}
                  isApproved={config.is_approved1 ?? false}
                  required={tierInfo.requiredGates >= 1}
                  refCode="REF: AUTH_01X"
                  onToggle={() => logGateToggle('Delivery Lead', 'is_approved1', config.approver1 ?? '')}
                  onApproverChange={v => updateConfig(pid, { approver1: v })}
                />
                <ApprovalGate
                  title="Commercial Ops / VP Presales"
                  subtitle={`Required when margin < ${(governancePolicy.standardFloorPct * 100).toFixed(0)}%`}
                  approver={config.approver2 ?? ''}
                  isApproved={config.is_approved2 ?? false}
                  required={tierInfo.requiredGates >= 2}
                  refCode="REF: AUTH_02X"
                  onToggle={() => logGateToggle('Commercial Ops / VP Presales', 'is_approved2', config.approver2 ?? '')}
                  onApproverChange={v => updateConfig(pid, { approver2: v })}
                />
                {tierInfo.tier === 3 && (
                  <ApprovalGate
                    title="CFO / Deal-Desk Exception"
                    subtitle={`Required when margin < ${(governancePolicy.executiveFloorPct * 100).toFixed(0)}%`}
                    approver={config.approver3 ?? ''}
                    isApproved={config.is_approved3 ?? false}
                    required={true}
                    refCode="REF: AUTH_03C"
                    onToggle={() => logGateToggle('CFO / Deal-Desk Exception', 'is_approved3', config.approver3 ?? '')}
                    onApproverChange={v => updateConfig(pid, { approver3: v })}
                  />
                )}
              </div>
            </div>
          </div>
          <div className="card p-4">
            <p className="text-[11px] text-muted-foreground/80 leading-relaxed italic text-center">
              Re-approval required if budget varies by &gt;5% or margin crosses a governance floor threshold. Every toggle is recorded in the audit log.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
