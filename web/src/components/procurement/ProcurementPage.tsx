import { useMemo, useRef } from 'react';
import {
  Plus, Trash2, Upload, Download, FileText, Info, FileSpreadsheet,
  DollarSign, TrendingUp, CalendarDays, Layers,
} from 'lucide-react';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import type { ExpenseItem, ProjectAttachment } from '../../lib/calculations';
import {
  calcYearlyProcurementSummary,
  formatCurrency,
  formatPercent,
  getExpenseYearlyCosts,
} from '../../lib/calculations';
import { parseBoQSpreadsheet } from '../../lib/documentTextExtractor';
import {
  dataUrlToBlob,
  deleteFileBlob,
  getFileBlob,
  MAX_ATTACHMENT_BYTES,
  saveFileBlob,
  triggerBlobDownload,
} from '../../lib/fileBlobStore';

const EXPENSE_CATEGORIES: ExpenseItem['category'][] = ['Software', 'Cloud', '3rd Party', 'Other'];

export function ProcurementPage() {
  const { activeProject } = useUIStore();
  const { success, error: toastError } = useToast();
  const { getExpenses, setExpenses, getAttachments, setAttachments, getConfig } = useEngagementStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const boqRef = useRef<HTMLInputElement>(null);

  const pid = activeProject?.id ?? '';
  const expenses = getExpenses(pid);
  const attachments = getAttachments(pid);
  const config = getConfig(pid);

  const durationMonths = Math.max(1, Math.min(60, Math.round(config.duration_months ?? 12)));
  const numYears = Math.max(1, Math.min(5, Math.ceil(durationMonths / 12)));
  const startDate = config.start_date || activeProject?.start_date || '';
  const startYear = useMemo(() => {
    if (!startDate) return null;
    const d = new Date(startDate);
    return isNaN(d.getTime()) ? null : d.getFullYear();
  }, [startDate]);

  const yearLabels = useMemo(
    () => Array.from({ length: numYears }, (_, i) => (startYear ? `Y${i + 1} (${startYear + i})` : `Year ${i + 1}`)),
    [numYears, startYear]
  );

  const yearlySummary = useMemo(
    () => calcYearlyProcurementSummary(expenses, numYears, startDate),
    [expenses, numYears, startDate]
  );

  const handleBoqImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !pid) return;
    try {
      const parsed = await parseBoQSpreadsheet(file);
      if (parsed.length === 0) {
        toastError('No BoQ items found', 'Include Description, Category, Cost, and Sell columns.');
        return;
      }
      const next: ExpenseItem[] = parsed.map(item => {
        const yearly = Array.isArray(item.yearly_costs) && item.yearly_costs.length > 0
          ? Array.from({ length: Math.max(numYears, item.yearly_costs.length) }, (_, i) => Math.max(0, Math.round(item.yearly_costs![i] ?? 0)))
          : (() => {
              const arr = Array<number>(numYears).fill(0);
              arr[0] = Math.round(item.cost);
              return arr;
            })();
        const marginPct = typeof item.margin_pct === 'number'
          ? item.margin_pct
          : (item.sell > 0 ? Number((((item.sell - item.cost) / item.sell) * 100).toFixed(1)) : 20);
        return {
          ...item,
          id: crypto.randomUUID(),
          project_id: pid,
          yearly_costs: yearly,
          margin_pct: marginPct,
        };
      });
      setExpenses(pid, [...expenses, ...next]);
      success(`Imported ${next.length} BoQ items`, `Loaded from ${file.name}.`);
    } catch (err) {
      toastError('BoQ import failed', err instanceof Error ? err.message : 'Invalid spreadsheet');
    } finally {
      if (boqRef.current) boqRef.current.value = '';
    }
  };

  const addExpense = () => {
    setExpenses(pid, [...expenses, {
      id: crypto.randomUUID(),
      project_id: pid,
      description: 'New Item',
      category: 'Software',
      cost: 0,
      sell: 0,
      yearly_costs: Array<number>(numYears).fill(0),
      margin_pct: 20,
      date: startDate || new Date().toISOString().split('T')[0],
    }]);
  };

  const updateExpense = (id: string, updates: Partial<ExpenseItem>) => {
    setExpenses(pid, expenses.map(e => (e.id === id ? { ...e, ...updates } : e)));
  };

  const updateYearlyCost = (exp: ExpenseItem, yearIdx: number, rawVal: number) => {
    const safeVal = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;
    const baseLen = Math.max(numYears, exp.yearly_costs?.length ?? 0);
    const nextYears = Array.isArray(exp.yearly_costs) && exp.yearly_costs.length > 0
      ? Array.from({ length: baseLen }, (_, i) => (Number.isFinite(exp.yearly_costs![i]) ? Math.max(0, exp.yearly_costs![i]) : 0))
      : getExpenseYearlyCosts(exp, baseLen, startDate);
    nextYears[yearIdx] = safeVal;
    const nextCost = nextYears.reduce((s, v) => s + v, 0);
    const currentMarginRatio =
      exp.sell > 0
        ? Math.min(0.95, Math.max(-2, (exp.sell - exp.cost) / exp.sell))
        : ((exp.margin_pct ?? 20) / 100);
    const nextSell = currentMarginRatio < 0.99 && nextCost > 0
      ? Math.round(nextCost / (1 - currentMarginRatio))
      : (nextCost === 0 ? 0 : exp.sell);
    updateExpense(exp.id!, { yearly_costs: nextYears, cost: nextCost, sell: nextSell });
  };

  const updateMarginPct = (exp: ExpenseItem, rawPct: number) => {
    const clamped = Number.isFinite(rawPct) ? Math.min(95, Math.max(-200, rawPct)) : 0;
    const nextSell = exp.cost > 0 ? Math.round(exp.cost / (1 - clamped / 100)) : 0;
    updateExpense(exp.id!, { margin_pct: clamped, sell: nextSell });
  };

  const updateSellPrice = (exp: ExpenseItem, rawSell: number) => {
    const nextSell = Number.isFinite(rawSell) ? Math.max(0, rawSell) : 0;
    const nextMarginPct = nextSell > 0 ? Number((((nextSell - exp.cost) / nextSell) * 100).toFixed(1)) : 0;
    updateExpense(exp.id!, { sell: nextSell, margin_pct: nextMarginPct });
  };

  const removeExpense = (id: string) => {
    setExpenses(pid, expenses.filter(e => e.id !== id));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (fileRef.current) fileRef.current.value = '';
    if (!file || !pid) return;
    if (file.size === 0) {
      toastError('Empty file rejected', `${file.name} is 0 bytes.`);
      return;
    }
    if (file.size > MAX_ATTACHMENT_BYTES) {
      toastError('File too large', 'Maximum 25 MB per attachment.');
      return;
    }
    const id = `${Date.now()}-${crypto.randomUUID().slice(0, 6)}`;
    const blobId = `att-${id}`;
    const saved = await saveFileBlob({
      id: blobId,
      projectId: pid,
      name: file.name,
      mimeType: file.type || 'application/octet-stream',
      size: file.size,
      blob: file,
    });
    if (!saved) {
      toastError('Storage unavailable', 'Could not store attachment in browser IndexedDB.');
      return;
    }
    setAttachments(pid, [...attachments, {
      id,
      blob_id: blobId,
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      uploaded_at: new Date().toISOString(),
    }]);
    success('Attachment saved', `${file.name} (${(file.size / 1024).toFixed(1)} KB) stored in IndexedDB.`);
  };

  const handleDownloadAttachment = async (att: ProjectAttachment) => {
    const key = att.blob_id ?? att.id;
    if (key) {
      const rec = await getFileBlob(key, pid);
      if (rec?.blob) {
        triggerBlobDownload(rec.blob, att.name);
        return;
      }
    }
    if (att.data) {
      const blob = dataUrlToBlob(att.data);
      if (blob) {
        triggerBlobDownload(blob, att.name);
        return;
      }
    }
    toastError('File unavailable', `Could not locate stored binary for ${att.name}.`);
  };

  const deleteAttachment = (id: string) => {
    const target = attachments.find(a => a.id === id);
    if (target?.blob_id || id) {
      void deleteFileBlob(target?.blob_id ?? `att-${id}`, pid);
    }
    setAttachments(pid, attachments.filter(a => a.id !== id));
  };

  const totalCost = expenses.reduce((s, e) => s + e.cost, 0);
  const totalSell = expenses.reduce((s, e) => s + e.sell, 0);
  const totalMargin = totalSell - totalCost;
  const totalMarginPct = totalSell > 0 ? totalMargin / totalSell : 0;

  if (!activeProject) {
    return (
      <div className="space-y-6 animate-fade-in">
        <h1 className="text-2xl font-bold text-foreground">Procurement</h1>
        <div className="card p-16 flex items-center justify-center">
          <p className="text-muted-foreground text-sm">Select a project first.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Procurement, Expenses &amp; Audit Trail</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {activeProject.name} · Yearly expense schedule, cost, margin &amp; sell price ({numYears} {numYears === 1 ? 'Year' : 'Years'})
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={boqRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            className="hidden"
            aria-label="Import BoQ spreadsheet"
            onChange={e => void handleBoqImport(e)}
          />
          <button type="button" onClick={() => boqRef.current?.click()} className="btn-secondary btn-sm">
            <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
            Import BoQ
          </button>
          <button type="button" onClick={addExpense} className="btn-primary btn-sm">
            <Plus className="w-3.5 h-3.5" />
            Add Item
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <p className="text-[10px] font-bold uppercase tracking-widest">Total Cost (MYR)</p>
            <Layers className="w-3.5 h-3.5 text-amber-400" />
          </div>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">
            {totalCost === 0 ? 'RM 0' : `RM ${formatCurrency(totalCost)}`}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Avg {totalCost === 0 ? 'RM 0' : `RM ${formatCurrency(numYears > 0 ? totalCost / numYears : 0)}`} / yr
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <p className="text-[10px] font-bold uppercase tracking-widest">Total Sell Price (MYR)</p>
            <DollarSign className="w-3.5 h-3.5 text-brand-400" />
          </div>
          <p className="text-2xl font-black text-brand-600 dark:text-brand-300 mt-1 tabular-nums">
            {totalSell === 0 ? 'RM 0' : `RM ${formatCurrency(totalSell)}`}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Avg {totalSell === 0 ? 'RM 0' : `RM ${formatCurrency(numYears > 0 ? totalSell / numYears : 0)}`} / yr
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <p className="text-[10px] font-bold uppercase tracking-widest">Total Margin (MYR)</p>
            <TrendingUp className={`w-3.5 h-3.5 ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`} />
          </div>
          <p className={`text-2xl font-black mt-1 tabular-nums ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
            {totalMargin === 0 ? 'RM 0' : `RM ${formatCurrency(totalMargin)}`}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5 tabular-nums">
            Blended Margin: <span className="font-semibold text-foreground">{formatPercent(totalMarginPct)}</span>
          </p>
        </div>
        <div className="card p-4">
          <div className="flex items-center justify-between text-muted-foreground">
            <p className="text-[10px] font-bold uppercase tracking-widest">Schedule Horizon</p>
            <CalendarDays className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="text-2xl font-black text-foreground mt-1 tabular-nums">
            {numYears} {numYears === 1 ? 'Year' : 'Years'}
          </p>
          <p className="text-[11px] text-muted-foreground mt-0.5">
            {expenses.length} item{expenses.length === 1 ? '' : 's'} · {attachments.length} attachment{attachments.length === 1 ? '' : 's'}
          </p>
        </div>
      </div>

      {/* Full-width Yearly Expenses Table */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-foreground/80 flex items-center gap-2">
            <Layers className="w-4 h-4 text-brand-400" /> Non-Resource Expenses — Yearly Breakdown
          </h3>
          <span className="text-[11px] text-muted-foreground">
            Edit Y1–Y{numYears} costs, Margin %, or Sell Price — totals recalculate live
          </span>
        </div>

        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="table w-full [&_th]:px-3 [&_th]:py-2.5 [&_td]:px-3 [&_td]:py-2">
              <thead>
                <tr>
                  <th className="min-w-[210px]">Description</th>
                  <th className="w-28">Category</th>
                  {yearLabels.map(lbl => (
                    <th key={lbl} className="text-right whitespace-nowrap text-cyan-700 dark:text-cyan-400/90">{lbl}</th>
                  ))}
                  <th className="text-right whitespace-nowrap">Total Cost</th>
                  <th className="text-right whitespace-nowrap">Margin %</th>
                  <th className="text-right whitespace-nowrap text-emerald-700 dark:text-emerald-400">Margin (MYR)</th>
                  <th className="text-right whitespace-nowrap text-brand-700 dark:text-brand-300">Sell Price</th>
                  <th className="w-9"></th>
                </tr>
              </thead>
              <tbody>
                {expenses.map(exp => {
                  const yCosts = getExpenseYearlyCosts(exp, numYears, startDate);
                  const displayYearCosts = Array.from({ length: numYears }, (_, i) =>
                    Array.isArray(exp.yearly_costs) && exp.yearly_costs.length > 0
                      ? (Number.isFinite(exp.yearly_costs[i]) ? Math.max(0, exp.yearly_costs[i]) : 0)
                      : yCosts[i]
                  );
                  const hiddenFutureCost = Array.isArray(exp.yearly_costs) && exp.yearly_costs.length > numYears
                    ? exp.yearly_costs.slice(numYears).reduce((s, v) => s + (Number.isFinite(v) ? Math.max(0, v) : 0), 0)
                    : 0;
                  const rowMargin = exp.sell - exp.cost;
                  const rowMarginPct = exp.sell > 0 ? (rowMargin / exp.sell) * 100 : (exp.margin_pct ?? 0);
                  const marginColor = rowMarginPct >= 20 ? 'text-emerald-600 dark:text-emerald-400' : rowMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';

                  return (
                    <tr key={exp.id}>
                      <td className="min-w-[210px]">
                        <input
                          aria-label="Expense description"
                          className="bg-transparent outline-none text-foreground w-full placeholder-gray-600 text-xs sm:text-sm"
                          value={exp.description}
                          onChange={e => updateExpense(exp.id!, { description: e.target.value })}
                        />
                      </td>
                      <td>
                        <select
                          aria-label={`Category for ${exp.description}`}
                          className="bg-secondary border border-input rounded px-2 py-1 text-xs text-foreground/80 outline-none"
                          value={exp.category}
                          onChange={e => updateExpense(exp.id!, { category: e.target.value as ExpenseItem['category'] })}
                        >
                          {EXPENSE_CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </td>
                      {displayYearCosts.map((yc, yIdx) => (
                        <td key={yIdx} className="text-right">
                          <input
                            type="number"
                            aria-label={`${exp.description} ${yearLabels[yIdx]} cost`}
                            className="bg-secondary/40 border border-transparent hover:border-input focus:border-cyan-500 rounded px-1.5 py-1 text-right outline-none text-foreground/90 tabular-nums w-24 text-xs"
                            value={yc}
                            onChange={e => updateYearlyCost(exp, yIdx, parseFloat(e.target.value) || 0)}
                          />
                        </td>
                      ))}
                      <td className="text-right font-semibold tabular-nums text-foreground whitespace-nowrap text-xs sm:text-sm">
                        {formatCurrency(exp.cost)}
                        {hiddenFutureCost > 0 && (
                          <span className="block text-[9px] font-normal text-amber-500">
                            +{formatCurrency(hiddenFutureCost)} in Y{numYears + 1}+
                          </span>
                        )}
                      </td>
                      <td className="text-right">
                        <div className="inline-flex items-center justify-end gap-0.5">
                          <input
                            type="number"
                            step="0.5"
                            aria-label={`Margin percent for ${exp.description}`}
                            className={`bg-secondary/40 border border-transparent hover:border-input focus:border-emerald-500 rounded px-1.5 py-1 text-right outline-none tabular-nums w-16 text-xs font-semibold ${marginColor}`}
                            value={Number(rowMarginPct.toFixed(1))}
                            onChange={e => updateMarginPct(exp, parseFloat(e.target.value) || 0)}
                          />
                          <span className="text-[11px] text-muted-foreground">%</span>
                        </div>
                      </td>
                      <td className={`text-right tabular-nums font-semibold whitespace-nowrap text-xs sm:text-sm ${marginColor}`}>
                        {formatCurrency(rowMargin)}
                      </td>
                      <td className="text-right">
                        <input
                          type="number"
                          aria-label={`Sell price for ${exp.description}`}
                          className="bg-secondary/40 border border-transparent hover:border-input focus:border-brand-500 rounded px-1.5 py-1 text-right outline-none text-brand-600 dark:text-brand-300 font-bold tabular-nums w-24 text-xs sm:text-sm"
                          value={exp.sell}
                          onChange={e => updateSellPrice(exp, parseFloat(e.target.value) || 0)}
                        />
                      </td>
                      <td className="text-center w-9">
                        <button
                          type="button"
                          onClick={() => removeExpense(exp.id!)}
                          className="text-muted-foreground hover:text-red-500 dark:hover:text-red-400 transition-colors"
                          title="Delete item"
                          aria-label={`Delete expense ${exp.description}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {expenses.length === 0 && (
                  <tr>
                    <td colSpan={numYears + 7} className="py-10 text-center text-gray-600 italic text-sm">
                      No expense items added yet. Click &ldquo;Add Item&rdquo; or &ldquo;Import BoQ&rdquo; to start.
                    </td>
                  </tr>
                )}
              </tbody>
              {expenses.length > 0 && (
                <tfoot>
                  <tr className="bg-secondary font-bold border-t border-input">
                    <td colSpan={2} className="text-xs text-muted-foreground uppercase tracking-widest">Totals (MYR)</td>
                    {yearlySummary.map(ys => (
                      <td key={ys.yearIndex} className="text-right tabular-nums text-cyan-700 dark:text-cyan-300 whitespace-nowrap text-xs">
                        {formatCurrency(ys.cost)}
                      </td>
                    ))}
                    <td className="text-right tabular-nums text-foreground whitespace-nowrap text-xs sm:text-sm">
                      {formatCurrency(totalCost)}
                    </td>
                    <td className={`text-right tabular-nums whitespace-nowrap text-xs ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatPercent(totalMarginPct)}
                    </td>
                    <td className={`text-right tabular-nums whitespace-nowrap text-xs sm:text-sm ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(totalMargin)}
                    </td>
                    <td className="text-right tabular-nums text-brand-700 dark:text-brand-300 font-black whitespace-nowrap text-xs sm:text-sm">
                      {formatCurrency(totalSell)}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      </div>

      {/* Lower Grid: Yearly Roll-Up + Audit Trail */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Yearly Expense Roll-Up */}
        <div className="xl:col-span-7 space-y-2.5 min-w-0">
          <h3 className="text-sm font-bold text-foreground/80 flex items-center gap-2">
            <CalendarDays className="w-4 h-4 text-cyan-400" /> Yearly Expense Roll-Up (Cost · Margin · Sell Price)
          </h3>
          <div className="card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="table w-full [&_th]:px-2 [&_th]:py-2.5 [&_td]:px-2 [&_td]:py-2.5">
                <thead>
                  <tr>
                    <th>Year</th>
                    <th className="text-right">Cost (MYR)</th>
                    <th className="text-right text-emerald-700 dark:text-emerald-400">Margin (MYR)</th>
                    <th className="text-right">Margin %</th>
                    <th className="text-right text-brand-700 dark:text-brand-300">Sell Price (MYR)</th>
                    <th className="min-w-[84px]">Share</th>
                  </tr>
                </thead>
                <tbody>
                  {yearlySummary.map(ys => {
                    const share = totalCost > 0 ? Math.min(100, Math.round((ys.cost / totalCost) * 100)) : 0;
                    const mc = ys.marginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : ys.marginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400';
                    return (
                      <tr key={ys.yearIndex}>
                        <td className="font-semibold text-foreground whitespace-nowrap">{ys.label}</td>
                        <td className="text-right tabular-nums text-foreground/90 whitespace-nowrap">{formatCurrency(ys.cost)}</td>
                        <td className={`text-right tabular-nums font-semibold whitespace-nowrap ${mc}`}>{formatCurrency(ys.margin)}</td>
                        <td className={`text-right tabular-nums font-semibold whitespace-nowrap ${mc}`}>{formatPercent(ys.marginPct)}</td>
                        <td className="text-right tabular-nums text-brand-600 dark:text-brand-300 font-bold whitespace-nowrap">{formatCurrency(ys.sell)}</td>
                        <td className="min-w-[84px]">
                          <div className="flex items-center gap-1.5">
                            <div className="flex-1 min-w-[44px] h-1.5 rounded-full bg-secondary overflow-hidden">
                              <div className="h-full bg-cyan-500 rounded-full" style={{ width: `${share}%` }} />
                            </div>
                            <span className="text-[10px] text-muted-foreground tabular-nums w-7 text-right shrink-0">{share}%</span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-secondary font-bold border-t border-input">
                    <td className="text-xs text-muted-foreground uppercase tracking-widest">Total</td>
                    <td className="text-right tabular-nums text-foreground whitespace-nowrap">{formatCurrency(totalCost)}</td>
                    <td className={`text-right tabular-nums whitespace-nowrap ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatCurrency(totalMargin)}
                    </td>
                    <td className={`text-right tabular-nums whitespace-nowrap ${totalMarginPct >= 0.2 ? 'text-emerald-600 dark:text-emerald-400' : totalMarginPct >= 0 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                      {formatPercent(totalMarginPct)}
                    </td>
                    <td className="text-right tabular-nums text-brand-700 dark:text-brand-300 font-black whitespace-nowrap">{formatCurrency(totalSell)}</td>
                    <td className="text-right text-[10px] text-muted-foreground tabular-nums">{totalCost > 0 ? '100%' : '0%'}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>

        {/* Attachments / Audit Trail */}
        <div className="xl:col-span-5 space-y-2.5 min-w-0">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground/80 flex items-center gap-2">
              <Info className="w-4 h-4 text-cyan-400" /> Audit Trail &amp; Estimations
            </h3>
            <label className="btn-primary btn-sm cursor-pointer">
              <Upload className="w-3.5 h-3.5" /> Upload Doc
              <input ref={fileRef} type="file" className="hidden" onChange={handleFileUpload} />
            </label>
          </div>

          <div className="card p-4 space-y-3 min-h-[200px]">
            {attachments.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-10 gap-3 border-2 border-dashed border-border rounded-xl">
                <FileText className="w-8 h-8 text-gray-600" />
                <p className="text-sm text-muted-foreground/80 text-center">No documents attached.<br/>Upload cloud estimates or quotations.</p>
              </div>
            ) : (
              attachments.map(att => (
                <div key={att.id} className="flex items-center justify-between gap-2 bg-secondary hover:bg-surface-650 rounded-xl p-3 border border-border transition-all group">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="bg-brand-500/20 p-2 rounded-lg text-brand-400 shrink-0">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-foreground truncate" title={att.name}>{att.name}</p>
                      <p className="text-[10px] text-muted-foreground/80">
                        {(att.size / 1024).toFixed(1)} KB · {new Date(att.uploaded_at).toLocaleDateString()}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handleDownloadAttachment(att)}
                      aria-label={`Download ${att.name}`}
                      className="p-1.5 text-muted-foreground hover:text-foreground transition-colors rounded"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${att.name}`}
                      onClick={() => deleteAttachment(att.id!)}
                      className="p-1.5 text-muted-foreground hover:text-red-500 dark:hover:text-red-400 transition-colors rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
