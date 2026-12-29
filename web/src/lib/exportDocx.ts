import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, Table, TableRow, TableCell,
  WidthType, AlignmentType, ImageRun,
} from 'docx';
import type {
  ProjectEngagementConfig,
  CalcResourceResult,
  ProjectTotals,
  EngagementResource,
  RaidItem,
  PaymentMilestone,
} from './calculations';
import type { Project, WBSElement } from './database.types';
import {
  ARCH_CATEGORY_MAP,
  ARCH_ZONE_MAP,
  renderArchitectureSvg,
  svgToPngBytes,
  type ArchitectureDiagram,
} from './architecture';
import { listCustomIcons } from './iconPackStore';

type SOWProject = Pick<Project, 'name' | 'description' | 'start_date' | 'end_date'>;
type SOWWBSRow = Pick<WBSElement, 'wbs_code' | 'name' | 'effort_hours'>;
type SOWItem = SOWWBSRow | EngagementResource;

// docx's Paragraph has no `bold` option — bold must be set on a TextRun.
function headerCell(text: string) {
  return new TableCell({ children: [new Paragraph({ children: [new TextRun({ text, bold: true })] })] });
}

export async function generateSOW(
  project: SOWProject,
  wbsElements: SOWItem[],
  calcResources: CalcResourceResult[],
  totals: ProjectTotals,
  config: ProjectEngagementConfig,
  fxRate = 1,
  raidItems: RaidItem[] = [],
  milestones: PaymentMilestone[] = [],
  architecture: ArchitectureDiagram | null = null
) {
  const safeRate = Number.isFinite(fxRate) && fxRate > 0 ? fxRate : 1;
  const currency = config.sell_currency || 'MYR';
  const sowRaid = raidItems.filter(r => r.include_in_sow !== false);

  const children: (Paragraph | Table)[] = [
    new Paragraph({
      text: 'STATEMENT OF WORK',
      heading: HeadingLevel.TITLE,
      alignment: AlignmentType.CENTER,
    }),
    new Paragraph({
      text: `Project: ${project.name}`,
      heading: HeadingLevel.HEADING_1,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Description: ', bold: true }),
        new TextRun(project.description || 'No description provided.'),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Customer: ', bold: true }),
        new TextRun(config.customer_name || 'TBD'),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Timeline: ', bold: true }),
        new TextRun(`${project.start_date || 'TBD'} to ${project.end_date || 'TBD'}`),
      ],
    }),

    new Paragraph({
      text: 'Scope of Work',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    createWBSTable(wbsElements),

    new Paragraph({
      text: 'Resource Plan',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    createResourcesTable(calcResources),

    new Paragraph({
      text: 'Commercial Summary',
      heading: HeadingLevel.HEADING_2,
      spacing: { before: 400, after: 200 },
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Total Effort: ', bold: true }),
        new TextRun(`${totals.hours.toLocaleString()} hours (${Math.round(totals.hours / 8).toLocaleString()} Man-Days / ${totals.pm.toFixed(1)} Person-Months)`),
      ],
    }),
    new Paragraph({
      children: [
        new TextRun({ text: 'Total Price: ', bold: true }),
        new TextRun(`${currency} ${(totals.revenue * safeRate).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`),
      ],
    }),
  ];

  if (milestones.length > 0) {
    children.push(
      new Paragraph({
        text: 'Payment Schedule',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      createMilestonesTable(milestones, totals.revenue * safeRate, currency)
    );
  }

  if (architecture && architecture.nodes.length > 0) {
    children.push(
      new Paragraph({
        text: 'Solution Architecture',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      new Paragraph({
        text: architecture.summary || `${architecture.title} (${architecture.provider.toUpperCase()})`,
        spacing: { after: 200 },
      })
    );

    try {
      const customIcons = await listCustomIcons();
      let docArch = architecture;
      // Portrait Word squashes ultra-wide LR diagrams (e.g. 5.33:1 → 600×113px); switch to TB for readability
      let svg = renderArchitectureSvg(docArch, customIcons, 'light');
      const wM = svg.match(/width="(\d+)"/);
      const hM = svg.match(/height="(\d+)"/);
      if (docArch.direction === 'LR' && wM && hM && Number(wM[1]) / Math.max(1, Number(hM[1])) > 2.6) {
        docArch = { ...docArch, direction: 'TB' };
        svg = renderArchitectureSvg(docArch, customIcons, 'light');
      }
      const png = await svgToPngBytes(svg, 2);
      const maxDocWidth = docArch.direction === 'TB' ? 460 : 600;
      const scale = Math.min(1, maxDocWidth / Math.max(1, png.width));
      children.push(
        new Paragraph({
          alignment: AlignmentType.CENTER,
          spacing: { after: 200 },
          children: [
            new ImageRun({
              type: 'png',
              data: png.bytes,
              transformation: {
                width: Math.round(png.width * scale),
                height: Math.round(png.height * scale),
              },
            }),
          ],
        })
      );
    } catch {
      // If browser canvas rasterization fails, still include the component table cleanly.
    }

    children.push(createArchitectureTable(architecture));
  }

  if (sowRaid.length > 0) {
    children.push(
      new Paragraph({
        text: 'Key Assumptions, Dependencies & Risks',
        heading: HeadingLevel.HEADING_2,
        spacing: { before: 400, after: 200 },
      }),
      createRaidTable(sowRaid)
    );
  }

  const doc = new Document({
    sections: [{ properties: {}, children }],
  });

  const blob = await Packer.toBlob(doc);
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement('a');
  document.body.appendChild(a);
  a.style.display = 'none';
  a.href = url;
  a.download = `SOW_${project.name.replace(/\s+/g, '_')}.docx`;
  a.click();
  window.URL.revokeObjectURL(url);
  document.body.removeChild(a);
}

function createWBSTable(wbsElements: SOWItem[]) {
  const rows = [
    new TableRow({
      children: [headerCell('WBS Code'), headerCell('Phase / Task'), headerCell('Effort (Hrs)')],
    }),
  ];

  wbsElements.forEach((el) => {
    const code = ('wbs_code' in el ? el.wbs_code : el.code) || '';
    const name = el.name || '';
    const effort = 'effort_hours' in el
      ? (el.effort_hours?.toString() || '0')
      : (Array.isArray(el.effort) ? el.effort.reduce<number>((acc, v) => acc + (v || 0), 0).toFixed(1) : '0');

    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(code)] }),
          new TableCell({ children: [new Paragraph(name)] }),
          new TableCell({ children: [new Paragraph(effort)] }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

function createResourcesTable(calcResources: CalcResourceResult[]) {
  const rows = [
    new TableRow({
      children: [headerCell('Role'), headerCell('Category'), headerCell('Man-Days'), headerCell('Hours')],
    }),
  ];

  calcResources.forEach((r) => {
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(r.title || r.name)] }),
          new TableCell({ children: [new Paragraph(r.category)] }),
          new TableCell({ children: [new Paragraph(Math.round(r.totalHours / 8).toLocaleString())] }),
          new TableCell({ children: [new Paragraph(Math.round(r.totalHours).toLocaleString())] }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

function createMilestonesTable(milestones: PaymentMilestone[], totalSell: number, currency: string) {
  const rows = [
    new TableRow({
      children: [
        headerCell('Milestone'),
        headerCell('Billing Month'),
        headerCell('%'),
        headerCell(`Amount (${currency})`),
        headerCell('Deliverable'),
      ],
    }),
  ];

  milestones.forEach(m => {
    const amount = (m.percentage / 100) * totalSell;
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(m.name)] }),
          new TableCell({ children: [new Paragraph(`Month ${m.billing_month}`)] }),
          new TableCell({ children: [new Paragraph(`${m.percentage}%`)] }),
          new TableCell({ children: [new Paragraph(amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }))] }),
          new TableCell({ children: [new Paragraph(m.deliverable || m.phase || '—')] }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

function createArchitectureTable(arch: ArchitectureDiagram) {
  const rows = [
    new TableRow({
      children: [headerCell('Zone'), headerCell('Component'), headerCell('Details'), headerCell('Category')],
    }),
  ];

  arch.nodes.forEach(n => {
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(ARCH_ZONE_MAP[n.zone]?.label ?? n.zone)] }),
          new TableCell({ children: [new Paragraph(n.label)] }),
          new TableCell({ children: [new Paragraph(n.subtitle || n.notes || '—')] }),
          new TableCell({ children: [new Paragraph(ARCH_CATEGORY_MAP[n.category]?.label ?? n.category)] }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}

function createRaidTable(items: RaidItem[]) {
  const rows = [
    new TableRow({
      children: [
        headerCell('Type'),
        headerCell('Item'),
        headerCell('Owner'),
        headerCell('Status'),
        headerCell('EMV (MYR)'),
        headerCell('Mitigation / Notes'),
      ],
    }),
  ];

  items.forEach(item => {
    const emvText =
      item.type === 'Risk' && item.status !== 'Closed' && item.status !== 'Mitigated'
        ? Math.round((item.probability / 100) * item.cost_impact).toLocaleString()
        : '—';
    rows.push(
      new TableRow({
        children: [
          new TableCell({ children: [new Paragraph(item.type)] }),
          new TableCell({ children: [new Paragraph(item.title)] }),
          new TableCell({ children: [new Paragraph(item.owner || '—')] }),
          new TableCell({ children: [new Paragraph(item.status)] }),
          new TableCell({ children: [new Paragraph(emvText)] }),
          new TableCell({ children: [new Paragraph(item.mitigation || item.description || '—')] }),
        ],
      })
    );
  });

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows,
  });
}
