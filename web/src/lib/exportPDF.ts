import type jsPDF from 'jspdf';
import type { CellHookData } from 'jspdf-autotable';
import type { CalcResourceResult, ExpenseItem, ProjectEngagementConfig } from './calculations';
import type { WBSElement } from './database.types';

// Dynamic import to avoid SSR issues
async function getJsPDF() {
  const { default: jsPDF } = await import('jspdf');
  const mod = (await import('jspdf-autotable')) as unknown as Record<string, unknown>;
  const candidate = mod.default ?? mod.autoTable ?? mod;
  const autoTable = (
    typeof candidate === 'function'
      ? candidate
      : (candidate as Record<string, unknown> | undefined)?.default
  ) as typeof import('jspdf-autotable').default;
  if (typeof autoTable !== 'function') {
    throw new Error('PDF table plugin failed to initialize');
  }
  return { jsPDF, autoTable };
}

function fmtMoney(n: number, currency = 'MYR', fxRate = 1): string {
  const val = n * fxRate;
  const formatted = val.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${currency} ${formatted}`;
}

const BRAND = [99, 102, 241] as [number, number, number];   // indigo-500
const DARK  = [15, 15, 23]  as [number, number, number];   // #0f0f17
const LIGHT = [229, 231, 235] as [number, number, number]; // gray-200

function addHeader(doc: jsPDF, title: string, subtitle: string) {
  const pageW = doc.internal.pageSize.getWidth();
  const rightX = pageW - 14;

  // Dark header bar
  doc.setFillColor(...DARK);
  doc.rect(0, 0, pageW, 28, 'F');

  // Brand accent line
  doc.setFillColor(...BRAND);
  doc.rect(0, 28, pageW, 2, 'F');

  // Logo text
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.setFont('helvetica', 'bold');
  doc.text('S3T', 14, 12);

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(156, 163, 175);
  doc.text('Solution Sizing & Scoping Tool', 14, 18);

  // Title right-aligned
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(13);
  doc.setFont('helvetica', 'bold');
  doc.text(title, rightX, 12, { align: 'right' });

  doc.setFontSize(8);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(156, 163, 175);
  doc.text(subtitle, rightX, 18, { align: 'right' });
}

function addFooter(doc: jsPDF, pageNum: number, totalPages: number) {
  const pageW = doc.internal.pageSize.getWidth();
  const rightX = pageW - 14;
  const y = doc.internal.pageSize.height - 10;
  doc.setFontSize(7);
  doc.setTextColor(107, 114, 128);
  doc.text(`Created by Dr Ming Chan Tok · S3T Platform · ${new Date().toLocaleDateString('en-MY', { year: 'numeric', month: 'long', day: 'numeric' })}`, 14, y);
  doc.text(`Page ${pageNum} of ${totalPages}`, rightX, y, { align: 'right' });
  // Footer line
  doc.setDrawColor(55, 65, 81);
  doc.line(14, y - 3, rightX, y - 3);
}

// ─── P&L Summary PDF ─────────────────────────────────────────────────────────
export async function exportPLSummaryPDF(
  projectName: string,
  calcResources: CalcResourceResult[],
  expenses: ExpenseItem[],
  totals: { revenue: number; cost: number; margin: number; pm: number; hours: number; expenseCost: number; riskBuffer?: number },
  config: ProjectEngagementConfig,
  sellFxRate = 1
) {
  const { jsPDF, autoTable } = await getJsPDF();
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const marginPct = totals.revenue > 0 ? totals.margin / totals.revenue : 0;
  const cur = config.sell_currency || 'MYR';
  const fx = cur === 'MYR' ? 1 : (sellFxRate > 0 ? sellFxRate : 1);
  const money = (v: number) => fmtMoney(v, cur, fx);

  addHeader(doc, 'P&L Summary', projectName);

  // KPI summary boxes (symmetric 14mm margins on 210mm A4 portrait)
  const kpis = [
    { label: 'Total Revenue', value: money(totals.revenue) },
    { label: 'Total Cost',    value: money(totals.cost) },
    { label: 'Net Margin',    value: money(totals.margin) },
    { label: 'Margin %',      value: `${(marginPct * 100).toFixed(1)}%` },
    { label: 'Total Effort',  value: `${totals.pm.toFixed(2)} PM` },
    { label: 'Total Hours',   value: `${totals.hours.toLocaleString()} hrs` },
  ];

  kpis.forEach((kpi, i) => {
    const boxW = 28.5;
    const boxX = 14 + i * (boxW + 2.2);
    doc.setFillColor(26, 26, 38);
    doc.roundedRect(boxX, 34, boxW, 18, 2, 2, 'F');
    doc.setFontSize(6);
    doc.setTextColor(156, 163, 175);
    doc.setFont('helvetica', 'normal');
    doc.text(kpi.label.toUpperCase(), boxX + boxW / 2, 40, { align: 'center' });
    doc.setFontSize(kpi.value.length > 14 ? 6.2 : kpi.value.length > 12 ? 6.8 : 7.8);
    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.text(kpi.value, boxX + boxW / 2, 47, { align: 'center', maxWidth: boxW - 2.5 });
  });

  // Config row
  doc.setFontSize(7);
  doc.setTextColor(107, 114, 128);
  doc.setFont('helvetica', 'normal');
  doc.text(
    `Discount: ${((config.global_discount ?? 0) * 100).toFixed(1)}%  ·  Allowance: ${((config.global_allowance ?? 0) * 100).toFixed(1)}%  ·  Risk Reserve: ${((config.risk_reserve ?? 0) * 100).toFixed(1)}%  ·  Currency: ${cur}`,
    14, 58
  );

  // Resource table
  const resourceRows = calcResources.map(r => [
    r.name,
    `${r.code} · ${r.title}`,
    r.totalPM.toFixed(2),
    money(r.revenue),
    money(r.costTotal),
    `${(r.marginPct * 100).toFixed(1)}%`,
  ]);

  const expenseRows = expenses.map(e => [
    e.description,
    e.category,
    '—',
    money(e.sell),
    money(e.cost),
    e.sell > 0 ? `${(((e.sell - e.cost) / e.sell) * 100).toFixed(1)}%` : '—',
  ]);

  const riskRows = (totals.riskBuffer ?? 0) > 0
    ? [[
        'Risk Reserve Buffer',
        `${((config.risk_reserve ?? 0) * 100).toFixed(1)}% Contingency`,
        '—',
        '—',
        money(totals.riskBuffer!),
        '—',
      ]]
    : [];

  autoTable(doc, {
    startY: 62,
    head: [['Resource / Item', 'Code · Role', 'PM / Qty', `Revenue (${cur})`, `Cost (${cur})`, 'Margin %']],
    body: [...resourceRows, ...expenseRows, ...riskRows],
    foot: [['TOTAL', '', `${totals.pm.toFixed(2)} PM`,
      money(totals.revenue),
      money(totals.cost),
      `${(marginPct * 100).toFixed(1)}%`,
    ]],
    theme: 'grid',
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    footStyles: { fillColor: [26, 26, 38], textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fillColor: [20, 20, 30], textColor: LIGHT, fontSize: 7.5 },
    alternateRowStyles: { fillColor: [26, 26, 38] },
    columnStyles: {
      2: { halign: 'center', cellWidth: 16 },
      3: { halign: 'right', cellWidth: 30 },
      4: { halign: 'right', cellWidth: 30 },
      5: { halign: 'right', cellWidth: 20, textColor: [16, 185, 129] },
    },
    margin: { left: 14, right: 14 },
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    addFooter(doc, p, totalPages);
  }

  doc.save(`S3T_PL_${projectName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
}

// ─── WBS Export PDF ───────────────────────────────────────────────────────────
export async function exportWBSPDF(projectName: string, elements: WBSElement[]) {
  const { jsPDF, autoTable } = await getJsPDF();
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });

  addHeader(doc, 'WBS Report', projectName);

  const statusColor = (s: string) => {
    switch (s) {
      case 'completed':  return [16, 185, 129] as [number, number, number];
      case 'in_progress': return [99, 102, 241] as [number, number, number];
      case 'blocked':    return [239, 68, 68] as [number, number, number];
      default:           return [107, 114, 128] as [number, number, number];
    }
  };

  const rows = elements.map(e => [
    e.wbs_code,
    '  '.repeat((e.level ?? 1) - 1) + e.name,
    e.level ?? 1,
    e.phase ?? '—',
    e.status.replace('_', ' '),
    e.effort_hours ? `${e.effort_hours}h` : '—',
    e.start_date ? new Date(e.start_date).toLocaleDateString('en-MY') : '—',
    e.end_date   ? new Date(e.end_date).toLocaleDateString('en-MY')   : '—',
  ]);

  autoTable(doc, {
    startY: 34,
    head: [['WBS Code', 'Name', 'Lvl', 'Phase', 'Status', 'Effort', 'Start', 'End']],
    body: rows,
    theme: 'grid',
    headStyles: { fillColor: BRAND, textColor: [255, 255, 255], fontStyle: 'bold', fontSize: 7.5 },
    bodyStyles: { fillColor: [20, 20, 30], textColor: LIGHT, fontSize: 7.5 },
    alternateRowStyles: { fillColor: [26, 26, 38] },
    columnStyles: {
      0: { cellWidth: 20, fontStyle: 'bold', textColor: BRAND },
      1: { cellWidth: 90 },
      2: { cellWidth: 10, halign: 'center' },
      3: { cellWidth: 30 },
      4: { cellWidth: 25 },
      5: { cellWidth: 18, halign: 'right' },
      6: { cellWidth: 25 },
      7: { cellWidth: 25 },
    },
    margin: { left: 14, right: 14 },
    didParseCell: (data: CellHookData) => {
      if (data.column.index === 4 && data.section === 'body') {
        const status = elements[data.row.index]?.status ?? '';
        data.cell.styles.textColor = statusColor(status);
        data.cell.styles.fontStyle = 'bold';
      }
    },
  });

  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    addFooter(doc, p, totalPages);
  }

  doc.save(`S3T_WBS_${projectName.replace(/\s+/g, '_')}_${new Date().toISOString().slice(0, 10)}.pdf`);
}
