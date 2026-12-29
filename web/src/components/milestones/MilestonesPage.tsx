import { Wallet, Plus, Trash2, Sparkles, TrendingDown, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ReferenceLine, ResponsiveContainer,
} from 'recharts';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import {
  calcCashflowSchedule,
  calcResource,
  calcTotals,
  formatCurrency,
  getMonthLabel,
  type PaymentMilestone,
} from '../../lib/calculations';

const STATUS_OPTIONS: PaymentMilestone['status'][] = ['planned', 'invoiced', 'paid'];

export function MilestonesPage() {
  const { activeProject } = useUIStore();
  const {
    getMilestones,
    setMilestones,
    getResources,
    getRateCard,
    getExpenses,
    getConfig,
  } = useEngagementStore();
  const { success } = useToast();

  const pid = activeProject?.id ?? '';
  const milestones = getMilestones(pid);
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const expenses = getExpenses(pid);
  const config = getConfig(pid);
  const duration = Math.max(1, Math.min(60, Math.round(config.duration_months ?? 12)));
  const startDate = config.start_date || new Date().toISOString().split('T')[0];

  const calcRes = resources.filter(r => r.code).map(r => calcResource(r, config, rateCard));
  const totals = calcTotals(calcRes, expenses, config.risk_reserve ?? 0);
  const cashflow = calcCashflowSchedule(milestones, resources, expenses, config, rateCard);

  const clampMonth = (m: number) => Math.max(1, Math.min(duration, Math.round(m)));

  const distributeMonths = (fractions: number[]): number[] => {
    const out: number[] = [];
    for (let i = 0; i < fractions.length; i++) {
      if (i === fractions.length - 1) {
        out.push(duration);
      } else {
        const raw = clampMonth(fractions[i] * duration);
        const prev = i > 0 ? out[i - 1] : 1;
        out.push(Math.max(prev, Math.min(duration, raw)));
      }
    }
    return out;
  };

  const applyPreset = (preset: 'standard' | 'quarterly' | 'multiwave') => {
    let next: PaymentMilestone[];
    if (preset === 'standard') {
      const ms = distributeMonths([1 / duration, 0.3, 0.75, 1]);
      next = [
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Kickoff & Mobilization', phase: 'Discovery', billing_month: ms[0], percentage: 20, status: 'planned', deliverable: 'Signed Charter & Project Plan' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Architecture & Design Sign-Off', phase: 'Design', billing_month: ms[1], percentage: 30, status: 'planned', deliverable: 'Approved Target Architecture' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Build Complete & UAT Sign-Off', phase: 'Build / UAT', billing_month: ms[2], percentage: 30, status: 'planned', deliverable: 'UAT Acceptance Certificate' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Go-Live & Handover', phase: 'Cutover', billing_month: ms[3], percentage: 20, status: 'planned', deliverable: 'Production Sign-Off & Runbooks' },
      ];
    } else if (preset === 'quarterly') {
      const quarters = Math.max(1, Math.ceil(duration / 3));
      const each = Number((100 / quarters).toFixed(2));
      next = Array.from({ length: quarters }, (_, i) => {
        const isLast = i === quarters - 1;
        const pct = isLast ? Number((100 - each * (quarters - 1)).toFixed(2)) : each;
        return {
          id: `ms-${crypto.randomUUID().slice(0, 6)}`,
          project_id: pid,
          name: `Q${i + 1} Progress Billing`,
          phase: `Quarter ${i + 1}`,
          billing_month: clampMonth((i + 1) * 3),
          percentage: pct,
          status: 'planned' as const,
          deliverable: `Q${i + 1} Status & Deliverable Pack`,
        };
      });
    } else {
      const ms = distributeMonths([1 / duration, 0.18, 0.33, 0.55, 0.78, 1]);
      next = [
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Program Mobilization', phase: 'Year 1', billing_month: ms[0], percentage: 15, status: 'planned', deliverable: 'Charter & Mobilization' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Landing Zone & Architecture', phase: 'Year 1', billing_month: ms[1], percentage: 15, status: 'planned', deliverable: 'Landing Zone Sign-Off' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Wave 1 Go-Live', phase: 'Year 1', billing_month: ms[2], percentage: 15, status: 'planned', deliverable: 'Wave 1 Acceptance' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Wave 2 Core Cutover', phase: 'Year 2', billing_month: ms[3], percentage: 20, status: 'planned', deliverable: 'Wave 2 Reconciliation' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Wave 3 & Regulatory Sign-Off', phase: 'Year 2–3', billing_month: ms[4], percentage: 20, status: 'planned', deliverable: 'Audit Evidence Pack' },
        { id: `ms-${crypto.randomUUID().slice(0, 6)}`, project_id: pid, name: 'Final Decommission & Hypercare', phase: 'Year 3', billing_month: ms[5], percentage: 15, status: 'planned', deliverable: 'BAU Handover Certificate' },
      ];
    }
    setMilestones(pid, next);
    success('Milestone preset applied', `${next.length} billing milestones configured (100% total).`);
  };

  const addMilestone = () => {
    setMilestones(pid, [
      ...milestones,
      {
        id: `ms-${crypto.randomUUID().slice(0, 6)}`,
        project_id: pid,
        name: 'New Billing Milestone',
        phase: 'Delivery',
        billing_month: Math.min(duration, Math.max(1, milestones.length * 2 + 1)),
        percentage: 0,
        status: 'planned',
        deliverable: '',
      },
    ]);
  };

  const updateMilestone = (id: string, patch: Partial<PaymentMilestone>) => {
    setMilestones(pid, milestones.map(m => m.id === id ? { ...m, ...patch } : m));
  };

  const removeMilestone = (id: string) => {
    setMilestones(pid, milestones.filter(m => m.id !== id));
  };

  const isBalanced = Math.abs(cashflow.totalMilestonePct - 100) < 0.05;

  const TOOLTIP_STYLE = {
    backgroundColor: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '10px',
    color: '#e5e7eb',
    fontSize: '12px',
  };

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">Payment Milestones & Cashflow</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project to model payment milestones and cashflow.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
            <Wallet className="w-6 h-6 text-emerald-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Payment Milestones & Cashflow Curve</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeProject.name} · Model billing schedule vs. delivery burn &amp; peak working-capital exposure
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`text-xs font-bold px-2.5 py-1 rounded-full border inline-flex items-center gap-1 ${
            isBalanced
              ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30'
              : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30'
          }`}>
            {isBalanced ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertTriangle className="w-3.5 h-3.5" />}
            Scheduled: {cashflow.totalMilestonePct.toFixed(1)}%
          </span>
          <button type="button" onClick={addMilestone} className="btn-primary btn-sm">
            <Plus className="w-4 h-4" /> Add Milestone
          </button>
        </div>
      </div>

      {/* Presets */}
      <div className="card p-4 flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-muted-foreground inline-flex items-center gap-1.5 mr-2">
          <Sparkles className="w-3.5 h-3.5 text-brand-400" /> Presets:
        </span>
        <button type="button" onClick={() => applyPreset('standard')} className="btn-secondary btn-sm text-xs">20 / 30 / 30 / 20 Standard</button>
        <button type="button" onClick={() => applyPreset('quarterly')} className="btn-secondary btn-sm text-xs">Quarterly Progress</button>
        <button type="button" onClick={() => applyPreset('multiwave')} className="btn-secondary btn-sm text-xs">Multi-Wave (3-Year)</button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Billed (Cash In)</p>
          <p className="text-2xl font-black text-emerald-600 dark:text-emerald-400 mt-1 tabular-nums">
            {cashflow.totalIn === 0 ? 'RM 0' : `RM ${formatCurrency(cashflow.totalIn)}`}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Contract TCV: {totals.revenue === 0 ? 'RM 0' : `RM ${formatCurrency(totals.revenue)}`}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Cost Burn (Cash Out)</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">
            {cashflow.totalOut === 0 ? 'RM 0' : `RM ${formatCurrency(cashflow.totalOut)}`}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">Incl. {((config.risk_reserve ?? 0) * 100).toFixed(1)}% risk reserve</p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600 dark:text-amber-400 flex items-center gap-1">
            <TrendingDown className="w-3.5 h-3.5" /> Peak Working-Capital Deficit
          </p>
          <p className={`text-2xl font-black mt-1 tabular-nums ${cashflow.peakDeficit < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {cashflow.peakDeficit < 0 ? `-RM ${formatCurrency(Math.abs(cashflow.peakDeficit))}` : 'RM 0'}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {cashflow.peakDeficit < 0 ? `Deepest at ${cashflow.peakDeficitMonthLabel}` : 'Always cash-flow positive'}
          </p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Cash-Positive Break-Even</p>
          <p className="text-2xl font-black text-brand-600 dark:text-brand-400 mt-1">{cashflow.breakEvenMonthLabel}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Ending Net: {cashflow.netCash === 0 ? 'RM 0' : `RM ${formatCurrency(cashflow.netCash)}`}
          </p>
        </div>
      </div>

      {/* Cashflow Chart */}
      <div className="card p-6 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">
            Monthly Cash-In vs. Cash-Out &amp; Cumulative Cashflow (MYR)
          </h3>
          <span className="text-[11px] text-muted-foreground">{cashflow.points.length} months</span>
        </div>
        <div className="h-72 min-w-0">
          <ResponsiveContainer width="100%" height={288} initialDimension={{ width: 800, height: 288 }}>
            <ComposedChart data={cashflow.points} margin={{ top: 10, right: 16, left: 4, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="rgba(255,255,255,0.05)" />
              <XAxis dataKey="label" fontSize={10} tick={{ fill: '#9ca3af' }} interval="preserveStartEnd" />
              <YAxis fontSize={10} tick={{ fill: '#9ca3af' }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: unknown) => `RM ${Number(v).toLocaleString()}`} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
              <ReferenceLine y={0} stroke="rgba(255,255,255,0.25)" />
              <Bar dataKey="cashIn" name="Cash In (Billings)" fill="#10b981" radius={[3, 3, 0, 0]} />
              <Bar dataKey="cashOut" name="Cash Out (Cost Burn)" fill="#ef4444" radius={[3, 3, 0, 0]} opacity={0.75} />
              <Line type="monotone" dataKey="cumulative" name="Cumulative Net" stroke="#6366f1" strokeWidth={2.5} dot={false} />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Milestones Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Billing Milestones Schedule</h3>
          {!isBalanced && (
            <span className="text-xs text-amber-400 font-medium">
              Tip: Adjust percentages so they sum to 100% ({(100 - cashflow.totalMilestonePct).toFixed(1)}% remaining)
            </span>
          )}
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="min-w-[190px]">Milestone Name</th>
                <th>Phase</th>
                <th className="min-w-[170px]">Acceptance Deliverable</th>
                <th className="text-center">Month</th>
                <th className="text-right">% Share</th>
                <th className="text-right">Amount (MYR)</th>
                <th>Status</th>
                <th className="w-10"></th>
              </tr>
            </thead>
            <tbody>
              {milestones.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-8 text-muted-foreground text-sm">
                    No milestones yet. Click a preset above or Add Milestone to begin.
                  </td>
                </tr>
              ) : (
                milestones.map(m => {
                  const amount = (m.percentage / 100) * totals.revenue;
                  return (
                    <tr key={m.id}>
                      <td>
                        <input
                          aria-label={`Milestone name: ${m.name}`}
                          className="bg-transparent outline-none text-foreground font-medium w-full text-sm"
                          value={m.name}
                          onChange={e => updateMilestone(m.id, { name: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Milestone phase for ${m.name}`}
                          className="bg-transparent outline-none text-muted-foreground w-24 text-xs"
                          value={m.phase}
                          onChange={e => updateMilestone(m.id, { phase: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          aria-label={`Acceptance deliverable for ${m.name}`}
                          className="bg-transparent outline-none text-muted-foreground w-full text-xs"
                          value={m.deliverable ?? ''}
                          placeholder="Deliverable criteria…"
                          onChange={e => updateMilestone(m.id, { deliverable: e.target.value })}
                        />
                      </td>
                      <td className="text-center">
                        <div className="inline-flex items-center gap-1.5">
                          <input
                            type="number"
                            aria-label={`Billing month for ${m.name}`}
                            min={1}
                            max={duration}
                            className="bg-secondary border border-input rounded px-1.5 py-0.5 w-14 text-center text-xs tabular-nums"
                            value={m.billing_month}
                            onChange={e => updateMilestone(m.id, { billing_month: clampMonth(parseInt(e.target.value) || 1) })}
                          />
                          <span className="text-[10px] text-muted-foreground whitespace-nowrap">
                            {getMonthLabel(startDate, Math.max(0, m.billing_month - 1))}
                          </span>
                        </div>
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          aria-label={`Percentage share for ${m.name}`}
                          min={0}
                          max={100}
                          step={0.5}
                          className="bg-secondary border border-input rounded px-2 py-0.5 w-16 text-right text-xs tabular-nums"
                          value={m.percentage}
                          onChange={e => updateMilestone(m.id, { percentage: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) })}
                        />
                      </td>
                      <td className="text-right tabular-nums font-semibold text-foreground">
                        {amount === 0 ? 'RM 0' : `RM ${formatCurrency(amount)}`}
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${m.name}`}
                          className="bg-secondary border border-input rounded px-2 py-0.5 text-xs capitalize"
                          value={m.status}
                          onChange={e => updateMilestone(m.id, { status: e.target.value as PaymentMilestone['status'] })}
                        >
                          {STATUS_OPTIONS.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => removeMilestone(m.id)}
                          className="text-muted-foreground hover:text-red-500 dark:hover:text-red-400 transition-colors"
                          title="Delete milestone"
                          aria-label={`Delete milestone ${m.name}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
