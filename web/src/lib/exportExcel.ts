import type {
  CalcResourceResult,
  EngagementResource,
  ExpenseItem,
  PaymentMilestone,
  ProjectEngagementConfig,
  ProjectTotals,
  RaidItem,
  RateCardItem,
} from './calculations';
import { getExpenseYearlyCosts, getMonthLabel } from './calculations';
import type { Project, WBSElement } from './database.types';

export async function exportProjectWorkbookExcel(params: {
  project: Project;
  config: ProjectEngagementConfig;
  rateCard: RateCardItem[];
  resources: EngagementResource[];
  calcResources: CalcResourceResult[];
  expenses: ExpenseItem[];
  totals: ProjectTotals;
  wbs: WBSElement[];
  milestones: PaymentMilestone[];
  raidItems: RaidItem[];
}): Promise<void> {
  const {
    project,
    config,
    rateCard,
    resources,
    calcResources,
    expenses,
    totals,
    wbs,
    milestones,
    raidItems,
  } = params;

  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const marginPct = totals.revenue > 0 ? (totals.margin / totals.revenue) * 100 : 0;
  const durationMonths = Math.max(1, Math.min(60, Math.round(config.duration_months ?? 12)));
  const startDate = config.start_date || new Date().toISOString().split('T')[0];

  // 1. P&L Summary
  const summaryRows: (string | number)[][] = [
    ['S3T — Solutioning, Sizing and Scoping Tool'],
    ['Project', project.name],
    ['Customer', config.customer_name || 'TBD'],
    ['Reference', config.project_id_ref || ''],
    ['Contract Type', config.contract_type || 'Fixed Price (FP)'],
    ['Currency', config.sell_currency || 'MYR'],
    ['Duration (Months)', durationMonths],
    ['Hours / Person-Month', config.hours_per_month ?? 146],
    ['Global Discount %', Number(((config.global_discount ?? 0) * 100).toFixed(2))],
    ['Global Allowance %', Number(((config.global_allowance ?? 0) * 100).toFixed(2))],
    ['Risk Reserve %', Number(((config.risk_reserve ?? 0) * 100).toFixed(2))],
    [],
    ['KPI', 'Value'],
    ['Total Person-Months (PM)', Number(totals.pm.toFixed(1))],
    ['Total Man-Days (MD @ 8h)', Math.round(totals.hours / 8)],
    ['Total Hours', Math.round(totals.hours)],
    ['Total Revenue (MYR)', Math.round(totals.revenue)],
    ['Base Cost (MYR)', Math.round(totals.baseCost)],
    ['Risk Reserve Buffer (MYR)', Math.round(totals.riskBuffer)],
    ['Total Cost incl. Risk (MYR)', Math.round(totals.cost)],
    ['Net Margin (MYR)', Math.round(totals.margin)],
    ['Net Margin %', Number(marginPct.toFixed(2))],
    [],
    ['Resource', 'Code', 'Title', 'PM', 'Man-Days', 'Hours', 'Sell Rate/Day (MYR)', 'Revenue (MYR)', 'Cost (MYR)', 'Margin (MYR)', 'Margin %'],
    ...calcResources.map(r => [
      r.name,
      r.code,
      r.title,
      Number(r.totalPM.toFixed(1)),
      Math.round(r.totalHours / 8),
      Math.round(r.totalHours),
      Math.round(r.sell * 8),
      Math.round(r.revenue),
      Math.round(r.costTotal),
      Math.round(r.margin),
      Number((r.marginPct * 100).toFixed(2)),
    ]),
  ];
  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, wsSummary, 'P&L Summary');

  // 2. Effort Plan
  const monthHeaders = Array.from({ length: durationMonths }, (_, i) => getMonthLabel(startDate, i));
  const effortRows: (string | number)[][] = [
    ['Resource', 'Job Code', 'Per Diem', 'Travel', 'Stay', 'COLA', ...monthHeaders, 'Total PM', 'Man-Days', 'Hours'],
    ...resources.map(r => {
      const monthly = Array.from({ length: durationMonths }, (_, i) => r.effort?.[i] ?? 0);
      const totalPM = (r.effort ?? []).reduce<number>((s, v) => s + (v ?? 0), 0);
      const hrs = totalPM * (config.hours_per_month ?? 146);
      return [
        r.name,
        r.code,
        r.per_diem ?? 0,
        r.travel ?? 0,
        r.stay ?? 0,
        r.cola ?? 0,
        ...monthly,
        Number(totalPM.toFixed(1)),
        Math.round(hrs / 8),
        Math.round(hrs),
      ];
    }),
  ];
  const wsEffort = XLSX.utils.aoa_to_sheet(effortRows);
  XLSX.utils.book_append_sheet(wb, wsEffort, 'Effort Plan');

  // 3. Rate Card
  const rateRows = rateCard.map(r => ({
    Code: r.code,
    Title: r.title,
    Category: r.category,
    'List Price (MYR/hr)': r.list_price,
    'Cost Price (MYR/hr)': r.cost_price,
    'Day List (8h)': Number((r.list_price * 8).toFixed(2)),
    'Day Cost (8h)': Number((r.cost_price * 8).toFixed(2)),
    'Gross Margin %': r.list_price > 0 ? Number((((r.list_price - r.cost_price) / r.list_price) * 100).toFixed(2)) : 0,
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(rateRows), 'Rate Card');

  // 4. Procurement (with per-year cost breakdown, margin & sell price)
  const numYears = Math.max(1, Math.min(5, Math.ceil(durationMonths / 12)));
  const expRows = expenses.map(e => {
    const yCosts = getExpenseYearlyCosts(e, numYears, startDate);
    const yearCols: Record<string, number> = {};
    yCosts.forEach((v, i) => {
      yearCols[`Y${i + 1} Cost (MYR)`] = Math.round(v);
    });
    return {
      Description: e.description,
      Category: e.category,
      ...yearCols,
      'Total Cost (MYR)': e.cost,
      'Margin %': e.sell > 0 ? Number((((e.sell - e.cost) / e.sell) * 100).toFixed(2)) : 0,
      'Margin (MYR)': e.sell - e.cost,
      'Sell (MYR)': e.sell,
      Date: e.date || '',
    };
  });
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(expRows), 'Procurement');

  // 5. WBS
  const wbsRows = wbs.map(el => ({
    Code: el.wbs_code,
    Level: el.level,
    Phase: el.phase || '',
    Name: el.name,
    Status: el.status,
    'Effort (Hours)': el.effort_hours ?? 0,
    'Effort (Man-Days)': el.effort_days ?? Math.round((el.effort_hours ?? 0) / 8),
    'Start Date': el.start_date || '',
    'End Date': el.end_date || '',
    Description: el.description || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(wbsRows), 'WBS');

  // 6. Payment Milestones
  const msRows = milestones.map(m => ({
    Milestone: m.name,
    Phase: m.phase,
    'Billing Month': `M${m.billing_month} (${getMonthLabel(startDate, Math.max(0, m.billing_month - 1))})`,
    'Percentage %': m.percentage,
    'Amount (MYR)': Math.round((m.percentage / 100) * totals.revenue),
    Status: m.status,
    Deliverable: m.deliverable || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(msRows), 'Milestones');

  // 7. RAID Log
  const raidRows = raidItems.map(item => ({
    Type: item.type,
    Title: item.title,
    Owner: item.owner,
    'Probability %': item.type === 'Risk' ? item.probability : '',
    'Cost Impact (MYR)': item.type === 'Risk' ? item.cost_impact : '',
    'EMV (MYR)': item.type === 'Risk' ? Math.round((item.probability / 100) * item.cost_impact) : '',
    Status: item.status,
    'Include in SOW': item.include_in_sow ? 'Yes' : 'No',
    Mitigation: item.mitigation,
    Description: item.description,
    'Source Doc': item.source_doc || '',
  }));
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(raidRows), 'RAID Log');

  const safeName = project.name.replace(/[^a-zA-Z0-9_-]+/g, '_').replace(/^_+|_+$/g, '');
  XLSX.writeFile(wb, `S3T_Sizing_${safeName || 'Project'}.xlsx`);
}
