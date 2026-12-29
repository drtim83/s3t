// S3T — Solutioning, Sizing and Scoping Tool
// Calculation Engine (by Dr Ming Chan Tok)

export interface RateCardItem {
  id?: string;
  project_id?: string;
  code: string;
  title: string;
  category: string;
  list_price: number;  // hourly list price (MYR)
  cost_price: number;  // hourly cost price (MYR)
}

export interface EngagementResource {
  id?: string;
  project_id?: string;
  name: string;
  code: string;           // references RateCardItem.code
  effort: (number | null)[]; // person-months array, up to 60 entries
  per_diem?: number;
  travel?: number;
  stay?: number;
  cola?: number;
}

export interface ProjectEngagementConfig {
  customer_name?: string;
  project_name?: string;
  project_id_ref?: string;
  contract_type?: string;
  cost_currency?: string;
  sell_currency?: string;
  start_date?: string;
  duration_months?: number;
  hours_per_month?: number;
  risk_reserve?: number;       // 0.05 = 5%
  global_discount?: number;    // 0.0 = 0%
  global_allowance?: number;   // 0.0866 = 8.66%
  background?: string;
  solution?: string;
  approver1?: string;
  approver2?: string;
  approver3?: string;
  is_approved1?: boolean;
  is_approved2?: boolean;
  is_approved3?: boolean;
  exception_justification?: string;
}

export interface ExpenseItem {
  id?: string;
  project_id?: string;
  description: string;
  category: 'Software' | 'Cloud' | '3rd Party' | 'Other';
  cost: number;
  sell: number;
  date?: string;
  yearly_costs?: number[]; // per-year cost breakdown [Y1, Y2, Y3, ...], summing to cost
  margin_pct?: number;     // optional target gross margin % (0..95)
}

export interface YearlyProcurementBucket {
  yearIndex: number;
  label: string;
  cost: number;
  sell: number;
  margin: number;
  marginPct: number;
}

/**
 * Normalizes an ExpenseItem's yearly cost breakdown to exactly `numYears` buckets.
 * Falls back to mapping `exp.cost` into the calendar year derived from `exp.date`
 * vs `projectStartDate` (defaulting to Year 1) for full backward compatibility.
 */
export function getExpenseYearlyCosts(
  exp: ExpenseItem,
  numYears: number,
  projectStartDate?: string
): number[] {
  const safeYears = Math.max(1, Math.round(numYears));
  const buckets = Array<number>(safeYears).fill(0);

  if (Array.isArray(exp.yearly_costs) && exp.yearly_costs.length > 0) {
    exp.yearly_costs.forEach((raw, idx) => {
      const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
      if (idx < safeYears) buckets[idx] += val;
      else buckets[safeYears - 1] += val;
    });
    return buckets;
  }

  let yearIdx = 0;
  if (projectStartDate && exp.date) {
    const start = new Date(projectStartDate);
    const d = new Date(exp.date);
    if (!isNaN(start.getTime()) && !isNaN(d.getTime())) {
      const monthDiff = (d.getFullYear() - start.getFullYear()) * 12 + (d.getMonth() - start.getMonth());
      yearIdx = Math.max(0, Math.min(safeYears - 1, Math.floor(monthDiff / 12)));
    }
  }
  buckets[yearIdx] = Math.max(0, exp.cost || 0);
  return buckets;
}

export function calcYearlyProcurementSummary(
  expenses: ExpenseItem[],
  numYears: number,
  projectStartDate?: string
): YearlyProcurementBucket[] {
  const safeYears = Math.max(1, Math.round(numYears));
  const startDateObj = projectStartDate ? new Date(projectStartDate) : null;
  const startYear = startDateObj && !isNaN(startDateObj.getTime()) ? startDateObj.getFullYear() : null;

  const totals = Array.from({ length: safeYears }, (_, i) => ({
    yearIndex: i,
    label: startYear ? `Y${i + 1} (${startYear + i})` : `Year ${i + 1}`,
    cost: 0,
    sell: 0,
  }));

  for (const exp of expenses) {
    const yCosts = getExpenseYearlyCosts(exp, safeYears, projectStartDate);
    const costSum = yCosts.reduce((s, v) => s + v, 0);
    const sellVal = Math.max(0, exp.sell || 0);

    for (let i = 0; i < safeYears; i++) {
      totals[i].cost += yCosts[i];
      if (costSum > 0) {
        totals[i].sell += sellVal * (yCosts[i] / costSum);
      } else if (i === 0) {
        totals[i].sell += sellVal;
      }
    }
  }

  const reconcileIntegers = (vals: number[]): number[] => {
    const targetSum = Math.round(vals.reduce((s, v) => s + v, 0));
    const floors = vals.map(v => Math.floor(v));
    const rem = targetSum - floors.reduce((s, v) => s + v, 0);
    const order = vals
      .map((v, i) => ({ i, frac: v - floors[i] }))
      .sort((a, b) => b.frac - a.frac);
    for (let k = 0; k < rem && k < order.length; k++) {
      floors[order[k].i] += 1;
    }
    return floors;
  };

  const reconciledCosts = reconcileIntegers(totals.map(t => t.cost));
  const reconciledSells = reconcileIntegers(totals.map(t => t.sell));

  return totals.map((t, i) => {
    const cost = reconciledCosts[i];
    const sell = reconciledSells[i];
    const margin = sell - cost;
    const marginPct = sell > 0 ? margin / sell : 0;
    return { yearIndex: t.yearIndex, label: t.label, cost, sell, margin, marginPct };
  });
}

export interface ForexRate {
  code: string;
  name: string;
  rate: number;
  is_auto?: boolean;
}

export interface ProjectAttachment {
  id?: string;
  name: string;
  type: string;
  size: number;
  data?: string; // legacy base64 fallback (migrated to IndexedDB on boot)
  blob_id?: string; // IndexedDB key in s3t-file-blobs-v1
  uploaded_at: string;
}

// ─── Formatters ──────────────────────────────────────────────────────────────

export function addMonthsClamped(isoDate: string, months: number): Date | null {
  if (!isoDate) return null;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  let y: number;
  let mo: number;
  let day: number;
  if (m) {
    y = parseInt(m[1], 10);
    mo = parseInt(m[2], 10) - 1;
    day = parseInt(m[3], 10);
  } else {
    const parsed = new Date(isoDate);
    if (Number.isNaN(parsed.getTime())) return null;
    y = parsed.getFullYear();
    mo = parsed.getMonth();
    day = parsed.getDate();
  }
  const totalMonths = y * 12 + mo + months;
  const targetYear = Math.floor(totalMonths / 12);
  const targetMonth = ((totalMonths % 12) + 12) % 12;
  const maxDay = new Date(targetYear, targetMonth + 1, 0).getDate();
  return new Date(targetYear, targetMonth, Math.min(day, maxDay));
}

export function getMonthLabel(startDate: string, offset: number): string {
  if (!startDate) return `M${offset + 1}`;
  const d = addMonthsClamped(startDate, offset);
  if (!d) return `M${offset + 1}`;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${months[d.getMonth()]}-${String(d.getFullYear()).slice(-2)}`;
}

export function formatCurrency(n: number, code = 'MYR', rate = 1): string {
  if (n === null || isNaN(n) || n === 0) return '-';
  const val = n * rate;
  const decimals = code === 'MYR' ? 0 : 2;
  return new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val);
}

export function formatCurrencyFull(n: number, code = 'MYR', rate = 1): string {
  if (n === null || isNaN(n)) return '-';
  const val = n * rate;
  const decimals = code === 'MYR' ? 0 : 2;
  return `${code} ${new Intl.NumberFormat('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(val)}`;
}

export function formatPM(n: number): string {
  if (n === null || isNaN(n) || n === 0) return '-';
  return n.toFixed(1);
}

export function formatPercent(n: number): string {
  if (n === null || isNaN(n)) return '-';
  return (n * 100).toFixed(1) + '%';
}

// ─── Core Calculation ─────────────────────────────────────────────────────────

export interface CalcResourceResult {
  name: string;
  code: string;
  title: string;
  category: string;
  list: number;
  cost: number;
  sell: number;
  disc: number;
  allow: number;
  marginPct: number;
  totalPM: number;
  totalHours: number;
  revenue: number;
  costTotal: number;
  extraCost: number;
  margin: number;
}

export function calcResource(
  r: EngagementResource,
  config: ProjectEngagementConfig,
  rateCard: RateCardItem[]
): CalcResourceResult {
  const rate = rateCard.find(item => item.code === r.code);
  const disc = config.global_discount ?? 0;
  const allow = config.global_allowance ?? 0;
  const hoursPerMonth = config.hours_per_month ?? 146;

  if (!rate) {
    return {
      name: r.name || '-', code: r.code, title: '', category: '',
      list: 0, cost: 0, sell: 0, disc, allow, marginPct: 0,
      totalPM: 0, totalHours: 0, revenue: 0, costTotal: 0, extraCost: 0, margin: 0,
    };
  }

  const sell = rate.list_price * (1 - disc) * (1 + allow);
  const totalPM = (r.effort ?? []).reduce((sum, v) => (sum ?? 0) + (v ?? 0), 0) as number;
  const totalHours = (totalPM ?? 0) * hoursPerMonth;
  const revenue = totalHours * sell;
  const extraCost = (r.per_diem ?? 0) + (r.travel ?? 0) + (r.stay ?? 0) + (r.cola ?? 0);
  const costTotal = (totalHours * rate.cost_price) + extraCost;
  const margin = revenue - costTotal;
  const marginPct = revenue > 0 ? margin / revenue : 0;

  return {
    name: r.name || '-',
    code: r.code,
    title: rate.title,
    category: rate.category,
    list: rate.list_price,
    cost: rate.cost_price,
    sell,
    disc,
    allow,
    marginPct,
    totalPM: totalPM ?? 0,
    totalHours,
    revenue,
    costTotal,
    extraCost,
    margin,
  };
}

export interface SimulationOptions {
  effortMultiplier?: number;
  costMultiplier?: number;
  contractMode?: 'fixed_price' | 'tm';
}

export function calcSimulatedResource(
  r: EngagementResource,
  config: ProjectEngagementConfig,
  rateCard: RateCardItem[],
  opts: SimulationOptions = {}
): CalcResourceResult {
  const base = calcResource(r, config, rateCard);
  const effortMult = opts.effortMultiplier ?? 1;
  const costMult = opts.costMultiplier ?? 1;
  const contractMode = opts.contractMode ?? 'fixed_price';

  if (base.list === 0 && base.cost === 0 && base.totalPM === 0) return base;

  const laborCost = base.totalHours * base.cost;
  const totalPM = base.totalPM * effortMult;
  const totalHours = base.totalHours * effortMult;
  const revenue = contractMode === 'tm' ? base.revenue * effortMult : base.revenue;
  const costTotal = (laborCost * effortMult * costMult) + base.extraCost;
  const margin = revenue - costTotal;
  const marginPct = revenue > 0 ? margin / revenue : 0;

  return {
    ...base,
    totalPM,
    totalHours,
    revenue,
    costTotal,
    margin,
    marginPct,
  };
}

export interface ProjectTotals {
  revenue: number;
  baseCost: number;
  riskBuffer: number;
  cost: number;
  margin: number;
  pm: number;
  hours: number;
  expenseCost: number;
  expenseRevenue: number;
}

export function calcTotals(
  calcResources: CalcResourceResult[],
  expenses: ExpenseItem[],
  riskReserve = 0
): ProjectTotals {
  const resTotals = calcResources.reduce((acc, curr) => ({
    revenue: acc.revenue + curr.revenue,
    cost: acc.cost + curr.costTotal,
    margin: acc.margin + curr.margin,
    pm: acc.pm + curr.totalPM,
    hours: acc.hours + curr.totalHours,
  }), { revenue: 0, cost: 0, margin: 0, pm: 0, hours: 0 });

  const expTotals = expenses.reduce((acc, curr) => ({
    cost: acc.cost + curr.cost,
    revenue: acc.revenue + curr.sell,
  }), { cost: 0, revenue: 0 });

  const revenue = resTotals.revenue + expTotals.revenue;
  const baseCost = resTotals.cost + expTotals.cost;
  const safeReserve = Number.isFinite(riskReserve) ? Math.max(0, riskReserve) : 0;
  const riskBuffer = baseCost * safeReserve;
  const cost = baseCost + riskBuffer;

  return {
    revenue,
    baseCost,
    riskBuffer,
    cost,
    margin: revenue - cost,
    pm: resTotals.pm,
    hours: resTotals.hours,
    expenseCost: expTotals.cost,
    expenseRevenue: expTotals.revenue,
  };
}

// ─── Payment Milestones & Cashflow ────────────────────────────────────────────

export interface PaymentMilestone {
  id: string;
  project_id?: string;
  name: string;
  phase: string;
  billing_month: number; // 1-indexed month from start_date
  percentage: number;    // 0..100
  status: 'planned' | 'invoiced' | 'paid';
  deliverable?: string;
}

export interface CashflowPoint {
  monthIndex: number;
  label: string;
  cashIn: number;
  cashOut: number;
  net: number;
  cumulative: number;
}

export interface CashflowSummary {
  points: CashflowPoint[];
  totalIn: number;
  totalOut: number;
  netCash: number;
  peakDeficit: number;
  peakDeficitMonthLabel: string;
  breakEvenMonthLabel: string;
  totalMilestonePct: number;
}

export function calcCashflowSchedule(
  milestones: PaymentMilestone[],
  resources: EngagementResource[],
  expenses: ExpenseItem[],
  config: ProjectEngagementConfig,
  rateCard: RateCardItem[]
): CashflowSummary {
  const durationMonths = Math.max(1, Math.min(60, Math.round(config.duration_months ?? 12)));
  const hoursPerMonth = config.hours_per_month ?? 146;
  const riskReserve = Number.isFinite(config.risk_reserve) ? Math.max(0, config.risk_reserve ?? 0) : 0;
  const startDate = config.start_date || new Date().toISOString().split('T')[0];
  const parsedStart = new Date(startDate);
  const hasValidStart = !Number.isNaN(parsedStart.getTime());

  const maxMilestoneMonth = milestones.reduce(
    (max, m) => Math.max(max, Math.max(1, Math.round(m.billing_month || 1))),
    0
  );
  const horizon = Math.max(durationMonths, Math.min(60, maxMilestoneMonth));

  const calcResources = resources.filter(r => r.code).map(r => calcResource(r, config, rateCard));
  const totals = calcTotals(calcResources, expenses, riskReserve);

  const cashOutByMonth = new Array<number>(horizon).fill(0);
  const cashInByMonth = new Array<number>(horizon).fill(0);

  // Distribute monthly labor costs from effort array + spread extras evenly over duration
  resources.filter(r => r.code).forEach(r => {
    const rate = rateCard.find(item => item.code === r.code);
    if (!rate) return;
    const eff = r.effort ?? [];
    for (let m = 0; m < horizon; m++) {
      const pm = eff[m] ?? 0;
      if (pm) {
        cashOutByMonth[m] += pm * hoursPerMonth * rate.cost_price;
      }
    }
    const extraCost = (r.per_diem ?? 0) + (r.travel ?? 0) + (r.stay ?? 0) + (r.cola ?? 0);
    if (extraCost > 0) {
      const activeMonths = eff.slice(0, durationMonths).filter(v => (v ?? 0) > 0).length;
      if (activeMonths > 0) {
        const slice = extraCost / activeMonths;
        for (let m = 0; m < durationMonths; m++) {
          if ((eff[m] ?? 0) > 0) cashOutByMonth[m] += slice;
        }
      } else {
        const slice = extraCost / durationMonths;
        for (let m = 0; m < durationMonths; m++) cashOutByMonth[m] += slice;
      }
    }
  });

  // Assign expense costs using yearly_costs buckets when populated (otherwise dated month / even spread)
  expenses.forEach(exp => {
    const hasYearly =
      Array.isArray(exp.yearly_costs) &&
      exp.yearly_costs.some(v => Number.isFinite(v) && v > 0);
    if (hasYearly && exp.yearly_costs) {
      exp.yearly_costs.forEach((raw, yIdx) => {
        const val = Number.isFinite(raw) ? Math.max(0, raw) : 0;
        if (val <= 0) return;
        const startM = yIdx * 12;
        const endM = Math.min(horizon, (yIdx + 1) * 12);
        if (startM < horizon && endM > startM) {
          const slice = val / (endM - startM);
          for (let m = startM; m < endM; m++) {
            cashOutByMonth[m] += slice;
          }
        } else {
          cashOutByMonth[horizon - 1] += val;
        }
      });
      return;
    }

    if (!exp.cost) return;
    let placed = false;
    if (exp.date && hasValidStart) {
      const d = new Date(exp.date);
      if (!Number.isNaN(d.getTime())) {
        const idx = (d.getFullYear() - parsedStart.getFullYear()) * 12 + (d.getMonth() - parsedStart.getMonth());
        if (idx >= 0 && idx < horizon) {
          cashOutByMonth[idx] += exp.cost;
          placed = true;
        }
      }
    }
    if (!placed) {
      const slice = exp.cost / durationMonths;
      for (let m = 0; m < durationMonths; m++) {
        cashOutByMonth[m] += slice;
      }
    }
  });

  // Apply risk reserve proportionally across cash-out months
  if (riskReserve > 0) {
    for (let m = 0; m < horizon; m++) {
      cashOutByMonth[m] *= 1 + riskReserve;
    }
  }

  // Assign milestone billings (cash-in)
  let totalMilestonePct = 0;
  milestones.forEach(m => {
    const pct = Number.isFinite(m.percentage) ? Math.max(0, m.percentage) : 0;
    totalMilestonePct += pct;
    const idx = Math.max(0, Math.min(horizon - 1, Math.round((m.billing_month || 1) - 1)));
    cashInByMonth[idx] += (pct / 100) * totals.revenue;
  });

  let cumulative = 0;
  let totalIn = 0;
  let totalOut = 0;
  let peakDeficit = 0;
  let peakDeficitMonthLabel = '—';
  let breakEvenMonthLabel = '—';
  let dippedNegative = false;

  const points: CashflowPoint[] = Array.from({ length: horizon }, (_, m) => {
    const label = hasValidStart ? getMonthLabel(startDate, m) : `M${m + 1}`;
    const cashIn = Math.round(cashInByMonth[m]);
    const cashOut = Math.round(cashOutByMonth[m]);
    const net = cashIn - cashOut;
    cumulative += net;
    totalIn += cashIn;
    totalOut += cashOut;

    if (cumulative < peakDeficit) {
      peakDeficit = cumulative;
      peakDeficitMonthLabel = label;
    }
    if (cumulative < 0) {
      dippedNegative = true;
      breakEvenMonthLabel = '—';
    } else if (dippedNegative && breakEvenMonthLabel === '—') {
      breakEvenMonthLabel = label;
    }

    return { monthIndex: m, label, cashIn, cashOut, net, cumulative };
  });

  if (!dippedNegative && points.length > 0 && totalIn > 0) {
    breakEvenMonthLabel = points[0].label;
  }

  return {
    points,
    totalIn,
    totalOut,
    netCash: totalIn - totalOut,
    peakDeficit,
    peakDeficitMonthLabel,
    breakEvenMonthLabel,
    totalMilestonePct,
  };
}

// ─── Quantified RAID Log ──────────────────────────────────────────────────────

export type RaidType = 'Risk' | 'Assumption' | 'Issue' | 'Dependency';
export type RaidStatus = 'Open' | 'Mitigated' | 'Accepted' | 'Closed';

export interface RaidItem {
  id: string;
  project_id?: string;
  type: RaidType;
  title: string;
  description: string;
  owner: string;
  probability: number; // 0..100 (used for Risk EMV)
  cost_impact: number; // MYR (used for Risk EMV)
  mitigation: string;
  status: RaidStatus;
  include_in_sow: boolean;
  source_doc?: string;
}

export interface RaidSummary {
  totalEmv: number;
  openRiskCount: number;
  assumptionCount: number;
  issueCount: number;
  dependencyCount: number;
  recommendedReservePct: number;
}

export function calcRaidSummary(items: RaidItem[], baseCost: number): RaidSummary {
  let totalEmv = 0;
  let openRiskCount = 0;
  let assumptionCount = 0;
  let issueCount = 0;
  let dependencyCount = 0;

  items.forEach(item => {
    if (item.type === 'Risk') {
      if (item.status === 'Open') openRiskCount++;
      if (item.status !== 'Closed' && item.status !== 'Mitigated') {
        const prob = Math.max(0, Math.min(100, item.probability || 0));
        const impact = Math.max(0, item.cost_impact || 0);
        totalEmv += (prob / 100) * impact;
      }
    } else if (item.type === 'Assumption') {
      assumptionCount++;
    } else if (item.type === 'Issue' && item.status !== 'Closed') {
      issueCount++;
    } else if (item.type === 'Dependency' && item.status !== 'Closed') {
      dependencyCount++;
    }
  });

  const recommendedReservePct = baseCost > 0 ? totalEmv / baseCost : 0;
  return {
    totalEmv,
    openRiskCount,
    assumptionCount,
    issueCount,
    dependencyCount,
    recommendedReservePct,
  };
}

// ─── Pricing Version Snapshots ────────────────────────────────────────────────

export interface PricingSnapshot {
  id: string;
  project_id: string;
  version: string;
  label: string;
  notes: string;
  created_at: string;
  contract_type: string;
  duration_months: number;
  global_discount: number;
  global_allowance: number;
  risk_reserve: number;
  total_pm: number;
  total_man_days: number;
  total_hours: number;
  blended_day_rate: number;
  labor_revenue: number;
  expense_revenue: number;
  total_revenue: number;
  base_cost: number;
  risk_buffer: number;
  total_cost: number;
  margin: number;
  margin_pct: number;
}

// ─── RFP & Proposal Document Vault ────────────────────────────────────────────

export type DocumentCategory = 'RFP' | 'RFP Response' | 'SOW' | 'BoQ / Pricing' | 'Addendum / Q&A';
export type DocumentReviewStatus = 'Draft' | 'In Review' | 'Submitted' | 'Approved';

export interface ProjectDocument {
  id: string;
  project_id: string;
  name: string;
  category: DocumentCategory;
  version: string;
  owner: string;
  status: DocumentReviewStatus;
  mime_type: string;
  size: number;
  uploaded_at: string;
  notes?: string;
  extracted_text: string;
  text_blob_id?: string; // IndexedDB key when full extracted text > INLINE_TEXT_LIMIT
  text_length?: number; // original extracted character count
  data_url?: string; // legacy inline base64 fallback (migrated to IndexedDB on boot)
  blob_id?: string; // IndexedDB key for raw binary Blob
  parsed_at?: string;
}

// ─── Malaysian RFP Compliance Matrix ──────────────────────────────────────────

export type CompliancePriority = 'M' | 'O' | 'I';
export type ComplianceStatus =
  | 'Comply'
  | 'Partially Comply'
  | 'Non-Comply'
  | 'Noted'
  | 'Pending';

export interface ComplianceRow {
  id: string;
  project_id: string;
  row_no: string;
  section: string;
  requirement: string;
  quantity?: string;
  priority: CompliancePriority;
  status: ComplianceStatus;
  response: string;
  reference: string;
  owner?: string;
  is_section_header?: boolean;
  source_doc?: string;
  risk_note?: string;
  pushed_to_raid?: boolean;
}

export interface ComplianceSummary {
  totalClauses: number;
  mandatoryTotal: number;
  optionalTotal: number;
  infoTotal: number;
  mandatoryComplied: number;
  mandatoryRiskCount: number;
  complyCount: number;
  partialCount: number;
  nonComplyCount: number;
  notedCount: number;
  pendingCount: number;
  mandatoryCoveragePct: number;
}

export function calcComplianceSummary(rows: ComplianceRow[]): ComplianceSummary {
  const clauses = rows.filter(r => !r.is_section_header);
  let mandatoryTotal = 0;
  let optionalTotal = 0;
  let infoTotal = 0;
  let mandatoryComplied = 0;
  let mandatoryRiskCount = 0;
  let complyCount = 0;
  let partialCount = 0;
  let nonComplyCount = 0;
  let notedCount = 0;
  let pendingCount = 0;

  for (const r of clauses) {
    if (r.priority === 'M') {
      mandatoryTotal++;
      if (r.status === 'Comply' || r.status === 'Noted') mandatoryComplied++;
      if (r.status === 'Non-Comply' || r.status === 'Partially Comply' || r.status === 'Pending') mandatoryRiskCount++;
    } else if (r.priority === 'O') {
      optionalTotal++;
    } else {
      infoTotal++;
    }

    if (r.status === 'Comply') complyCount++;
    else if (r.status === 'Partially Comply') partialCount++;
    else if (r.status === 'Non-Comply') nonComplyCount++;
    else if (r.status === 'Noted') notedCount++;
    else pendingCount++;
  }

  const mandatoryCoveragePct = mandatoryTotal > 0 ? mandatoryComplied / mandatoryTotal : 1;

  return {
    totalClauses: clauses.length,
    mandatoryTotal,
    optionalTotal,
    infoTotal,
    mandatoryComplied,
    mandatoryRiskCount,
    complyCount,
    partialCount,
    nonComplyCount,
    notedCount,
    pendingCount,
    mandatoryCoveragePct,
  };
}

// ─── WBS Helper ───────────────────────────────────────────────────────────────

export function getLeafWBSHours(
  elements: { id: string; parent_id: string | null; effort_hours: number | null }[]
): number {
  const parentIds = new Set(
    elements.map(e => e.parent_id).filter((id): id is string => Boolean(id))
  );
  return elements
    .filter(e => !parentIds.has(e.id))
    .reduce((sum, e) => sum + (e.effort_hours ?? 0), 0);
}

// ─── Defaults ─────────────────────────────────────────────────────────────────

export const DEFAULT_ENGAGEMENT_CONFIG: ProjectEngagementConfig = {
  customer_name: '',
  project_name: '',
  project_id_ref: '',
  contract_type: 'Fixed Price (FP)',
  cost_currency: 'MYR',
  sell_currency: 'MYR',
  start_date: new Date().toISOString().split('T')[0],
  duration_months: 12,
  hours_per_month: 146,
  risk_reserve: 0.05,
  global_discount: 0.00,
  global_allowance: 0.0866,
};

export const DEFAULT_RATE_CARD: RateCardItem[] = [
  { code: '00S36F', title: 'Technology Consultant I',    category: 'Technology',   list_price: 90.10,  cost_price: 41.50 },
  { code: '00S36G', title: 'Technology Consultant II',   category: 'Technology',   list_price: 137.80, cost_price: 70.17 },
  { code: '00S36H', title: 'Technology Consultant III',  category: 'Technology',   list_price: 180.20, cost_price: 99.95 },
  { code: '00S36I', title: 'Technology Consultant IV',   category: 'Technology',   list_price: 302.10, cost_price: 155.22 },
  { code: '00S36J', title: 'Technology Consultant V',    category: 'Technology',   list_price: 371.00, cost_price: 213.57 },
  { code: '00S44F', title: 'Business Consulting I',      category: 'Consulting',   list_price: 90.10,  cost_price: 41.50 },
  { code: '00S44G', title: 'Business Consulting II',     category: 'Consulting',   list_price: 137.80, cost_price: 70.17 },
  { code: '00S44H', title: 'Business Consulting III',    category: 'Consulting',   list_price: 180.20, cost_price: 99.95 },
  { code: '00S44I', title: 'Business Consulting IV',     category: 'Consulting',   list_price: 302.10, cost_price: 155.22 },
  { code: '00S44J', title: 'Business Consulting V',      category: 'Consulting',   list_price: 371.00, cost_price: 213.57 },
  { code: '00S44K', title: 'Business Consulting VI',     category: 'Consulting',   list_price: 450.50, cost_price: 214.58 },
  { code: '00S46F', title: 'Svc Info Developer I',       category: 'Development',  list_price: 90.10,  cost_price: 41.50 },
  { code: '00S46G', title: 'Svc Info Developer II',      category: 'Development',  list_price: 137.80, cost_price: 70.17 },
  { code: '00S46H', title: 'Svc Info Developer III',     category: 'Development',  list_price: 180.20, cost_price: 99.95 },
  { code: '00S46I', title: 'Svc Info Developer IV',      category: 'Development',  list_price: 302.10, cost_price: 155.22 },
  { code: '00S46J', title: 'Svc Info Developer V',       category: 'Development',  list_price: 371.00, cost_price: 213.57 },
  { code: '00S37H', title: 'Info Systems Architect III', category: 'Architecture', list_price: 192.81, cost_price: 99.95 },
  { code: '00S37K', title: 'Principal Enterprise Architect', category: 'Architecture', list_price: 450.50, cost_price: 214.58 },
];

// ─── Margin-Floor Governance & Audit Trail ────────────────────────────────────

export interface MarginGovernancePolicy {
  standardFloorPct: number;   // e.g. 0.35 = 35%
  executiveFloorPct: number;  // e.g. 0.25 = 25%
}

export const DEFAULT_GOVERNANCE_POLICY: MarginGovernancePolicy = {
  standardFloorPct: 0.35,
  executiveFloorPct: 0.25,
};

export interface ApprovalAuditEntry {
  id: string;
  project_id: string;
  timestamp: string;
  actor: string;
  gate: string;
  action: 'approved' | 'revoked' | 'policy_updated' | 'submitted';
  margin_pct: number;
  revenue: number;
  note?: string;
}

export interface GovernanceTierResult {
  tier: 1 | 2 | 3;
  label: string;
  description: string;
  requiredGates: number;
}

export function evaluateGovernanceTier(
  marginPct: number,
  policy: MarginGovernancePolicy = DEFAULT_GOVERNANCE_POLICY
): GovernanceTierResult {
  const std = Math.max(policy.standardFloorPct, policy.executiveFloorPct);
  const exec = Math.min(policy.standardFloorPct, policy.executiveFloorPct);
  if (marginPct >= std) {
    return {
      tier: 1,
      label: 'Tier 1 — Standard',
      description: `Margin meets or exceeds ${(std * 100).toFixed(0)}% floor. Delivery Lead sign-off is sufficient.`,
      requiredGates: 1,
    };
  }
  if (marginPct >= exec) {
    return {
      tier: 2,
      label: 'Tier 2 — Dual Sign-Off',
      description: `Margin is below ${(std * 100).toFixed(0)}% standard floor. Both Delivery Lead and Commercial Ops / VP Presales sign-offs are required.`,
      requiredGates: 2,
    };
  }
  return {
    tier: 3,
    label: 'Tier 3 — CFO Exception',
    description: `Margin is below ${(exec * 100).toFixed(0)}% executive floor. Delivery Lead, Commercial Ops, and CFO / Deal-Desk Exception sign-off + justification note are required.`,
    requiredGates: 3,
  };
}

export const DEFAULT_FOREX: ForexRate[] = [
  { code: 'MYR', name: 'Malaysian Ringgit', rate: 1.0000 },
  { code: 'USD', name: 'US Dollar',         rate: 0.2245 },
  { code: 'SGD', name: 'Singapore Dollar',  rate: 0.3010 },
  { code: 'GBP', name: 'British Pound',     rate: 0.1785 },
  { code: 'EUR', name: 'Euro',              rate: 0.2085 },
];

export const CONTRACT_TYPES = [
  'Fixed Price (FP)',
  'Time & Materials (T&M)',
  'Amortized (Monthly)',
  'Retainer',
  'Capped T&M',
];
