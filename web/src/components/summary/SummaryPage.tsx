import { useMemo, useState } from 'react';
import { TrendingUp, Users, Briefcase, Calculator, Download, FileSpreadsheet, History, Trash2, type LucideIcon } from 'lucide-react';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { FeatureGate } from '../billing/FeatureGate';
import { useWBSElements } from '../../hooks/useWBS';
import {
  calcResource, calcTotals, formatCurrency, formatPM, formatPercent, type PricingSnapshot,
} from '../../lib/calculations';
import { exportPLSummaryPDF } from '../../lib/exportPDF';
import { exportProjectWorkbookExcel } from '../../lib/exportExcel';

function StatCard({ label, value, secondary, icon: Icon, color }: {
  label: string; value: string; secondary: string; icon: LucideIcon; color: string;
}) {
  const colors: Record<string, string> = {
    blue:    'bg-brand-500/15 text-brand-700 dark:text-brand-300 border-brand-500/20',
    green:   'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
    orange:  'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/20',
    emerald: 'bg-cyan-500/15 text-cyan-700 dark:text-cyan-300 border-cyan-500/20',
  };
  return (
    <div className="card p-5 flex items-center gap-4 hover:border-brand-500/30 transition-all duration-200 group">
      <div className={`p-3 rounded-xl border ${colors[color]} group-hover:scale-105 transition-transform duration-200`}>
        <Icon className="w-5 h-5" />
      </div>
      <div>
        <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80">{label}</p>
        <p className="text-2xl font-black text-foreground tracking-tight">{value}</p>
        <p className="text-[10px] text-muted-foreground/80 font-medium uppercase tracking-wide mt-0.5">{secondary}</p>
      </div>
    </div>
  );
}

export function SummaryPage() {
  const { activeProject } = useUIStore();
  const { success, error } = useToast();
  const {
    getResources, getRateCard, getConfig, getExpenses,
    getRaidItems, getMilestones, getSnapshots, setSnapshots,
    getArchitecture, secondaryCurrency, forex,
  } = useEngagementStore();

  const pid = activeProject?.id ?? '';
  const { data: wbsData } = useWBSElements(activeProject?.id ?? null);
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const config = getConfig(pid);
  const expenses = getExpenses(pid);
  const raidItems = getRaidItems(pid);
  const milestones = getMilestones(pid);
  const snapshots = getSnapshots(pid);

  const [snapVersion, setSnapVersion] = useState('');
  const [snapNotes, setSnapNotes] = useState('');
  const [compareA, setCompareA] = useState<string>('');
  const [compareB, setCompareB] = useState<string>('live');

  const fxEntry = forex.find(f => f.code === secondaryCurrency);
  const fxRate = fxEntry?.rate ?? 1;
  const sellFxRate = forex.find(f => f.code === (config.sell_currency || 'MYR'))?.rate ?? 1;

  const calcResources = useMemo(() =>
    resources.filter(r => r.code).map(r => calcResource(r, config, rateCard)),
    [resources, config, rateCard]
  );

  const totals = useMemo(
    () => calcTotals(calcResources, expenses, config.risk_reserve ?? 0),
    [calcResources, expenses, config.risk_reserve]
  );
  const marginPct = totals.revenue > 0 ? totals.margin / totals.revenue : 0;
  const totalManDays = totals.hours / 8;
  const laborRevenue = totals.revenue - totals.expenseRevenue;
  const blendedDayRate = totalManDays > 0 ? laborRevenue / totalManDays : 0;

  const liveSnapshot: PricingSnapshot = {
    id: 'live',
    project_id: pid,
    version: 'Live',
    label: 'Current Live Sizing',
    notes: '',
    created_at: new Date().toISOString(),
    contract_type: config.contract_type ?? 'Fixed Price (FP)',
    duration_months: config.duration_months ?? 12,
    global_discount: config.global_discount ?? 0,
    global_allowance: config.global_allowance ?? 0,
    risk_reserve: config.risk_reserve ?? 0,
    total_pm: totals.pm,
    total_man_days: totalManDays,
    total_hours: totals.hours,
    blended_day_rate: blendedDayRate,
    labor_revenue: laborRevenue,
    expense_revenue: totals.expenseRevenue,
    total_revenue: totals.revenue,
    base_cost: totals.baseCost,
    risk_buffer: totals.riskBuffer,
    total_cost: totals.cost,
    margin: totals.margin,
    margin_pct: marginPct,
  };

  const handleSaveSnapshot = () => {
    if (!activeProject) return;
    const maxMajor = snapshots.reduce((max, s) => {
      const m = /^v(\d+)/i.exec(s.version.trim());
      return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const baseVer = snapVersion.trim() || `v${maxMajor + 1}.0`;
    const existingVersions = new Set(snapshots.map(s => s.version.toLowerCase()));
    let ver = baseVer;
    let suffix = 2;
    while (existingVersions.has(ver.toLowerCase())) {
      ver = `${baseVer} (${suffix++})`;
    }
    const nextSnap: PricingSnapshot = {
      ...liveSnapshot,
      id: `snap-${crypto.randomUUID().slice(0, 8)}`,
      version: ver,
      label: `${ver} — ${config.contract_type ?? 'Commercial'}`,
      notes: snapNotes.trim(),
      created_at: new Date().toISOString(),
    };
    const nextList = [nextSnap, ...snapshots];
    setSnapshots(pid, nextList);
    if (!compareA) setCompareA(nextSnap.id);
    setSnapVersion('');
    setSnapNotes('');
    success('Pricing snapshot saved', `Captured ${ver} (RM ${formatCurrency(totals.revenue)}, ${formatPercent(marginPct)} margin).`);
  };

  const snapA = snapshots.find(s => s.id === compareA) ?? snapshots[0] ?? null;
  const snapB = compareB === 'live' ? liveSnapshot : (snapshots.find(s => s.id === compareB) ?? liveSnapshot);

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">P&L Summary</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project to view its P&L summary.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Profit &amp; Loss Summary</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name} · Auto-calculated from Rate Card × Effort</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={async () => {
              try {
                await exportProjectWorkbookExcel({
                  project: activeProject,
                  config,
                  rateCard,
                  resources,
                  calcResources,
                  expenses,
                  totals,
                  wbs: wbsData?.flat ?? [],
                  milestones,
                  raidItems,
                  sellFxRate,
                });
              } catch (err) {
                error('Export failed', err instanceof Error ? err.message : 'Unable to generate Excel file.');
              }
            }}
            className="btn-secondary"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Export Excel (.xlsx)
          </button>
          <button
            onClick={async () => {
              try {
                await exportPLSummaryPDF(activeProject.name, calcResources, expenses, totals, config, sellFxRate);
              } catch (err) {
                error('PDF export failed', err instanceof Error ? err.message : 'Unable to generate PDF file.');
              }
            }}
            className="btn-secondary"
          >
            <Download className="w-4 h-4" />
            Export PDF
          </button>
          <button
            onClick={async () => {
              try {
                const m = await import('../../lib/exportDocx');
                await m.generateSOW(
                  activeProject,
                  wbsData?.flat ?? [],
                  calcResources,
                  totals,
                  config,
                  sellFxRate,
                  raidItems,
                  milestones,
                  getArchitecture(pid)
                );
              } catch (err) {
                error('SOW export failed', err instanceof Error ? err.message : 'Unable to generate Word document.');
              }
            }}
            className="btn-primary bg-blue-600 hover:bg-blue-700 text-white"
          >
            <Download className="w-4 h-4" />
            Download SOW (.docx)
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Total Revenue" value={totals.revenue === 0 ? 'RM 0' : `RM ${formatCurrency(totals.revenue)}`} secondary={`${secondaryCurrency} ${totals.revenue === 0 ? '0.00' : formatCurrency(totals.revenue, secondaryCurrency, fxRate)}`} icon={TrendingUp} color="blue" />
        <StatCard label="Total Effort" value={`${formatPM(totals.pm)} PM`} secondary={`${Math.round(totalManDays).toLocaleString()} MD · ${totals.hours.toLocaleString()} hrs`} icon={Users} color="green" />
        <StatCard label="Other Costs" value={totals.expenseCost === 0 ? 'RM 0' : `RM ${formatCurrency(totals.expenseCost)}`} secondary="Procurement & Expenses" icon={Briefcase} color="orange" />
        <StatCard label="Net Margin" value={formatPercent(marginPct)} secondary={totals.margin === 0 ? 'RM 0' : `RM ${formatCurrency(totals.margin)}`} icon={Calculator} color="emerald" />
      </div>

      {/* Resource Table */}
      <div className="card overflow-hidden">
        <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Resource &amp; Additional Yield</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Resource / Item</th>
                <th>Code / Category</th>
                <th className="text-center">PM / Qty</th>
                <th className="text-right">Revenue (MYR)</th>
                <th className="text-right">Cost (MYR)</th>
                <th className="text-right text-emerald-600 dark:text-emerald-400">Margin %</th>
              </tr>
            </thead>
            <tbody>
              {calcResources.map((res, i) => (
                <tr key={i}>
                  <td className="font-semibold text-foreground">{res.name}</td>
                  <td>
                    <span className="font-mono text-brand-400 text-xs mr-2">{res.code}</span>
                    <span className="text-muted-foreground/80 text-xs">{res.title}</span>
                  </td>
                  <td className="text-center tabular-nums">{formatPM(res.totalPM)}</td>
                  <td className="text-right tabular-nums font-medium text-foreground">{formatCurrency(res.revenue)}</td>
                  <td className="text-right tabular-nums text-muted-foreground">
                    {formatCurrency(res.costTotal)}
                    {res.extraCost > 0 && (
                      <span className="block text-[10px] text-amber-400">incl. RM{res.extraCost.toLocaleString()} extras</span>
                    )}
                  </td>
                  <td className={`text-right tabular-nums font-bold ${res.marginPct >= 0.4 ? 'text-emerald-600 dark:text-emerald-400' : res.marginPct >= 0.2 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                    {formatPercent(res.marginPct)}
                  </td>
                </tr>
              ))}
              {expenses.map(exp => {
                const expMarginPct = exp.sell > 0 ? (exp.sell - exp.cost) / exp.sell : 0;
                const expMarginColor = expMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : expMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';
                return (
                <tr key={exp.id} className="bg-amber-500/5">
                  <td className="font-semibold text-amber-700 dark:text-amber-300 italic">{exp.description}</td>
                  <td><span className="badge-amber text-[10px] uppercase">{exp.category}</span></td>
                  <td className="text-center text-muted-foreground/80">—</td>
                  <td className="text-right tabular-nums text-foreground">{formatCurrency(exp.sell)}</td>
                  <td className="text-right tabular-nums text-muted-foreground">{formatCurrency(exp.cost)}</td>
                  <td className={`text-right tabular-nums font-bold ${expMarginColor}`}>
                    {formatPercent(expMarginPct)}
                  </td>
                </tr>
                );
              })}
              {totals.baseCost > 0 && (
                <tr className="bg-secondary/40 border-t border-border">
                  <td colSpan={3} className="px-4 py-2.5 text-xs font-semibold text-muted-foreground">Base Cost Subtotal (Labor + Expenses)</td>
                  <td className="text-right tabular-nums text-muted-foreground">{formatCurrency(totals.revenue)}</td>
                  <td className="text-right tabular-nums font-semibold text-foreground">{formatCurrency(totals.baseCost)}</td>
                  <td className="text-right tabular-nums text-muted-foreground">
                    {formatPercent(totals.revenue > 0 ? (totals.revenue - totals.baseCost) / totals.revenue : 0)}
                  </td>
                </tr>
              )}
              {(totals.riskBuffer > 0 || (config.risk_reserve ?? 0) > 0) && (
                <tr className="bg-amber-500/5">
                  <td colSpan={3} className="px-4 py-2.5 text-xs font-semibold text-amber-600 dark:text-amber-300">
                    Risk Reserve Buffer ({((config.risk_reserve ?? 0) * 100).toFixed(1)}% Contingency)
                  </td>
                  <td className="text-right text-muted-foreground">—</td>
                  <td className="text-right tabular-nums font-semibold text-amber-600 dark:text-amber-300">{formatCurrency(totals.riskBuffer)}</td>
                  <td className="text-right text-muted-foreground">—</td>
                </tr>
              )}
            </tbody>
            <tfoot>
              <tr className="bg-secondary font-bold border-t border-input">
                <td colSpan={3} className="px-4 py-3 text-xs uppercase tracking-widest text-muted-foreground/80">Combined Totals</td>
                <td className="px-4 py-3 text-right text-foreground tabular-nums">{formatCurrency(totals.revenue)}</td>
                <td className="px-4 py-3 text-right text-muted-foreground tabular-nums">{formatCurrency(totals.cost)}</td>
                <td className={`px-4 py-3 text-right tabular-nums font-black ${marginPct >= 0.3 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                  {formatPercent(marginPct)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Pricing Version Snapshots & BAFO Diff (Pro) */}
      <FeatureGate feature="enterprise" compact>
      <div className="card p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <History className="w-4 h-4 text-brand-400" />
            <div>
              <h3 className="text-sm font-bold text-foreground">Pricing Version Snapshots &amp; BAFO Diff</h3>
              <p className="text-xs text-muted-foreground">Save immutable commercial rounds (v1.0 → BAFO → Signed) and compare deltas side-by-side.</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              className="input text-xs py-1.5 w-32"
              placeholder="e.g. v2.1 BAFO"
              value={snapVersion}
              onChange={e => setSnapVersion(e.target.value)}
            />
            <input
              className="input text-xs py-1.5 w-48"
              placeholder="Notes (optional)…"
              value={snapNotes}
              onChange={e => setSnapNotes(e.target.value)}
            />
            <button type="button" onClick={handleSaveSnapshot} className="btn-primary btn-sm">
              Save Snapshot
            </button>
          </div>
        </div>

        {snapshots.length === 0 ? (
          <p className="text-xs text-muted-foreground py-4 text-center">No snapshots saved yet. Click Save Snapshot to lock the current pricing round.</p>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {snapshots.map(s => (
                <div key={s.id} className="p-3 rounded-xl border border-border bg-secondary/30 space-y-1.5 min-w-0 overflow-hidden break-words">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-brand-600 dark:text-brand-400 font-mono truncate">{s.version}</span>
                    <button
                      type="button"
                      onClick={() => setSnapshots(pid, snapshots.filter(x => x.id !== s.id))}
                      className="text-muted-foreground hover:text-red-500 dark:hover:text-red-400 shrink-0"
                      title="Delete snapshot"
                      aria-label={`Delete snapshot ${s.version}`}
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                  <p className="text-sm font-black text-foreground tabular-nums">
                    RM {formatCurrency(s.total_revenue)} · <span className={s.margin_pct >= 0.35 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}>{formatPercent(s.margin_pct)}</span>
                  </p>
                  <p className="text-[11px] text-muted-foreground tabular-nums">
                    {Math.round(s.total_man_days).toLocaleString()} MD · Disc {(s.global_discount * 100).toFixed(1)}% · Risk {(s.risk_reserve * 100).toFixed(1)}%
                  </p>
                  {s.notes && <p className="text-[11px] text-muted-foreground/90 italic break-words">{s.notes}</p>}
                  <p className="text-[10px] text-muted-foreground/70">{new Date(s.created_at).toLocaleDateString()}</p>
                </div>
              ))}
            </div>

            {snapA && (
              <div className="border-t border-border pt-4 space-y-3">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-bold text-muted-foreground uppercase tracking-widest">Compare:</span>
                  <select
                    aria-label="Baseline snapshot"
                    className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs max-w-[220px] truncate"
                    value={snapA.id}
                    onChange={e => setCompareA(e.target.value)}
                  >
                    {snapshots.map(s => <option key={s.id} value={s.id}>{s.version}</option>)}
                  </select>
                  <span className="text-muted-foreground">vs</span>
                  <select
                    aria-label="Target snapshot"
                    className="bg-secondary border border-input rounded-lg px-2 py-1 text-xs max-w-[220px] truncate"
                    value={compareB}
                    onChange={e => setCompareB(e.target.value)}
                  >
                    <option value="live">Current Live Sizing</option>
                    {snapshots.map(s => <option key={s.id} value={s.id}>{s.version}</option>)}
                  </select>
                </div>
                <div className="overflow-x-auto">
                  <table className="table">
                    <thead>
                      <tr>
                        <th>Metric</th>
                        <th className="text-right max-w-[160px] truncate">{snapA.version}</th>
                        <th className="text-right max-w-[160px] truncate">{snapB.version}</th>
                        <th className="text-right">Delta</th>
                      </tr>
                    </thead>
                    <tbody>
                      {[
                        { label: 'Total Revenue (MYR)', a: snapA.total_revenue, b: snapB.total_revenue, fmt: (v: number) => `RM ${formatCurrency(v)}`, roundInt: true, lowerIsBetter: false },
                        { label: 'Total Cost incl. Risk (MYR)', a: snapA.total_cost, b: snapB.total_cost, fmt: (v: number) => `RM ${formatCurrency(v)}`, roundInt: true, lowerIsBetter: true },
                        { label: 'Net Margin %', a: snapA.margin_pct * 100, b: snapB.margin_pct * 100, fmt: (v: number) => `${v.toFixed(1)}%`, roundInt: false, lowerIsBetter: false },
                        { label: 'Total Man-Days', a: snapA.total_man_days, b: snapB.total_man_days, fmt: (v: number) => `${Math.round(v).toLocaleString()} MD`, roundInt: true, lowerIsBetter: false },
                        { label: 'Blended Labor Day Rate', a: snapA.blended_day_rate, b: snapB.blended_day_rate, fmt: (v: number) => `RM ${formatCurrency(v)}`, roundInt: true, lowerIsBetter: false },
                        { label: 'Global Discount %', a: snapA.global_discount * 100, b: snapB.global_discount * 100, fmt: (v: number) => `${v.toFixed(1)}%`, roundInt: false, lowerIsBetter: true },
                        { label: 'Risk Reserve %', a: snapA.risk_reserve * 100, b: snapB.risk_reserve * 100, fmt: (v: number) => `${v.toFixed(1)}%`, roundInt: false, lowerIsBetter: true },
                      ].map(row => {
                        const rawDelta = row.b - row.a;
                        const delta = row.roundInt
                          ? (Math.round(rawDelta) === 0 ? 0 : Math.round(rawDelta))
                          : (Math.abs(rawDelta) < 0.05 ? 0 : rawDelta);
                        const isPositive = row.lowerIsBetter ? delta < 0 : delta > 0;
                        const deltaColor = delta === 0
                          ? 'text-muted-foreground'
                          : isPositive
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-red-600 dark:text-red-400';
                        const absFmt = row.fmt(Math.abs(delta));
                        const formattedDelta = delta === 0 ? '—' : `${delta > 0 ? '+' : '-'}${absFmt}`;
                        return (
                          <tr key={row.label}>
                            <td className="font-medium text-foreground">{row.label}</td>
                            <td className="text-right tabular-nums text-muted-foreground">{row.fmt(row.a)}</td>
                            <td className="text-right tabular-nums text-foreground font-semibold">{row.fmt(row.b)}</td>
                            <td className={`text-right tabular-nums font-bold ${deltaColor}`}>
                              {formattedDelta}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
      </FeatureGate>
    </div>
  );
}
