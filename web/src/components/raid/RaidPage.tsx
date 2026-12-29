import { useMemo, useState } from 'react';
import { ShieldAlert, Plus, Trash2, Check, FileText } from 'lucide-react';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import {
  calcRaidSummary,
  calcResource,
  calcTotals,
  formatCurrency,
  type RaidItem,
  type RaidStatus,
  type RaidType,
} from '../../lib/calculations';

const RAID_TYPES: RaidType[] = ['Risk', 'Assumption', 'Issue', 'Dependency'];
const RAID_STATUSES: RaidStatus[] = ['Open', 'Mitigated', 'Accepted', 'Closed'];

const TYPE_STYLES: Record<RaidType, string> = {
  Risk: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30',
  Assumption: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30',
  Issue: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30',
  Dependency: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30',
};

export function RaidPage() {
  const { activeProject } = useUIStore();
  const {
    getRaidItems,
    setRaidItems,
    getResources,
    getRateCard,
    getExpenses,
    getConfig,
    updateConfig,
  } = useEngagementStore();
  const { success } = useToast();

  const pid = activeProject?.id ?? '';
  const items = getRaidItems(pid);
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const expenses = getExpenses(pid);
  const config = getConfig(pid);

  const [filterType, setFilterType] = useState<'All' | RaidType>('All');

  const totals = useMemo(() => {
    const calcRes = resources.filter(r => r.code).map(r => calcResource(r, config, rateCard));
    return calcTotals(calcRes, expenses, config.risk_reserve ?? 0);
  }, [resources, config, rateCard, expenses]);

  const summary = useMemo(
    () => calcRaidSummary(items, totals.baseCost),
    [items, totals.baseCost]
  );

  const filteredItems = useMemo(
    () => items.filter(i => filterType === 'All' || i.type === filterType),
    [items, filterType]
  );

  const sowCount = items.filter(i => i.include_in_sow).length;

  const addItem = () => {
    setRaidItems(pid, [
      {
        id: `raid-${crypto.randomUUID().slice(0, 6)}`,
        project_id: pid,
        type: filterType === 'All' ? 'Risk' : filterType,
        title: 'New RAID Item',
        description: '',
        owner: 'Delivery PM',
        probability: 30,
        cost_impact: 50000,
        mitigation: '',
        status: 'Open',
        include_in_sow: true,
      },
      ...items,
    ]);
  };

  const updateItem = (id: string, patch: Partial<RaidItem>) => {
    setRaidItems(pid, items.map(i => i.id === id ? { ...i, ...patch } : i));
  };

  const deleteItem = (id: string) => {
    setRaidItems(pid, items.filter(i => i.id !== id));
  };

  const applyRecommendedReserve = () => {
    if (!pid) return;
    const clamped = Math.min(0.3, Math.max(0, Number(summary.recommendedReservePct.toFixed(4))));
    updateConfig(pid, { risk_reserve: clamped });
    success(
      'Risk reserve updated',
      `Applied ${(clamped * 100).toFixed(1)}% (derived from EMV RM ${formatCurrency(summary.totalEmv)}) to project commercials.`
    );
  };

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">RAID Log &amp; Risk Reserve</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project to manage RAID items and risk reserve.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center shrink-0">
            <ShieldAlert className="w-6 h-6 text-amber-400" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">RAID Log &amp; Quantified Risk Reserve</h1>
            <p className="text-sm text-muted-foreground mt-0.5">
              {activeProject.name} · Quantify Expected Monetary Value (EMV = P × Impact) &amp; auto-insert assumptions into SOW Word (.docx)
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={applyRecommendedReserve}
            className="btn-secondary"
            disabled={totals.baseCost <= 0}
          >
            <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            Apply {Math.min(30, summary.recommendedReservePct * 100).toFixed(1)}% to Risk Reserve
            {summary.recommendedReservePct > 0.3 && ' (30% cap)'}
          </button>
          <button type="button" onClick={addItem} className="btn-primary">
            <Plus className="w-4 h-4" /> Add RAID Item
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Total Open Risk EMV</p>
          <p className="text-2xl font-black text-amber-600 dark:text-amber-400 mt-1 tabular-nums">RM {formatCurrency(summary.totalEmv)}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">Current buffer: RM {formatCurrency(totals.riskBuffer)}</p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Recommended Risk Reserve</p>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">
            {(summary.recommendedReservePct * 100).toFixed(1)}%
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Active setting: {((config.risk_reserve ?? 0) * 100).toFixed(1)}% of base cost
          </p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground">Open Risks / Issues</p>
          <p className="text-2xl font-black text-red-600 dark:text-red-400 mt-1 tabular-nums">
            {summary.openRiskCount} <span className="text-sm text-muted-foreground font-semibold">/ {summary.issueCount}</span>
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.dependencyCount} open dependencies</p>
        </div>
        <div className="card p-5">
          <p className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground flex items-center gap-1">
            <FileText className="w-3.5 h-3.5 text-brand-600 dark:text-brand-400" /> Auto-Included in SOW
          </p>
          <p className="text-2xl font-black text-brand-600 dark:text-brand-400 mt-1 tabular-nums">{sowCount}</p>
          <p className="text-[11px] text-muted-foreground mt-0.5">{summary.assumptionCount} assumptions logged</p>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5">
        {(['All', ...RAID_TYPES] as const).map(t => (
          <button
            key={t}
            type="button"
            onClick={() => setFilterType(t)}
            className={`text-xs px-3 py-1.5 rounded-lg border font-medium transition-colors ${
              filterType === t
                ? 'border-brand-500 bg-brand-500/15 text-foreground'
                : 'border-border bg-secondary/40 text-muted-foreground hover:text-foreground'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table w-full [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2">
            <thead>
              <tr>
                <th className="w-24">Type</th>
                <th className="min-w-[165px]">Item &amp; Description</th>
                <th className="w-24">Owner</th>
                <th className="text-right w-16 whitespace-nowrap">Prob %</th>
                <th className="text-right w-24 whitespace-nowrap">Impact</th>
                <th className="text-right w-24 whitespace-nowrap">EMV</th>
                <th className="min-w-[130px]">Mitigation</th>
                <th className="w-24">Status</th>
                <th className="text-center w-14 whitespace-nowrap">In SOW</th>
                <th className="w-8"></th>
              </tr>
            </thead>
            <tbody>
              {filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={10} className="text-center py-8 text-muted-foreground text-sm">
                    No RAID items found. Click Add RAID Item or parse an RFP/SOW document.
                  </td>
                </tr>
              ) : (
                filteredItems.map(item => {
                  const emv = item.type === 'Risk' ? (item.probability / 100) * item.cost_impact : 0;
                  return (
                    <tr key={item.id}>
                      <td>
                        <select
                          aria-label={`RAID type for ${item.title}`}
                          className={`border rounded-lg px-2 py-0.5 text-[11px] font-bold outline-none ${TYPE_STYLES[item.type]}`}
                          value={item.type}
                          onChange={e => updateItem(item.id, { type: e.target.value as RaidType })}
                        >
                          {RAID_TYPES.map(t => <option key={t} value={t} className="bg-card text-foreground">{t}</option>)}
                        </select>
                      </td>
                      <td>
                        <input
                          title={item.title}
                          aria-label={`RAID title: ${item.title}`}
                          className="bg-transparent outline-none text-foreground font-medium w-full text-xs truncate"
                          value={item.title}
                          onChange={e => updateItem(item.id, { title: e.target.value })}
                        />
                        <input
                          title={item.description}
                          aria-label={`RAID description for ${item.title}`}
                          className="bg-transparent outline-none text-muted-foreground w-full text-[11px] mt-0.5 truncate"
                          placeholder="Add detail…"
                          value={item.description}
                          onChange={e => updateItem(item.id, { description: e.target.value })}
                        />
                      </td>
                      <td>
                        <input
                          title={item.owner}
                          aria-label={`Owner for ${item.title}`}
                          className="bg-transparent outline-none text-muted-foreground w-20 text-xs truncate"
                          value={item.owner}
                          onChange={e => updateItem(item.id, { owner: e.target.value })}
                        />
                      </td>
                      <td className="text-right">
                        {item.type === 'Risk' ? (
                          <input
                            type="number"
                            aria-label={`Probability percent for ${item.title}`}
                            min={0}
                            max={100}
                            className="bg-secondary border border-input rounded px-1 py-0.5 w-12 text-right text-xs tabular-nums"
                            value={item.probability}
                            onChange={e => updateItem(item.id, { probability: Math.max(0, Math.min(100, parseFloat(e.target.value) || 0)) })}
                          />
                        ) : (
                          <span className="text-muted-foreground/50 text-xs">—</span>
                        )}
                      </td>
                      <td className="text-right">
                        {item.type === 'Risk' ? (
                          <input
                            type="number"
                            aria-label={`Cost impact for ${item.title}`}
                            min={0}
                            step={5000}
                            className="bg-secondary border border-input rounded px-1 py-0.5 w-20 text-right text-xs tabular-nums"
                            value={item.cost_impact}
                            onChange={e => updateItem(item.id, { cost_impact: Math.max(0, parseFloat(e.target.value) || 0) })}
                          />
                        ) : (
                          <span className="text-muted-foreground/50 text-xs">—</span>
                        )}
                      </td>
                      <td className="text-right tabular-nums font-bold text-amber-600 dark:text-amber-400 text-xs whitespace-nowrap">
                        {item.type === 'Risk' && item.status !== 'Closed' && item.status !== 'Mitigated' ? `RM ${formatCurrency(emv)}` : '—'}
                      </td>
                      <td>
                        <input
                          title={item.mitigation}
                          aria-label={`Mitigation plan for ${item.title}`}
                          className="bg-transparent outline-none text-muted-foreground w-full text-xs truncate"
                          placeholder="Mitigation plan…"
                          value={item.mitigation}
                          onChange={e => updateItem(item.id, { mitigation: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`Status for ${item.title}`}
                          className="bg-secondary border border-input rounded px-2 py-0.5 text-xs"
                          value={item.status}
                          onChange={e => updateItem(item.id, { status: e.target.value as RaidStatus })}
                        >
                          {RAID_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </td>
                      <td className="text-center">
                        <input
                          type="checkbox"
                          aria-label={`Include ${item.title} in SOW`}
                          checked={item.include_in_sow}
                          onChange={e => updateItem(item.id, { include_in_sow: e.target.checked })}
                          className="accent-brand-500"
                          title="Auto-include in exported SOW (.docx)"
                        />
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => deleteItem(item.id)}
                          className="text-muted-foreground hover:text-red-500 dark:hover:text-red-400 transition-colors"
                          title="Delete item"
                          aria-label={`Delete RAID item ${item.title}`}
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
