import { useState } from 'react';
import { Plus, Trash2, RefreshCw, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { useWBSElements } from '../../hooks/useWBS';
import type { EngagementResource } from '../../lib/calculations';
import { getMonthLabel, formatPM, getLeafWBSHours } from '../../lib/calculations';

const DISPLAY_MONTH_OPTIONS = [12, 24, 36, 48, 60];

function pickDisplayMonths(durationMonths?: number): number {
  const target = durationMonths && durationMonths > 0 ? durationMonths : 24;
  return DISPLAY_MONTH_OPTIONS.find(opt => opt >= target) ?? 60;
}

export function EffortPage() {
  const { activeProject } = useUIStore();
  const { success, warning } = useToast();
  const { getResources, setResources, getRateCard, getConfig } = useEngagementStore();

  const pid = activeProject?.id ?? '';
  const { data: wbsData } = useWBSElements(activeProject?.id ?? null);
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const config = getConfig(pid);
  const hoursPerMonth = config.hours_per_month ?? 146;
  const wbsLeafHours = getLeafWBSHours(wbsData?.flat ?? []);
  const wbsLeafMD = wbsLeafHours / 8;
  const defaultMonths = pickDisplayMonths(config.duration_months);
  const [monthOverride, setMonthOverride] = useState<{ pid: string; months: number } | null>(null);
  const numMonths = monthOverride?.pid === pid ? monthOverride.months : defaultMonths;
  const setNumMonths = (months: number) => setMonthOverride({ pid, months });

  const validCodes = new Set(rateCard.map(rc => rc.code));
  const codedResources = resources.filter(r => r.code && validCodes.has(r.code));
  const uncodedResources = resources.filter(r => !r.code || !validCodes.has(r.code));

  const effortPlanHours = codedResources.reduce((s, r) =>
    s + (r.effort as (number | null)[]).reduce((ss: number, v) => ss + (v ?? 0), 0), 0
  ) * hoursPerMonth;
  const uncodedHours = uncodedResources.reduce((s, r) =>
    s + (r.effort as (number | null)[]).reduce((ss: number, v) => ss + (v ?? 0), 0), 0
  ) * hoursPerMonth;
  const effortPlanMD = effortPlanHours / 8;
  const uncodedMD = uncodedHours / 8;
  const mdVariance = effortPlanMD - wbsLeafMD;
  const roundedMdVar = Math.round(mdVariance) === 0 ? 0 : Math.round(mdVariance);
  const variancePct = wbsLeafMD > 0 ? Math.abs(mdVariance) / wbsLeafMD : 0;

  const syncEffortToWBS = () => {
    if (!pid || wbsLeafHours <= 0) return;
    const targetPM = wbsLeafHours / hoursPerMonth;
    const months = Math.max(1, Math.min(60, Math.round(config.duration_months ?? 12)));
    if (resources.length === 0) {
      const perMonth = Number((targetPM / months).toFixed(2));
      const effort = Array.from({ length: 60 }, (_, i) => i < months ? perMonth : null);
      const remainder = Number((targetPM - perMonth * months).toFixed(2));
      if (months > 0 && effort[months - 1] !== null) {
        effort[months - 1] = Math.max(0, Number(((effort[months - 1] ?? 0) + remainder).toFixed(2)));
      }
      setResources(pid, [{
        id: crypto.randomUUID(),
        project_id: pid,
        name: 'Blended Delivery Team',
        code: rateCard[0]?.code ?? '00S36I',
        effort,
      }]);
      success('Effort Plan created from WBS', `Created Blended Delivery Team matching ${Math.round(wbsLeafMD).toLocaleString()} MD.`);
    } else if (codedResources.length === 0) {
      warning('Assign a Job Code first', 'Add or assign a valid Rate Card code before syncing Effort with WBS.');
    } else if (effortPlanHours <= 0) {
      const totalCells = codedResources.length * months;
      const perCell = Number((targetPM / totalCells).toFixed(2));
      const remainder = Number((targetPM - perCell * totalCells).toFixed(2));
      const lastCodedId = codedResources[codedResources.length - 1]?.id;
      setResources(pid, resources.map((r, rIdx) => {
        if (!r.code || !validCodes.has(r.code)) return r;
        const isLastCoded = lastCodedId ? r.id === lastCodedId : rIdx === resources.length - 1;
        const effort = Array.from({ length: 60 }, (_, i) => i < months ? perCell : null);
        if (isLastCoded && months > 0 && effort[months - 1] !== null) {
          effort[months - 1] = Math.max(0, Number(((effort[months - 1] ?? 0) + remainder).toFixed(2)));
        }
        return { ...r, effort };
      }));
      success('Effort Plan populated from WBS', `Distributed ${Math.round(wbsLeafMD).toLocaleString()} MD across ${codedResources.length} coded resource(s).`);
    } else {
      const scale = wbsLeafHours / effortPlanHours;
      let scaledSum = 0;
      let lastPos: { resIdx: number; mIdx: number } | null = null;
      const next = resources.map((r, rIdx) => {
        if (!r.code || !validCodes.has(r.code)) return r;
        const effort = r.effort.map((v, mIdx) => {
          if (v !== null && v > 0) {
            const sv = Number((v * scale).toFixed(2));
            scaledSum += sv;
            lastPos = { resIdx: rIdx, mIdx };
            return sv;
          }
          return v;
        });
        return { ...r, effort };
      });
      if (lastPos) {
        const { resIdx, mIdx } = lastPos;
        const remainder = Number((targetPM - scaledSum).toFixed(2));
        const cur = next[resIdx].effort[mIdx] ?? 0;
        next[resIdx].effort[mIdx] = Math.max(0, Number((cur + remainder).toFixed(2)));
      }
      setResources(pid, next);
      success('Effort Plan synced to WBS', `Scaled coded resource allocations to match ${Math.round(wbsLeafMD).toLocaleString()} MD.`);
    }
  };

  const updateResource = (idx: number, updates: Partial<EngagementResource>) => {
    const next = [...resources];
    next[idx] = { ...next[idx], ...updates };
    setResources(pid, next);
  };

  const updateEffort = (resIdx: number, mIdx: number, val: string) => {
    const next = [...resources];
    const targetLen = Math.max(60, numMonths, mIdx + 1);
    const padded: (number | null)[] = Array.from(
      { length: targetLen },
      (_, i) => next[resIdx].effort[i] ?? null
    );
    const parsed = val === '' ? null : parseFloat(val);
    padded[mIdx] = parsed !== null && !Number.isFinite(parsed) ? null : parsed === null ? null : Math.max(0, parsed);
    next[resIdx] = {
      ...next[resIdx],
      effort: padded,
    };
    setResources(pid, next);
  };

  const addResource = () => {
    setResources(pid, [...resources, {
      id: crypto.randomUUID(),
      project_id: pid,
      name: '',
      code: '',
      effort: new Array(60).fill(null),
    }]);
  };

  const deleteResource = (idx: number) => {
    setResources(pid, resources.filter((_, i) => i !== idx));
  };

  const monthTotals = Array.from({ length: numMonths }, (_, i) =>
    resources.reduce((s, r) => s + ((r.effort[i] as number | null) ?? 0), 0)
  );

  const grandTotal = resources.reduce((s, r) =>
    s + (r.effort as (number | null)[]).reduce((ss: number, v) => ss + (v ?? 0), 0), 0
  );

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">Effort Planning</h1>
        <div className="card p-16 flex flex-col items-center justify-center text-center gap-4">
          <p className="text-muted-foreground text-sm">Select a project to manage resource allocation.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Resource Allocation & Effort Plan</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name} · Person-Months</p>
        </div>
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground font-medium">Display:</span>
            <select
              value={numMonths}
              onChange={e => setNumMonths(parseInt(e.target.value))}
              className="bg-secondary border border-input rounded-lg px-3 py-1.5 text-sm text-foreground outline-none focus:border-brand-500"
            >
              {DISPLAY_MONTH_OPTIONS.map(v => <option key={v} value={v}>{v}M</option>)}
            </select>
          </div>
          <button onClick={addResource} className="btn-primary">
            <Plus className="w-4 h-4" /> Add Resource
          </button>
        </div>
      </div>

      {/* WBS ↔ Effort Reconciliation Banner */}
      {wbsLeafMD > 0 && (
        <div className={`card px-4 py-3 flex flex-wrap items-center justify-between gap-3 border ${
          variancePct <= 0.02
            ? 'border-emerald-500/30 bg-emerald-500/5'
            : 'border-amber-500/30 bg-amber-500/5'
        }`}>
          <div className="flex items-center gap-2.5 text-xs">
            {variancePct <= 0.02 ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            <span className="text-foreground">
              <strong>WBS ↔ Effort Reconciliation:</strong>{' '}
              WBS Leaf: <span className="font-mono font-semibold">{Math.round(wbsLeafMD).toLocaleString()} MD</span>
              {' · '}
              Effort Plan: <span className="font-mono font-semibold">{Math.round(effortPlanMD).toLocaleString()} MD</span>
              {' · '}
              Variance:{' '}
              <span className={`font-mono font-bold ${variancePct <= 0.02 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                {roundedMdVar > 0 ? '+' : ''}{roundedMdVar.toLocaleString()} MD ({(variancePct * 100).toFixed(1)}%)
              </span>
              {uncodedMD > 0 && (
                <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-600 dark:text-amber-300 font-medium">
                  +{Math.round(uncodedMD).toLocaleString()} MD uncoded (excluded from P&amp;L)
                </span>
              )}
            </span>
          </div>
          {variancePct > 0.02 && (
            <button type="button" onClick={syncEffortToWBS} className="btn-secondary btn-sm text-xs">
              <RefreshCw className="w-3.5 h-3.5" />
              Sync Effort to Match WBS
            </button>
          )}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="overflow-x-auto max-h-[70vh]">
          <table className="w-full text-xs border-collapse">
            {/* Header */}
            <thead className="sticky top-0 z-30">
              <tr className="bg-card border-b border-border text-muted-foreground uppercase tracking-wider text-[10px]">
                <th className="px-2 py-3 text-center font-bold border-r border-border sticky left-0 z-40 bg-card w-10 min-w-[40px] max-w-[40px]">#</th>
                <th className="px-3 py-3 text-left font-bold border-r border-border sticky left-[40px] z-40 bg-card w-[180px] min-w-[180px] max-w-[180px]">Resource Name</th>
                <th className="px-3 py-3 text-left font-bold border-r border-border sticky left-[220px] z-40 bg-card w-[170px] min-w-[170px] max-w-[170px] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.2)]">Job Code</th>
                <th className="px-2 py-3 text-center font-bold border-r border-border min-w-[84px]">Per Diem</th>
                <th className="px-2 py-3 text-center font-bold border-r border-border min-w-[84px]">Travel</th>
                <th className="px-2 py-3 text-center font-bold border-r border-border min-w-[84px]">Stay</th>
                <th className="px-2 py-3 text-center font-bold border-r border-border min-w-[84px]">COLA</th>
                {Array.from({ length: numMonths }, (_, i) => (
                  <th key={i} className="px-2 py-3 text-center font-bold border-r border-border min-w-[60px] whitespace-nowrap">
                    {getMonthLabel(config.start_date ?? '', i)}
                  </th>
                ))}
                <th className="px-3 py-3 text-center font-bold bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border-l border-emerald-500/30 sticky right-0 z-40 min-w-[76px] shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.2)]">PM Total</th>
              </tr>
            </thead>

            <tbody>
              {resources.map((res, idx) => {
                const totalPM = (res.effort as (number | null)[]).reduce((s: number, v) => s + (v ?? 0), 0);
                const hiddenMonthsPM = (res.effort as (number | null)[]).slice(numMonths).reduce((s: number, v) => s + (v ?? 0), 0);
                return (
                  <tr key={res.id ?? idx} className="border-b border-border hover:bg-muted/50 group transition-colors">
                    <td className="px-2 py-2 text-center text-muted-foreground/80 sticky left-0 z-20 bg-card group-hover:bg-muted border-r border-border w-10 min-w-[40px] max-w-[40px]">
                      <button
                        type="button"
                        aria-label={`Delete resource ${res.name || idx + 1}`}
                        onClick={() => deleteResource(idx)}
                        className="text-muted-foreground hover:text-red-500 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </td>
                    <td className="px-3 py-2 sticky left-[40px] z-20 bg-card group-hover:bg-muted border-r border-border w-[180px] min-w-[180px] max-w-[180px]">
                      <input
                        id={`res-name-${idx}`}
                        name={`res-name-${idx}`}
                        title={res.name || undefined}
                        aria-label={`Resource ${idx + 1} name`}
                        className="bg-transparent outline-none text-foreground w-full placeholder:text-muted-foreground/60 focus:text-foreground"
                        placeholder="Resource name…"
                        value={res.name}
                        onChange={e => updateResource(idx, { name: e.target.value })}
                      />
                    </td>
                    <td className="px-3 py-2 sticky left-[220px] z-20 bg-card group-hover:bg-muted border-r border-border w-[170px] min-w-[170px] max-w-[170px] shadow-[2px_0_6px_-2px_rgba(0,0,0,0.2)]">
                      <select
                        id={`res-code-${idx}`}
                        name={`res-code-${idx}`}
                        title={res.code ? `${res.code} — ${rateCard.find(rc => rc.code === res.code)?.title ?? 'Deleted role'}` : undefined}
                        aria-label={`Resource ${idx + 1} job code`}
                        className="bg-transparent outline-none text-brand-400 font-mono w-full cursor-pointer"
                        value={res.code}
                        onChange={e => updateResource(idx, { code: e.target.value })}
                      >
                        <option value="">— select —</option>
                        {res.code && !validCodes.has(res.code) && (
                          <option value={res.code}>{res.code} — (Deleted role)</option>
                        )}
                        {rateCard.map(rc => (
                          <option key={rc.code} value={rc.code}>{rc.code} — {rc.title}</option>
                        ))}
                      </select>
                    </td>
                    {(['per_diem', 'travel', 'stay', 'cola'] as const).map(field => (
                      <td key={field} className="px-1.5 py-2 border-r border-border bg-card group-hover:bg-muted min-w-[84px]">
                        <input
                          id={`res-${idx}-${field}`}
                          name={`res-${idx}-${field}`}
                          aria-label={`Resource ${idx + 1} ${field}`}
                          type="number"
                          step="100"
                          min="0"
                          className="w-full bg-transparent text-center outline-none text-muted-foreground focus:text-foreground tabular-nums"
                          value={res[field] ?? ''}
                          placeholder="0"
                          onChange={e => updateResource(idx, { [field]: Math.max(0, parseFloat(e.target.value) || 0) })}
                        />
                      </td>
                    ))}
                    {Array.from({ length: numMonths }, (_, i) => {
                      const val = res.effort[i];
                      const isOver = (val ?? 0) > 1;
                      return (
                        <td key={i} className="px-1 py-2 border-r border-border">
                          <input
                            id={`res-${idx}-m${i}`}
                            name={`res-${idx}-m${i}`}
                            aria-label={`Resource ${idx + 1} month ${i + 1}`}
                            type="number"
                            step="0.1"
                            min="0"
                            className={`w-full bg-transparent text-center outline-none tabular-nums transition-colors
                              ${isOver ? 'text-red-600 dark:text-red-400 font-bold' : 'text-foreground/80'}
                              focus:bg-brand-500/10 rounded`}
                            value={val == null ? '' : val}
                            onChange={e => updateEffort(idx, i, e.target.value)}
                          />
                        </td>
                      );
                    })}
                    <td className="px-3 py-2 text-center font-bold text-emerald-700 dark:text-emerald-300 tabular-nums sticky right-0 z-20 bg-emerald-50 dark:bg-emerald-950 group-hover:bg-emerald-100 dark:group-hover:bg-emerald-900 border-l border-emerald-500/30 shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.2)]">
                      {formatPM(totalPM as number)}
                      {hiddenMonthsPM > 0 && (
                        <span className="block text-[9px] font-semibold text-amber-600 dark:text-amber-400" title={`${hiddenMonthsPM.toFixed(2)} PM allocated beyond the ${numMonths}M display window`}>
                          +{hiddenMonthsPM.toFixed(1)} hidden
                        </span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>

            {/* Footer totals */}
            <tfoot className="sticky bottom-0 z-30">
              <tr className="bg-secondary border-t border-input text-foreground/80 font-bold">
                <td colSpan={3} className="px-4 py-2.5 text-right text-[10px] uppercase tracking-widest text-muted-foreground/80 sticky left-0 z-30 bg-secondary border-r border-border shadow-[2px_0_6px_-2px_rgba(0,0,0,0.2)]">Month Totals</td>
                <td colSpan={4} className="bg-secondary border-r border-border" />
                {monthTotals.map((total, i) => (
                  <td key={i} className="px-2 py-2.5 text-center tabular-nums border-r border-border text-brand-600 dark:text-brand-300">
                    {total > 0 ? total.toFixed(1) : <span className="text-muted-foreground/50">—</span>}
                  </td>
                ))}
                <td className="px-3 py-2.5 text-center tabular-nums text-emerald-700 dark:text-emerald-300 sticky right-0 z-30 bg-emerald-100 dark:bg-emerald-950 border-l border-emerald-500/30 shadow-[-2px_0_6px_-2px_rgba(0,0,0,0.2)]">
                  {grandTotal.toFixed(1)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
