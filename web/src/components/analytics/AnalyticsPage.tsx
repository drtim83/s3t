import { useState, useMemo } from 'react';
import { useUIStore } from '../../store';
import { useEngagementStore } from '../../store/engagementStore';
import { calcResource, calcTotals, formatPercent, getMonthLabel } from '../../lib/calculations';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  Legend, ResponsiveContainer, LineChart, Line,
} from 'recharts';

export function AnalyticsPage() {
  const { activeProject } = useUIStore();
  const { getResources, getRateCard, getConfig, getExpenses, forex } = useEngagementStore();
  const [filterCategory, setFilterCategory] = useState('All');

  const pid = activeProject?.id ?? '';
  const resources = getResources(pid);
  const rateCard = getRateCard(pid);
  const config = getConfig(pid);
  const expenses = getExpenses(pid);
  const sellCurrency = config.sell_currency || 'MYR';
  const curSymbol = sellCurrency === 'MYR' ? 'RM' : sellCurrency;
  const sellFxRate = sellCurrency === 'MYR' ? 1 : (forex.find(f => f.code === sellCurrency)?.rate ?? 1);

  const allCalc = useMemo(() =>
    resources.filter(r => r.code).map(r => calcResource(r, config, rateCard)),
    [resources, config, rateCard]
  );

  const categories = useMemo(() => {
    const cats = new Set(allCalc.map(r => r.category));
    return ['All', ...Array.from(cats).sort()];
  }, [allCalc]);

  const activeFilter = categories.includes(filterCategory) ? filterCategory : 'All';

  const filtered = useMemo(() =>
    activeFilter === 'All' ? allCalc : allCalc.filter(r => r.category === activeFilter),
    [allCalc, activeFilter]
  );

  const totals = useMemo(
    () => calcTotals(allCalc, expenses, config.risk_reserve ?? 0),
    [allCalc, expenses, config.risk_reserve]
  );
  const totalLaborRevenue = allCalc.reduce((s, r) => s + r.revenue, 0);
  const catRevenue = filtered.reduce((s, r) => s + r.revenue, 0);
  const catCost = filtered.reduce((s, r) => s + r.costTotal, 0);
  const catMarginPct = catRevenue > 0 ? (catRevenue - catCost) / catRevenue : 0;
  const laborSharePct = totalLaborRevenue > 0 ? Math.round((catRevenue / totalLaborRevenue) * 100) : 0;
  const totalDealSharePct = totals.revenue > 0 ? Math.round((catRevenue / totals.revenue) * 100) : 0;

  const barData = filtered.map(r => ({
    name: r.name.length > 16 ? r.name.slice(0, 14) + '…' : r.name,
    Revenue: Math.round(r.revenue * sellFxRate),
    Cost: Math.round(r.costTotal * sellFxRate),
    Margin: Math.round(r.margin * sellFxRate),
    marginPct: parseFloat((r.marginPct * 100).toFixed(1)),
  }));

  const monthlyData = useMemo(() => {
    const activeRes = resources.filter(r => r.code);
    const maxEffortIdx = activeRes.reduce((max, r) => {
      const idx = r.effort.reduce<number>((last, v, i) => ((v ?? 0) > 0 ? i : last), -1);
      return Math.max(max, idx);
    }, -1);
    const months = Math.max(1, Math.min(60, Math.max(config.duration_months ?? 12, maxEffortIdx + 1)));
    const hpm = config.hours_per_month ?? 146;
    const disc = config.global_discount ?? 0;
    const allow = config.global_allowance ?? 0;

    return Array.from({ length: months }, (_, m) => {
      let rev = 0;
      let cost = 0;
      for (const r of activeRes) {
        const rate = rateCard.find(rc => rc.code === r.code);
        if (!rate) continue;
        if (activeFilter !== 'All' && rate.category !== activeFilter) continue;
        const pm = r.effort[m] ?? 0;
        if (!pm) continue;
        const hrs = pm * hpm;
        const sell = rate.list_price * (1 - disc) * (1 + allow);
        rev += hrs * sell;
        cost += hrs * rate.cost_price;
      }
      return {
        month: getMonthLabel(config.start_date ?? '', m),
        Revenue: Math.round(rev * sellFxRate),
        Cost: Math.round(cost * sellFxRate),
        Margin: Math.round((rev - cost) * sellFxRate),
      };
    });
  }, [resources, rateCard, config, activeFilter, sellFxRate]);

  const TOOLTIP = {
    backgroundColor: 'hsl(var(--card))', border: '1px solid hsl(var(--border))',
    borderRadius: '10px', color: 'hsl(var(--foreground))', fontSize: '12px',
  };

  if (!activeProject) return (
    <div className="space-y-6 animate-fade-in">
      <h1 className="text-2xl font-bold text-foreground">Analytics</h1>
      <div className="card p-16 flex items-center justify-center">
        <p className="text-muted-foreground text-sm">Select a project to view analytics.</p>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Financial Analytics & Deep Insights</h1>
        <p className="text-sm text-muted-foreground mt-0.5">{activeProject.name}</p>
      </div>

      <div className="card p-4 flex flex-wrap items-center gap-3">
        <span className="text-xs font-bold text-muted-foreground/80 uppercase tracking-widest">Filter:</span>
        <div className="flex flex-wrap gap-1.5">
          {categories.map(cat => (
            <button key={cat} onClick={() => setFilterCategory(cat)}
              className={`px-3 py-1.5 text-xs font-bold rounded-lg transition-all ${
                activeFilter === cat ? 'bg-brand-600 text-white' : 'bg-secondary text-muted-foreground hover:bg-secondary/50'
              }`}>
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="card p-6 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Yield by Resource</h3>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height={288} initialDimension={{ width: 600, height: 288 }}>
              <BarChart data={barData} margin={{ top: 10, right: 10, left: 0, bottom: 50 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="name" angle={-40} textAnchor="end" interval={0} fontSize={9} tick={{ fill: '#6b7280' }} />
                <YAxis fontSize={9} tick={{ fill: '#6b7280' }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={TOOLTIP} formatter={(v: unknown) => `${curSymbol} ${Number(v).toLocaleString()}`} />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
                <Bar dataKey="Revenue" fill="#6366f1" radius={[4,4,0,0]} />
                <Bar dataKey="Cost" fill="#4b5563" radius={[4,4,0,0]} />
                <Bar dataKey="Margin" fill="#10b981" radius={[4,4,0,0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Monthly Revenue, Cost & Margin Trajectory</h3>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height={288} initialDimension={{ width: 600, height: 288 }}>
              <LineChart data={monthlyData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="hsl(var(--border))" />
                <XAxis dataKey="month" fontSize={10} tick={{ fill: '#6b7280' }} />
                <YAxis fontSize={9} tick={{ fill: '#6b7280' }} tickFormatter={v => `${(v/1000).toFixed(0)}k`} />
                <Tooltip contentStyle={TOOLTIP} formatter={(v: unknown) => `${curSymbol} ${Number(v).toLocaleString()}`} />
                <Legend wrapperStyle={{ fontSize: '11px', color: '#9ca3af' }} />
                <Line type="monotone" dataKey="Revenue" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} />
                <Line type="monotone" dataKey="Cost" stroke="#6b7280" strokeWidth={2} strokeDasharray="5 5" dot={false} />
                <Line type="monotone" dataKey="Margin" stroke="#10b981" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="glass p-8 flex flex-col justify-center space-y-5">
          <div>
            <p className="text-xs text-muted-foreground/80 uppercase tracking-widest font-bold mb-1">Target Category</p>
            <p className="text-3xl font-black text-foreground">{activeFilter}</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 rounded-xl p-4 border border-white/5">
              <p className="text-[10px] text-muted-foreground/80 uppercase font-bold mb-1">Category Revenue</p>
              <p className="text-xl font-black text-foreground">{curSymbol} {Math.round(catRevenue * sellFxRate).toLocaleString()}</p>
            </div>
            <div className="bg-white/5 rounded-xl p-4 border border-white/5">
              <p className="text-[10px] text-muted-foreground/80 uppercase font-bold mb-1">Category Margin</p>
              <p className="text-xl font-black text-emerald-400">{formatPercent(catMarginPct)}</p>
            </div>
          </div>
          <div className="bg-white/5 rounded-xl p-4 border border-white/5">
            <p className="text-[10px] text-muted-foreground/80 uppercase font-bold mb-2">Labor Revenue Share</p>
            <div className="flex items-center gap-3">
              <div className="flex-1 bg-white/10 h-2 rounded-full overflow-hidden">
                <div className="h-full bg-brand-500 rounded-full transition-all duration-500"
                  style={{ width: `${laborSharePct}%` }} />
              </div>
              <span className="text-sm font-bold text-foreground tabular-nums">
                {laborSharePct}%
              </span>
            </div>
            {totals.expenseRevenue > 0 && (
              <p className="text-[10px] text-muted-foreground mt-1.5">
                {totalDealSharePct}% of total deal revenue incl. procurement
              </p>
            )}
          </div>
        </div>

        <div className="card p-6 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-widest text-muted-foreground">Margin Efficiency Ranking</h3>
          <div className="h-72 min-w-0">
            <ResponsiveContainer width="100%" height={288} initialDimension={{ width: 600, height: 288 }}>
              <BarChart layout="vertical" data={[...barData].sort((a, b) => b.marginPct - a.marginPct)} margin={{ left: 20, right: 40 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="hsl(var(--border))" />
                <XAxis type="number" unit="%" fontSize={9} domain={[0, 100]} tick={{ fill: '#6b7280' }} />
                <YAxis type="category" dataKey="name" fontSize={9} width={105} tick={{ fill: '#9ca3af' }} />
                <Tooltip contentStyle={TOOLTIP} formatter={(v: unknown) => `${Number(v)}%`} />
                <Bar dataKey="marginPct" name="Margin %" fill="#10b981" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
