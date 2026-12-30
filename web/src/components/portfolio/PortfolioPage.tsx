import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Layers, TrendingUp, Percent, Users, ShieldAlert, Briefcase, Flame } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useAuthStore, useUIStore } from '../../store';
import { useMyProjects } from '../../hooks/useProjects';
import { useEngagementStore } from '../../store/engagementStore';
import { hydrateProjectEngagement } from '../../lib/engagementCloudSync';
import {
  calcRaidSummary,
  calcResource,
  calcTotals,
  formatCurrency,
  formatPercent,
  getMonthLabel,
} from '../../lib/calculations';

const ROLE_CATEGORIES = ['Architecture', 'Technology', 'Development', 'Consulting'] as const;

function heatCellClass(fte: number): string {
  if (fte <= 0) return 'bg-secondary/30 text-muted-foreground/40';
  if (fte <= 1.5) return 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/20';
  if (fte <= 3.5) return 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border-amber-500/30';
  return 'bg-red-500/25 text-red-700 dark:text-red-300 border-red-500/40 font-bold';
}

export function PortfolioPage() {
  const navigate = useNavigate();
  const { setActiveProject } = useUIStore();
  const { data: allProjects = [] } = useMyProjects();
  const {
    getResources,
    getRateCard,
    getConfig,
    getExpenses,
    getRaidItems,
    getMilestones,
    forex,
    secondaryCurrency,
  } = useEngagementStore();

  const [horizon, setHorizon] = useState<12 | 24 | 36>(12);

  const { isDemoMode } = useAuthStore();
  const projects = allProjects.filter(p => !p.is_template);
  const projectIdsKey = projects.map(p => p.id).join(',');

  useEffect(() => {
    if (isDemoMode || !projectIdsKey) return;
    for (const id of projectIdsKey.split(',')) {
      if (id) void hydrateProjectEngagement(id);
    }
  }, [isDemoMode, projectIdsKey]);
  const fxRate = forex.find(f => f.code === secondaryCurrency)?.rate ?? 1;

  const projectSummaries = projects.map(p => {
    const resources = getResources(p.id);
    const rateCard = getRateCard(p.id);
    const config = getConfig(p.id);
    const expenses = getExpenses(p.id);
    const raid = getRaidItems(p.id);
    const milestones = getMilestones(p.id);
    const calcRes = resources.filter(r => r.code).map(r => calcResource(r, config, rateCard));
    const totals = calcTotals(calcRes, expenses, config.risk_reserve ?? 0);
    const raidSummary = calcRaidSummary(raid, totals.baseCost);
    const milestonePct = milestones.reduce((s, m) => s + (m.percentage || 0), 0);

    return {
      project: p,
      config,
      resources,
      rateCard,
      totals,
      marginPct: totals.revenue > 0 ? totals.margin / totals.revenue : 0,
      manDays: totals.hours / 8,
      riskEmv: raidSummary.totalEmv,
      milestonePct,
    };
  });

  const totalRevenue = projectSummaries.reduce((s, x) => s + x.totals.revenue, 0);
  const totalMargin = projectSummaries.reduce((s, x) => s + x.totals.margin, 0);
  const weightedMarginPct = totalRevenue > 0 ? totalMargin / totalRevenue : 0;
  const totalMD = projectSummaries.reduce((s, x) => s + x.manDays, 0);
  const totalPM = projectSummaries.reduce((s, x) => s + x.totals.pm, 0);
  const totalEmv = projectSummaries.reduce((s, x) => s + x.riskEmv, 0);
  const activeCount = projects.filter(p => p.status === 'active').length;

  // Build baseline calendar anchor from earliest project start date
  const validStarts = projects
    .map(p => getConfig(p.id).start_date || p.start_date)
    .filter((d): d is string => Boolean(d))
    .sort();
  const baseStartStr = validStarts[0] ?? '2026-07-01';
  const baseStart = new Date(baseStartStr);

  // Aggregate monthly FTE heatmap by role category across ALL non-template projects
  const monthLabels = Array.from({ length: horizon }, (_, i) => getMonthLabel(baseStartStr, i));
  const heatmap: Record<string, number[]> = {};
  ROLE_CATEGORIES.forEach(cat => { heatmap[cat] = new Array<number>(horizon).fill(0); });
  const totalFTE = new Array<number>(horizon).fill(0);

  projectSummaries.forEach(({ project, config, resources, rateCard }) => {
    const pStartStr = config.start_date || project.start_date || baseStartStr;
    const pStart = new Date(pStartStr);
    const offset = Number.isNaN(pStart.getTime()) || Number.isNaN(baseStart.getTime())
      ? 0
      : (pStart.getFullYear() - baseStart.getFullYear()) * 12 + (pStart.getMonth() - baseStart.getMonth());

    resources.filter(r => r.code).forEach(r => {
      const rate = rateCard.find(rc => rc.code === r.code);
      const rawCat = rate?.category ?? 'Consulting';
      const cat = ROLE_CATEGORIES.includes(rawCat as (typeof ROLE_CATEGORIES)[number])
        ? rawCat
        : 'Consulting';
      (r.effort ?? []).forEach((val, m) => {
        if (!val || val <= 0) return;
        const gIdx = m + offset;
        if (gIdx >= 0 && gIdx < horizon) {
          heatmap[cat][gIdx] += val;
          totalFTE[gIdx] += val;
        }
      });
    });
  });

  let peakFTE = 0;
  let peakLabel = '—';
  totalFTE.forEach((v, i) => {
    if (v > peakFTE) {
      peakFTE = v;
      peakLabel = monthLabels[i];
    }
  });

  const chartData = projectSummaries.map(s => ({
    name: s.project.name.length > 22 ? `${s.project.name.slice(0, 22)}…` : s.project.name,
    Revenue: Math.round(s.totals.revenue),
    Cost: Math.round(s.totals.cost),
    Margin: Math.round(s.totals.margin),
  }));

  const TOOLTIP_STYLE = {
    backgroundColor: 'hsl(var(--card))',
    border: '1px solid hsl(var(--border))',
    borderRadius: '10px',
    color: 'hsl(var(--foreground))',
    fontSize: '12px',
  };

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-indigo-500/20 border border-indigo-500/30 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6 text-indigo-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">Portfolio Rollup &amp; Capacity Heatmap</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              Executive aggregation across {projects.length} engagements · Pipeline TCV, weighted margin &amp; monthly FTE demand
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-lg border border-border overflow-hidden text-xs font-bold">
          {([12, 24, 36] as const).map(m => (
            <button
              key={m}
              type="button"
              onClick={() => setHorizon(m)}
              className={`px-3 py-1.5 transition-colors ${horizon === m ? 'bg-primary text-primary-foreground' : 'bg-secondary text-muted-foreground hover:text-foreground'}`}
            >
              {m}M
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <TrendingUp className="w-3 h-3 text-brand-400" /> Total Pipeline TCV
          </p>
          <p className="text-xl font-black text-brand-600 dark:text-brand-400 mt-1 tabular-nums">RM {formatCurrency(totalRevenue)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{secondaryCurrency} {formatCurrency(totalRevenue, secondaryCurrency, fxRate)}</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <Percent className="w-3 h-3 text-emerald-600 dark:text-emerald-400" /> Weighted Margin
          </p>
          <p className={`text-xl font-black mt-1 tabular-nums ${weightedMarginPct >= 0.35 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
            {formatPercent(weightedMarginPct)}
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">RM {formatCurrency(totalMargin)} total</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <Users className="w-3 h-3 text-cyan-400" /> Total Effort
          </p>
          <p className="text-xl font-black text-foreground mt-1 tabular-nums">{Math.round(totalMD).toLocaleString()} MD</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">{totalPM.toFixed(1)} Person-Months</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <Briefcase className="w-3 h-3 text-indigo-400" /> Active Engagements
          </p>
          <p className="text-xl font-black text-foreground mt-1 tabular-nums">
            {activeCount} <span className="text-xs text-muted-foreground font-semibold">/ {projects.length}</span>
          </p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Excludes templates</p>
        </div>
        <div className="card p-4">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <ShieldAlert className="w-3 h-3 text-amber-400" /> Open Risk EMV
          </p>
          <p className="text-xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">RM {formatCurrency(totalEmv)}</p>
          <p className="text-[10px] text-muted-foreground mt-0.5">Across all RAID logs</p>
        </div>
      </div>

      {/* Pipeline Bar Chart */}
      <div className="card p-6 space-y-3">
        <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Pipeline Comparison by Engagement (MYR)</h3>
        <div className="h-64 min-w-0">
          <ResponsiveContainer width="100%" height={256} initialDimension={{ width: 800, height: 256 }}>
            <BarChart data={chartData} margin={{ top: 5, right: 16, left: 4, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="name" fontSize={10} tick={{ fill: '#9ca3af' }} />
              <YAxis fontSize={10} tick={{ fill: '#9ca3af' }} tickFormatter={v => `${(v / 1000000).toFixed(1)}M`} />
              <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: unknown) => `RM ${Number(v).toLocaleString()}`} />
              <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
              <Bar dataKey="Revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Cost" fill="#6b7280" radius={[4, 4, 0, 0]} />
              <Bar dataKey="Margin" fill="#10b981" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Monthly Role Capacity Heatmap */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Monthly Role Capacity Heatmap (FTE Demand)</h3>
            <p className="text-[11px] text-muted-foreground mt-0.5">Aggregated headcount demand across all non-template engagements</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full bg-red-500/15 text-red-700 dark:text-red-300 border border-red-500/30">
            <Flame className="w-3.5 h-3.5" />
            Peak: {peakFTE.toFixed(1)} FTE in {peakLabel}
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-secondary/50 border-b border-border text-[10px] uppercase tracking-wider text-muted-foreground">
                <th className="px-4 py-2.5 text-left sticky left-0 z-20 bg-card border-r border-border min-w-[140px]">Role Category</th>
                {monthLabels.map(label => (
                  <th key={label} className="px-2 py-2.5 text-center whitespace-nowrap min-w-[56px] border-r border-border/50">{label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {ROLE_CATEGORIES.map(cat => (
                <tr key={cat} className="border-b border-border">
                  <td className="px-4 py-2.5 font-semibold text-foreground sticky left-0 z-20 bg-card border-r border-border">{cat}</td>
                  {heatmap[cat].map((fte, idx) => (
                    <td key={idx} className={`px-1.5 py-2 text-center tabular-nums border-r border-border/40 text-[11px] ${heatCellClass(fte)}`}>
                      {fte > 0 ? fte.toFixed(1) : '·'}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-secondary/60 font-bold border-t border-input">
                <td className="px-4 py-2.5 text-foreground sticky left-0 z-20 bg-secondary border-r border-border">Total FTE</td>
                {totalFTE.map((fte, idx) => (
                  <td key={idx} className={`px-1.5 py-2 text-center tabular-nums border-r border-border/40 text-[11px] ${heatCellClass(fte)}`}>
                    {fte > 0 ? fte.toFixed(1) : '·'}
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Clickable Engagements Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Engagements Rollup (click a row to open)</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th className="min-w-[220px]">Project</th>
                <th>Customer</th>
                <th>Contract</th>
                <th>Status</th>
                <th className="text-right">Duration</th>
                <th className="text-right">Man-Days</th>
                <th className="text-right">Revenue (MYR)</th>
                <th className="text-right">Margin %</th>
                <th className="text-right">Risk EMV</th>
                <th className="text-right">Billing %</th>
              </tr>
            </thead>
            <tbody>
              {projectSummaries.map(s => (
                <tr
                  key={s.project.id}
                  onClick={() => { setActiveProject(s.project); navigate('/dashboard'); }}
                  className="cursor-pointer hover:bg-brand-500/5 transition-colors"
                >
                  <td className="font-semibold text-foreground">{s.project.name}</td>
                  <td className="text-muted-foreground text-xs">{s.config.customer_name || '—'}</td>
                  <td className="text-muted-foreground text-xs">{s.config.contract_type || '—'}</td>
                  <td className="capitalize text-xs text-foreground/90">{s.project.status.replace(/_/g, ' ')}</td>
                  <td className="text-right tabular-nums text-xs">{s.config.duration_months ?? 12}M</td>
                  <td className="text-right tabular-nums text-xs">{Math.round(s.manDays).toLocaleString()} MD</td>
                  <td className="text-right tabular-nums font-semibold text-foreground">RM {formatCurrency(s.totals.revenue)}</td>
                  <td className={`text-right tabular-nums font-bold ${s.marginPct >= 0.35 ? 'text-emerald-600 dark:text-emerald-400' : s.marginPct >= 0.25 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatPercent(s.marginPct)}
                  </td>
                  <td className="text-right tabular-nums text-amber-600 dark:text-amber-400 text-xs">RM {formatCurrency(s.riskEmv)}</td>
                  <td className={`text-right tabular-nums text-xs font-semibold ${Math.abs(s.milestonePct - 100) < 0.05 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                    {s.milestonePct.toFixed(0)}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
