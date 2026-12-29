import { useState, useMemo } from 'react';
import { RotateCcw, Check, Sparkles, ShieldAlert } from 'lucide-react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
} from 'recharts';
import { useUIStore, useToast } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import {
  calcResource,
  calcSimulatedResource,
  calcTotals,
  formatCurrency,
  formatPercent,
} from '../../lib/calculations';
import type { ProjectEngagementConfig } from '../../lib/calculations';

type ContractMode = 'fixed_price' | 'tm';

interface ScenarioPreset {
  id: string;
  label: string;
  subtitle: string;
  discount: number | null; // null = use project's actual
  allowance: number | null;
  riskReserve: number | null;
  effortOverrunPct: number; // e.g. 20 => +20%
  costShiftPct: number;     // e.g. -10 => -10%
  contractMode?: ContractMode;
}

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'baseline',
    label: 'Baseline Plan',
    subtitle: 'Actual project terms',
    discount: null,
    allowance: null,
    riskReserve: null,
    effortOverrunPct: 0,
    costShiftPct: 0,
  },
  {
    id: 'competitive',
    label: 'Competitive Bid',
    subtitle: '15% disc · -10% cost',
    discount: 0.15,
    allowance: 0.05,
    riskReserve: 0.05,
    effortOverrunPct: 0,
    costShiftPct: -10,
  },
  {
    id: 'risk_shield',
    label: 'Fixed-Price Risk Shield',
    subtitle: '12% allow · 15% risk',
    discount: 0,
    allowance: 0.12,
    riskReserve: 0.15,
    effortOverrunPct: 0,
    costShiftPct: 0,
    contractMode: 'fixed_price',
  },
  {
    id: 'scope_creep',
    label: 'Scope Creep (+20% Overrun)',
    subtitle: 'Fixed price stress test',
    discount: null,
    allowance: null,
    riskReserve: null,
    effortOverrunPct: 20,
    costShiftPct: 0,
    contractMode: 'fixed_price',
  },
  {
    id: 'offshore',
    label: 'Offshore Blended Factory',
    subtitle: '10% disc · -20% cost',
    discount: 0.10,
    allowance: 0.08,
    riskReserve: 0.08,
    effortOverrunPct: 0,
    costShiftPct: -20,
  },
];

function Slider({ label, valueLabel, value, min, max, step, color, onChange }: {
  label: string; valueLabel: string; value: number; min: number; max: number; step: number; color: string;
  onChange: (v: number) => void;
}) {
  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs font-bold text-muted-foreground">
        <span className="uppercase tracking-widest">{label}</span>
        <span className="text-foreground tabular-nums">{valueLabel}</span>
      </div>
      <input
        type="range" min={min} max={max} step={step} value={value}
        aria-label={label}
        onChange={e => onChange(parseFloat(e.target.value))}
        className="w-full h-2 rounded-lg appearance-none cursor-pointer bg-slate-200 dark:bg-slate-700"
        style={{ accentColor: color }}
      />
    </div>
  );
}

function defaultContractMode(contractType?: string): ContractMode {
  return (contractType ?? '').toLowerCase().includes('t&m') ? 'tm' : 'fixed_price';
}

interface SimState {
  key: string;
  simConfig: ProjectEngagementConfig;
  effortOverrunPct: number;
  costShiftPct: number;
  contractMode: ContractMode;
  activePresetId: string;
}

export function SimulatorPage() {
  const { activeProject } = useUIStore();
  const { getResources, getRateCard, getConfig, getExpenses, updateConfig } = useEngagementStore();
  const { success } = useToast();

  const pid = activeProject?.id ?? '';
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const config = getConfig(pid);
  const expenses = getExpenses(pid);

  const configKey = `${pid}|${config.global_discount ?? 0}|${config.global_allowance ?? 0}|${config.risk_reserve ?? 0}|${config.contract_type ?? ''}`;

  const makeBaselineState = (): SimState => ({
    key: configKey,
    simConfig: { ...config },
    effortOverrunPct: 0,
    costShiftPct: 0,
    contractMode: defaultContractMode(config.contract_type),
    activePresetId: 'baseline',
  });

  const [simState, setSimState] = useState<SimState>(makeBaselineState);

  const current: SimState = simState.key === configKey ? simState : makeBaselineState();

  const { simConfig, effortOverrunPct, costShiftPct, contractMode, activePresetId } = current;

  const updateSim = (patch: Partial<Omit<SimState, 'key'>>) => {
    setSimState(prev => {
      const base = prev.key === configKey ? prev : makeBaselineState();
      return { ...base, ...patch, key: configKey };
    });
  };

  const setSimConfig = (updater: (s: ProjectEngagementConfig) => ProjectEngagementConfig) => {
    setSimState(prev => {
      const base = prev.key === configKey ? prev : makeBaselineState();
      return {
        ...base,
        key: configKey,
        simConfig: updater(base.simConfig),
        activePresetId: 'custom',
      };
    });
  };

  const setEffortOverrunPct = (v: number) => updateSim({ effortOverrunPct: v, activePresetId: 'custom' });
  const setCostShiftPct = (v: number) => updateSim({ costShiftPct: v, activePresetId: 'custom' });
  const setContractMode = (m: ContractMode) => updateSim({ contractMode: m, activePresetId: 'custom' });

  const applyPreset = (preset: ScenarioPreset) => {
    setSimState({
      key: configKey,
      simConfig: {
        ...config,
        global_discount: preset.discount ?? config.global_discount ?? 0,
        global_allowance: preset.allowance ?? config.global_allowance ?? 0,
        risk_reserve: preset.riskReserve ?? config.risk_reserve ?? 0,
      },
      effortOverrunPct: preset.effortOverrunPct,
      costShiftPct: preset.costShiftPct,
      contractMode: preset.contractMode ?? defaultContractMode(config.contract_type),
      activePresetId: preset.id,
    });
  };

  const resetToBaseline = () => applyPreset(SCENARIO_PRESETS[0]);

  const applyTermsToProject = () => {
    if (!pid) return;
    const nextDisc = simConfig.global_discount ?? 0;
    const nextAllow = simConfig.global_allowance ?? 0;
    const nextRisk = simConfig.risk_reserve ?? 0;
    const nextKey = `${pid}|${nextDisc}|${nextAllow}|${nextRisk}|${config.contract_type ?? ''}`;
    updateConfig(pid, {
      global_discount: nextDisc,
      global_allowance: nextAllow,
      risk_reserve: nextRisk,
    });
    // Preserve simulation-only stress-test variables (overrun, cost shift, T&M) across the configKey update
    setSimState(prev => ({ ...prev, key: nextKey }));
    success(
      'Commercial terms applied',
      `Saved Discount (${(nextDisc * 100).toFixed(1)}%), Allowance (${(nextAllow * 100).toFixed(1)}%) & Risk Reserve (${(nextRisk * 100).toFixed(1)}%). Overrun/Cost Shift/mode stay simulation-only.`
    );
  };

  const calcBase = useMemo(() =>
    resources.filter(r => r.code).map(r => calcResource(r, config, rateCard)),
    [resources, config, rateCard]
  );
  const baseTotals = useMemo(
    () => calcTotals(calcBase, expenses, config.risk_reserve ?? 0),
    [calcBase, expenses, config.risk_reserve]
  );

  const calcSim = useMemo(() =>
    resources.filter(r => r.code).map(r => calcSimulatedResource(r, simConfig, rateCard, {
      effortMultiplier: 1 + effortOverrunPct / 100,
      costMultiplier: 1 + costShiftPct / 100,
      contractMode,
    })),
    [resources, simConfig, rateCard, effortOverrunPct, costShiftPct, contractMode]
  );
  const simTotals = useMemo(
    () => calcTotals(calcSim, expenses, simConfig.risk_reserve ?? 0),
    [calcSim, expenses, simConfig.risk_reserve]
  );

  const comparisonData = useMemo(() => {
    return SCENARIO_PRESETS.map(preset => {
      const pConfig: ProjectEngagementConfig = {
        ...config,
        global_discount: preset.discount ?? config.global_discount ?? 0,
        global_allowance: preset.allowance ?? config.global_allowance ?? 0,
        risk_reserve: preset.riskReserve ?? config.risk_reserve ?? 0,
      };
      const mode = preset.contractMode ?? defaultContractMode(config.contract_type);
      const rows = resources.filter(r => r.code).map(r => calcSimulatedResource(r, pConfig, rateCard, {
        effortMultiplier: 1 + preset.effortOverrunPct / 100,
        costMultiplier: 1 + preset.costShiftPct / 100,
        contractMode: mode,
      }));
      const t = calcTotals(rows, expenses, pConfig.risk_reserve ?? 0);
      return {
        name: preset.label.replace(' (+20% Overrun)', '').replace('Fixed-Price ', '').replace(' Blended Factory', ''),
        Revenue: Math.round(t.revenue),
        Cost: Math.round(t.cost),
        Margin: Math.round(t.margin),
      };
    });
  }, [resources, config, rateCard, expenses]);

  const baseMarginPct = baseTotals.revenue > 0 ? baseTotals.margin / baseTotals.revenue : 0;
  const simMarginPct = simTotals.revenue > 0 ? simTotals.margin / simTotals.revenue : 0;
  const revDelta = simTotals.revenue - baseTotals.revenue;
  const margDelta = simMarginPct - baseMarginPct;
  const revDeltaPrefix = revDelta > 0 ? '+' : revDelta < 0 ? '-' : '';
  const baseManDays = baseTotals.hours / 8;
  const simManDays = simTotals.hours / 8;
  const mdDelta = simManDays - baseManDays;
  const blendedDayRate = simManDays > 0 ? (simTotals.revenue - simTotals.expenseRevenue) / simManDays : 0;

  const TOOLTIP_STYLE = {
    backgroundColor: '#1a1a24',
    border: '1px solid rgba(255,255,255,0.08)',
    borderRadius: '10px',
    color: '#e5e7eb',
    fontSize: '12px',
  };

  if (!activeProject) return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-foreground">Simulator</h1>
      <div className="card p-16 flex items-center justify-center">
        <p className="text-muted-foreground text-sm">Select a project to run the simulator.</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Engagement Simulator & Impact Analysis</h1>
          <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name} · Stress-test pricing, risk buffers, scope creep, and delivery mix</p>
        </div>
        <button type="button" onClick={applyTermsToProject} className="btn-primary">
          <Check className="w-4 h-4" /> Apply Commercial Terms to Project
        </button>
      </div>

      {/* Scenario Presets */}
      <div className="card p-4 space-y-3">
        <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
          <Sparkles className="w-3.5 h-3.5 text-brand-400" />
          One-Click Demo Simulation Presets
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2">
          {SCENARIO_PRESETS.map(preset => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyPreset(preset)}
              className={`text-left p-3 rounded-xl border transition-all ${
                activePresetId === preset.id
                  ? 'border-brand-500 bg-brand-500/15 text-foreground'
                  : 'border-border bg-secondary/40 hover:border-brand-500/40 text-muted-foreground hover:text-foreground'
              }`}
            >
              <p className="text-xs font-bold leading-tight">{preset.label}</p>
              <p className="text-[10px] text-muted-foreground mt-1">{preset.subtitle}</p>
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Controls */}
        <div className="space-y-4">
          <div className="card p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Adjust Variables</h3>
              <div className="inline-flex rounded-lg border border-border overflow-hidden text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setContractMode('fixed_price')}
                  className={`px-2 py-1 transition-colors ${contractMode === 'fixed_price' ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground'}`}
                >
                  Fixed Price
                </button>
                <button
                  type="button"
                  onClick={() => setContractMode('tm')}
                  className={`px-2 py-1 transition-colors ${contractMode === 'tm' ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground'}`}
                >
                  T&amp;M
                </button>
              </div>
            </div>

            <div className="space-y-5">
              <Slider
                label="Global Discount"
                valueLabel={`${((simConfig.global_discount ?? 0) * 100).toFixed(1)}%`}
                value={simConfig.global_discount ?? 0} min={0} max={0.5} step={0.005}
                color="#6366f1"
                onChange={v => setSimConfig(s => ({ ...s, global_discount: v }))}
              />
              <Slider
                label="Global Allowance"
                valueLabel={`${((simConfig.global_allowance ?? 0) * 100).toFixed(2)}%`}
                value={simConfig.global_allowance ?? 0} min={0} max={0.5} step={0.0001}
                color="#10b981"
                onChange={v => setSimConfig(s => ({ ...s, global_allowance: v }))}
              />
              <Slider
                label="Risk Reserve"
                valueLabel={`${((simConfig.risk_reserve ?? 0) * 100).toFixed(1)}%`}
                value={simConfig.risk_reserve ?? 0} min={0} max={0.3} step={0.005}
                color="#f59e0b"
                onChange={v => setSimConfig(s => ({ ...s, risk_reserve: v }))}
              />
              <div className="pt-3 border-t border-border space-y-5">
                <Slider
                  label="Scope / Effort Overrun"
                  valueLabel={`${effortOverrunPct > 0 ? '+' : ''}${effortOverrunPct}%`}
                  value={effortOverrunPct} min={-20} max={40} step={1}
                  color="#ef4444"
                  onChange={v => setEffortOverrunPct(v)}
                />
                <Slider
                  label="Cost Rate Shift"
                  valueLabel={`${costShiftPct > 0 ? '+' : ''}${costShiftPct}%`}
                  value={costShiftPct} min={-30} max={20} step={1}
                  color="#06b6d4"
                  onChange={v => setCostShiftPct(v)}
                />
              </div>
            </div>

            <button
              type="button"
              onClick={resetToBaseline}
              className="btn-ghost btn-sm w-full flex items-center justify-center gap-2 border border-border"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset to Baseline
            </button>
          </div>

          <div className="glass p-5 space-y-2">
            <p className="text-[10px] font-bold text-amber-600 dark:text-amber-400 uppercase tracking-widest flex items-center gap-1.5">
              <ShieldAlert className="w-3.5 h-3.5" /> Risk Reserve Buffer
            </p>
            <p className="text-lg font-black text-foreground tabular-nums">
              RM {formatCurrency(simTotals.riskBuffer)}
            </p>
            <p className="text-xs text-muted-foreground leading-relaxed">
              {contractMode === 'fixed_price'
                ? 'In Fixed Price mode, effort overruns erode margin directly while revenue stays capped.'
                : 'In T&M mode, effort changes scale both billed revenue and delivery cost proportionally.'}
            </p>
          </div>
        </div>

        {/* Results */}
        <div className="lg:col-span-2 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="card p-6 flex flex-col gap-3">
              <p className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">Simulated Revenue</p>
              <p className="text-4xl font-black text-brand-600 dark:text-brand-400 tracking-tighter tabular-nums">
                RM {formatCurrency(simTotals.revenue)}
              </p>
              <div className="flex items-center justify-between text-xs pt-2 border-t border-border">
                <span className="text-muted-foreground/80">Delta from baseline</span>
                <span className={`font-bold tabular-nums ${revDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {revDelta === 0 ? 'RM -' : `${revDeltaPrefix}RM ${formatCurrency(Math.abs(revDelta))}`}
                </span>
              </div>
            </div>

            <div className="card p-6 flex flex-col gap-3">
              <p className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">Simulated Margin (incl. Risk)</p>
              <p className={`text-4xl font-black tracking-tighter tabular-nums ${simMarginPct >= 0.3 ? 'text-emerald-600 dark:text-emerald-400' : simMarginPct >= 0.15 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                {formatPercent(simMarginPct)}
              </p>
              <div className="pt-2 border-t border-border">
                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${simMarginPct >= 0.3 ? 'bg-emerald-500' : simMarginPct >= 0.15 ? 'bg-amber-500' : 'bg-red-500'}`}
                    style={{ width: `${Math.max(0, Math.min(100, simMarginPct * 100))}%` }}
                  />
                </div>
                <p className={`text-xs mt-1.5 font-bold ${margDelta >= 0 ? 'text-emerald-600 dark:text-emerald-400' : 'text-red-600 dark:text-red-400'}`}>
                  {margDelta >= 0 ? '▲' : '▼'} {formatPercent(Math.abs(margDelta))} vs baseline · RM {formatCurrency(simTotals.margin)}
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="card p-4 space-y-1">
              <p className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">Total Man-Days</p>
              <p className="text-2xl font-black text-foreground tabular-nums">
                {Math.round(simManDays).toLocaleString()} <span className="text-xs font-semibold text-muted-foreground">MD</span>
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                {simTotals.pm.toFixed(1)} PM · {Math.round(simTotals.hours).toLocaleString()} hrs
                {Math.round(mdDelta) !== 0 && (
                  <span className={`ml-1.5 font-semibold ${mdDelta > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
                    ({mdDelta > 0 ? '+' : ''}{Math.round(mdDelta).toLocaleString()} MD)
                  </span>
                )}
              </p>
            </div>

            <div className="card p-4 space-y-1">
              <p className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">Blended Labor Day Rate</p>
              <p className="text-2xl font-black text-foreground tabular-nums">
                RM {formatCurrency(blendedDayRate)}
              </p>
              <p className="text-[11px] text-muted-foreground">Effective sell rate / MD (8 hrs)</p>
            </div>

            <div className="card p-4 space-y-1">
              <p className="text-[10px] font-bold text-muted-foreground/80 uppercase tracking-widest">Procurement / Non-Labor</p>
              <p className="text-2xl font-black text-foreground tabular-nums">
                RM {formatCurrency(simTotals.expenseRevenue)}
              </p>
              <p className="text-[11px] text-muted-foreground tabular-nums">
                Cost: RM {formatCurrency(simTotals.expenseCost)}
              </p>
            </div>
          </div>

          {/* Scenario Comparison Chart */}
          <div className="card p-5 space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Scenario Comparison (MYR)</h3>
            <div className="h-60 min-w-0">
              <ResponsiveContainer width="100%" height={240} initialDimension={{ width: 640, height: 240 }}>
                <BarChart data={comparisonData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                  <XAxis dataKey="name" fontSize={10} tick={{ fill: '#9ca3af' }} />
                  <YAxis fontSize={9} tick={{ fill: '#6b7280' }} tickFormatter={v => `${(v / 1000).toFixed(0)}k`} />
                  <Tooltip contentStyle={TOOLTIP_STYLE} formatter={(v: unknown) => `RM ${Number(v).toLocaleString()}`} />
                  <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
                  <Bar dataKey="Revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Cost" fill="#6b7280" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Margin" fill="#10b981" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="px-5 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Resource Impact (pre-reserve)</h3>
              <span className="text-[11px] text-muted-foreground">
                Base Cost: RM {formatCurrency(simTotals.baseCost)} + Reserve: RM {formatCurrency(simTotals.riskBuffer)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="table">
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th className="text-right">Man-Days</th>
                    <th className="text-right">Sim. Hours</th>
                    <th className="text-right">Sell Rate / Day</th>
                    <th className="text-right">Sim. Revenue</th>
                    <th className="text-right">Sim. Margin</th>
                    <th className="text-right">Margin %</th>
                  </tr>
                </thead>
                <tbody>
                  {calcSim.map((res, i) => (
                    <tr key={i}>
                      <td className="text-foreground font-medium">{res.name}</td>
                      <td className="text-right tabular-nums text-foreground">{Math.round(res.totalHours / 8).toLocaleString()} MD</td>
                      <td className="text-right tabular-nums text-muted-foreground">{Math.round(res.totalHours).toLocaleString()}h</td>
                      <td className="text-right tabular-nums text-muted-foreground">RM {formatCurrency(res.sell * 8)}</td>
                      <td className="text-right tabular-nums">{formatCurrency(res.revenue)}</td>
                      <td className="text-right tabular-nums text-foreground">{formatCurrency(res.margin)}</td>
                      <td className={`text-right tabular-nums font-bold ${res.marginPct >= 0.4 ? 'text-emerald-600 dark:text-emerald-400' : res.marginPct >= 0.2 ? 'text-amber-600 dark:text-amber-400' : 'text-red-600 dark:text-red-400'}`}>
                        {formatPercent(res.marginPct)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
