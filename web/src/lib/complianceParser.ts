import type {
  CompliancePriority,
  ComplianceRow,
  ComplianceStatus,
} from './calculations';
import { calcComplianceSummary } from './calculations';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

function cleanCell(s: string): string {
  return s.replace(/\r\n/g, '\n').replace(/\r/g, '\n').replace(/\u00a0/g, ' ').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}

function makeId(prefix = 'cmp'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

// ─── Normalization ────────────────────────────────────────────────────────────

function normalizePriority(raw: string, requirement = ''): CompliancePriority {
  const s = raw.trim().toUpperCase();
  if (s === 'M' || s === 'MANDATORY' || s === 'MANDATORI' || s === 'WAJIB' || s === '(M)' || /^M\b/.test(s)) {
    return 'M';
  }
  if (s === 'O' || s === 'OPTIONAL' || s === 'PILIHAN' || s === 'OPSYEN' || s === '(O)' || /^O\b/.test(s)) {
    return 'O';
  }
  if (s === 'I' || s === 'INFO' || s === 'INFORMATION' || s === 'MAKLUMAT') {
    return 'I';
  }
  if (/\b(mandatori|mandatory|wajib|\(m\))\b/i.test(s)) return 'M';
  if (/\b(optional|pilihan|\(o\))\b/i.test(s)) return 'O';
  // Infer from clause text if priority column blank
  if (/\b(hendaklah|mesti|must|shall|wajib)\b/i.test(requirement)) return 'M';
  return 'O';
}

function normalizeStatus(raw: string): ComplianceStatus {
  const s = raw.trim().toLowerCase();
  if (!s) return 'Pending';
  if (/^(partially|partial|patuh sebahagian|sebahagian|comply with|c\/w)/i.test(s) || s.includes('sebahagian') || s.includes('partial')) {
    return 'Partially Comply';
  }
  if (/^(non[- ]?comply|not comply|no|tidak|tidak patuh|n\/c|x)$/i.test(s) || s.includes('tidak patuh') || s.includes('non-comply') || s.includes('non comply')) {
    return 'Non-Comply';
  }
  if (/^(comply|fully comply|yes|ya|patuh|y|✓|✔|\/)$/i.test(s) || (s.includes('patuh') && !s.includes('tidak')) || (s.includes('comply') && !s.includes('non'))) {
    return 'Comply';
  }
  if (/^(noted|acknowledged|diambil maklum|maklum|n\/a|na)$/i.test(s) || s.includes('maklum')) {
    return 'Noted';
  }
  return 'Pending';
}

interface ColumnMap {
  no: number;
  req: number;
  qty: number;
  priority: number;
  status: number;
  response: number;
  reference: number;
}

function detectColumns(headers: string[]): ColumnMap | null {
  const norm = headers.map(h => h.toLowerCase().replace(/\s+/g, ' ').trim());
  const findCol = (patterns: RegExp[], exclude?: number[]): number => {
    for (let i = 0; i < norm.length; i++) {
      if (exclude?.includes(i)) continue;
      if (!norm[i]) continue;
      if (patterns.some(p => p.test(norm[i]))) return i;
    }
    return -1;
  };

  const req = findCol([
    /skop kerja/, /spesifikasi/, /keperluan minimum/, /keperluan teknikal/,
    /keperluan umum/, /scope of work/, /requirement/, /specification/,
    /perkara/, /description/, /kriteria/, /clause/,
  ]);
  const no = findCol([/^bil\.?$/, /\bbil\b/, /^no\.?$/, /^item$/, /^id$/, /rujukan klausa/], req >= 0 ? [req] : []);
  const qty = findCol([/kuantiti/, /\bqty\b/, /quantity/], req >= 0 ? [req] : []);
  const priority = findCol([
    /mandatory/, /mandatori/, /optional/, /wajib/, /\(m\)/, /m\s*\/\s*o/,
    /priority/, /keutamaan/, /kategori keperluan/,
  ]);
  const status = findCol([
    /pematuhan.*ya/, /ya\s*\/\s*tidak/, /yes\s*\/\s*no/, /compliance.*yes/,
    /\bpematuhan\b/, /\bcompliance\b/, /patuh/, /status/,
  ]);
  const response = findCol([
    /cadangan/, /maklum balas/, /keterangan terperinci/, /ulasan/,
    /suggestion/, /feedback/, /tenderer'?s?\s+(response|comment|remark)/,
    /vendor\s+response/, /response/, /remarks/, /notes/, /catatan/,
  ], status >= 0 ? [status] : []);
  const reference = findCol([/rujukan/, /reference/, /lampiran/, /evidence/, /bukti/], [no, req, response].filter(x => x >= 0));

  // Require at least a requirement column + (status or response or priority)
  const signals = [req >= 0, priority >= 0, status >= 0, response >= 0, no >= 0].filter(Boolean).length;
  if (req < 0 && signals < 3) return null;
  if (signals < 2) return null;

  return {
    no,
    req: req >= 0 ? req : Math.min(1, norm.length - 1),
    qty,
    priority,
    status,
    response,
    reference,
  };
}

function isLikelyHeaderRow(cells: string[]): boolean {
  const nonEmpty = cells.map(c => c.trim()).filter(Boolean);
  if (nonEmpty.length < 3) return false;
  const joined = nonEmpty.join(' ').toLowerCase();
  const hits = [
    /\bbil\.?\b|\bno\.?\b|\bitem\b/,
    /skop|spesifikasi|keperluan|scope|requirement|specification/,
    /pematuhan|compliance|mandatory|mandatori|cadangan|maklum balas|feedback|suggestion/,
  ].filter(r => r.test(joined)).length;
  return hits >= 2;
}

function isInstructionSheet(name: string): boolean {
  return /^(tajuk|arahan|instruction|cover|nota|note|guide|panduan|index|toc|ringkasan|summary)$/i.test(
    name.replace(/[^a-zA-Z0-9& ]/g, ' ').trim()
  ) || /tajuk\s*&\s*arahan|arahan kepada/i.test(name);
}

function isSectionRow(cells: string[], cols: ColumnMap, reqText: string, priRaw: string, statRaw: string, respRaw: string): boolean {
  if (!reqText) return false;
  if (priRaw || statRaw || respRaw) return false;
  const nonEmpty = cells.map(c => c.trim()).filter(Boolean);
  if (nonEmpty.length === 1 && reqText.length <= 160) return true;
  if (nonEmpty.length === 2 && cols.no >= 0 && cells[cols.no].trim().length <= 10 && reqText.length <= 140) {
    // Uppercase or short heading line without verb endings
    const letters = reqText.replace(/[^A-Za-z]/g, '');
    if (letters.length >= 4 && letters === letters.toUpperCase()) return true;
    if (/^[A-Z0-9 .:&/()-]+$/.test(reqText) && reqText.split(' ').length <= 12) return true;
    // Mixed-case section heading (short, no period at end, no mandatory verb cue)
    const hasMandatoryVerb = /\b(must|shall|should|will|hendaklah|mesti|perlu|memastikan|menyediakan)\b/i.test(reqText);
    if (!hasMandatoryVerb && !reqText.trim().endsWith('.') && reqText.length <= 85 && reqText.split(/\s+/).length <= 10) {
      return true;
    }
  }
  const letters = reqText.replace(/[^A-Za-z]/g, '');
  if (letters.length >= 4 && letters === letters.toUpperCase() && reqText.length <= 120) return true;
  return false;
}

function gridToComplianceRows(
  grid: string[][],
  projectId: string,
  sourceDoc: string,
  defaultSection = ''
): ComplianceRow[] {
  if (grid.length < 2) return [];

  // Find header row (and optional sub-header row for merged 2-row headers like LAMPIRAN B-2)
  let headerIdx = -1;
  let colMap: ColumnMap | null = null;
  let usedSubHeader = false;

  for (let i = 0; i < Math.min(15, grid.length); i++) {
    const r = grid[i];
    if (!isLikelyHeaderRow(r)) continue;

    // Try merging with row i+1 (for 2-row Malaysian Excel headers)
    if (i + 1 < grid.length) {
      const next = grid[i + 1];
      const nextText = next.join(' ').toLowerCase();
      const looksLikeSubHeader =
        /ya\s*\/\s*tidak|yes\s*\/\s*no|keterangan|terperinci|pematuhan|compliance|maklum balas|suggestion/.test(nextText) &&
        next.filter(c => c.trim().length > 0).length <= Math.max(4, r.length);
      if (looksLikeSubHeader) {
        const maxLen = Math.max(r.length, next.length);
        const merged = Array.from({ length: maxLen }, (_, c) =>
          [r[c] ?? '', next[c] ?? ''].filter(s => s.trim()).join(' ')
        );
        const mergedMap = detectColumns(merged);
        if (mergedMap) {
          headerIdx = i;
          colMap = mergedMap;
          usedSubHeader = true;
          break;
        }
      }
    }

    const singleMap = detectColumns(r);
    if (singleMap) {
      headerIdx = i;
      colMap = singleMap;
      break;
    }
  }

  if (headerIdx < 0 || !colMap) return [];

  const rows: ComplianceRow[] = [];
  let currentSection = defaultSection || 'GENERAL';
  let autoIdx = 0;
  const startRow = headerIdx + (usedSubHeader ? 2 : 1);

  for (let i = startRow; i < grid.length; i++) {
    const r = grid[i];
    const reqText = cleanCell(r[colMap.req] ?? '');
    const noRaw = colMap.no >= 0 ? cleanCell(r[colMap.no] ?? '') : '';
    const qtyRaw = colMap.qty >= 0 ? cleanCell(r[colMap.qty] ?? '') : '';
    const priRaw = colMap.priority >= 0 ? cleanCell(r[colMap.priority] ?? '') : '';
    const statRaw = colMap.status >= 0 ? cleanCell(r[colMap.status] ?? '') : '';
    const respRaw = colMap.response >= 0 ? cleanCell(r[colMap.response] ?? '') : '';
    const refRaw = colMap.reference >= 0 ? cleanCell(r[colMap.reference] ?? '') : '';

    // Skip empty or repeated header rows across page breaks
    if (!reqText && !respRaw) continue;
    if (isLikelyHeaderRow(r) && !statRaw && !respRaw && reqText.length < 80) continue;

    if (isSectionRow(r, colMap, reqText, priRaw, statRaw, respRaw)) {
      currentSection = reqText;
      rows.push({
        id: makeId('sec'),
        project_id: projectId,
        row_no: noRaw,
        section: currentSection,
        requirement: currentSection,
        priority: 'I',
        status: 'Noted',
        response: '',
        reference: '',
        is_section_header: true,
        source_doc: sourceDoc,
      });
      continue;
    }

    if (reqText.length < 3) continue;
    autoIdx++;
    rows.push({
      id: makeId('cmp'),
      project_id: projectId,
      row_no: noRaw || String(autoIdx),
      section: currentSection,
      requirement: reqText,
      quantity: qtyRaw || undefined,
      priority: colMap.priority >= 0 ? normalizePriority(priRaw, reqText) : normalizePriority('', reqText),
      status: colMap.status >= 0 ? normalizeStatus(statRaw) : 'Pending',
      response: respRaw,
      reference: refRaw,
      source_doc: sourceDoc,
    });
  }

  return rows;
}

// ─── DOCX XML Table Extractor (Pure — testable in Node & browser) ───────────

function extractParagraphsText(cellXml: string): string {
  const paras: string[] = [];
  const pRegex = /<w:p\b[^>]*>([\s\S]*?)<\/w:p>/g;
  let pm: RegExpExecArray | null;
  while ((pm = pRegex.exec(cellXml)) !== null) {
    const pBody = pm[1].replace(/<w:br\s*\/>/g, '\n').replace(/<w:tab\s*\/>/g, ' ');
    let pText = '';
    const tRegex = /<w:t\b[^>]*>([\s\S]*?)<\/w:t>/g;
    let tm: RegExpExecArray | null;
    while ((tm = tRegex.exec(pBody)) !== null) {
      pText += decodeXml(tm[1]);
    }
    const cleaned = pText.replace(/[ \t]+/g, ' ').trim();
    if (cleaned) paras.push(cleaned);
  }
  return cleanCell(paras.join('\n'));
}

function extractDocxTables(xml: string): string[][][] {
  const tables: string[][][] = [];
  // Top-level table scan (handles nested tables safely by depth counter)
  const tokenRe = /<w:tbl(?:\s[^>]*)?>|<\/w:tbl>/g;
  let depth = 0;
  let tblStart = -1;
  let m: RegExpExecArray | null;
  while ((m = tokenRe.exec(xml)) !== null) {
    if (m[0].startsWith('</w:tbl')) {
      depth--;
      if (depth === 0 && tblStart >= 0) {
        tables.push(parseSingleDocxTable(xml.slice(tblStart, m.index + m[0].length)));
        tblStart = -1;
      }
    } else {
      if (depth === 0) tblStart = m.index;
      depth++;
    }
  }
  return tables;
}

function parseSingleDocxTable(tblXml: string): string[][] {
  const rows: string[][] = [];
  const trRegex = /<w:tr\b[^>]*>([\s\S]*?)<\/w:tr>/g;
  const vMergePrev = new Map<number, string>();
  let trMatch: RegExpExecArray | null;

  while ((trMatch = trRegex.exec(tblXml)) !== null) {
    const trBody = trMatch[1];
    const rowCells: string[] = [];
    const tcRegex = /<w:tc\b[^>]*>([\s\S]*?)<\/w:tc>/g;
    let tcMatch: RegExpExecArray | null;
    let colIdx = 0;

    while ((tcMatch = tcRegex.exec(trBody)) !== null) {
      const tcBody = tcMatch[1];
      const tcPrMatch = /<w:tcPr\b[^>]*>([\s\S]*?)<\/w:tcPr>/.exec(tcBody);
      const tcPr = tcPrMatch?.[1] ?? '';

      const spanMatch = /<w:gridSpan\b[^>]*w:val="(\d+)"/.exec(tcPr);
      const span = spanMatch ? Math.max(1, parseInt(spanMatch[1], 10)) : 1;

      const vMergeMatch = /<w:vMerge\b([^>]*)\/>|<w:vMerge\b([^>]*)>[\s\S]*?<\/w:vMerge>/.exec(tcPr);
      const vMergeAttr = vMergeMatch ? (vMergeMatch[1] ?? vMergeMatch[2] ?? '') : null;

      let text = extractParagraphsText(tcBody);
      if (vMergeAttr !== null) {
        if (/w:val="restart"/i.test(vMergeAttr)) {
          vMergePrev.set(colIdx, text);
        } else {
          // Continuation of vertically merged cell
          if (!text && vMergePrev.has(colIdx)) text = '';
        }
      } else {
        vMergePrev.delete(colIdx);
      }

      rowCells.push(text);
      for (let s = 1; s < span; s++) rowCells.push('');
      colIdx += span;
    }

    if (rowCells.some(c => c.trim())) rows.push(rowCells);
  }
  return rows;
}

export function parseComplianceDocxXml(
  xml: string,
  projectId: string,
  sourceDoc = 'compliance.docx'
): ComplianceRow[] {
  const tables = extractDocxTables(xml);
  const allRows: ComplianceRow[] = [];
  for (const grid of tables) {
    const parsed = gridToComplianceRows(grid, projectId, sourceDoc);
    if (parsed.length > 0) allRows.push(...parsed);
  }
  return allRows;
}

// ─── Public Multi-Format File Parser (0 LLM Tokens) ──────────────────────────

export interface ComplianceImportResult {
  rows: ComplianceRow[];
  sourceDoc: string;
  format: 'docx' | 'xlsx' | 'csv';
  sheetsScanned: number;
}

export async function parseComplianceFile(
  file: File,
  projectId: string
): Promise<ComplianceImportResult> {
  const lower = file.name.toLowerCase();

  if (lower.endsWith('.docx')) {
    const JSZip = (await import('jszip')).default;
    const buf = await file.arrayBuffer();
    const zip = await JSZip.loadAsync(buf);
    const docXml = zip.file('word/document.xml');
    if (!docXml) {
      throw new Error(`Could not locate word/document.xml in ${file.name}`);
    }
    const xml = await docXml.async('text');
    const rows = parseComplianceDocxXml(xml, projectId, file.name);
    return { rows, sourceDoc: file.name, format: 'docx', sheetsScanned: 1 };
  }

  if (lower.endsWith('.xlsx') || lower.endsWith('.xls') || lower.endsWith('.csv')) {
    const XLSX = await import('xlsx');
    const buf = await file.arrayBuffer();
    const wb = XLSX.read(buf, { type: 'array' });
    const rows: ComplianceRow[] = [];
    let sheetsScanned = 0;

    for (const sheetName of wb.SheetNames) {
      if (wb.SheetNames.length > 1 && isInstructionSheet(sheetName)) continue;
      const ws = wb.Sheets[sheetName];
      if (!ws) continue;
      const grid = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' })
        .map(r => (Array.isArray(r) ? r.map(c => cleanCell(String(c ?? ''))) : []))
        .filter(r => r.some(c => c.length > 0));
      if (grid.length < 2) continue;
      sheetsScanned++;
      const parsed = gridToComplianceRows(grid, projectId, file.name, sheetName);
      if (parsed.length > 0) rows.push(...parsed);
    }

    return {
      rows,
      sourceDoc: file.name,
      format: lower.endsWith('.csv') ? 'csv' : 'xlsx',
      sheetsScanned,
    };
  }

  throw new Error('Supported formats for Compliance Matrix import are .docx, .xlsx, .xls, and .csv.');
}

// ─── Local Deterministic Fallback Drafter (Demo / Offline) ───────────────────

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'must', 'shall', 'will',
  'have', 'has', 'are', 'been', 'into', 'upon', 'per', 'all', 'any', 'can',
  'yang', 'dan', 'untuk', 'dengan', 'adalah', 'dalam', 'hendaklah', 'mesti',
  'perlu', 'boleh', 'atau', 'serta', 'bagi', 'oleh', 'kepada', 'dari', 'secara',
  'semua', 'lain', 'tidak', 'akan', 'telah', 'pada',
]);

export function draftComplianceLocally(
  targetRows: ComplianceRow[],
  referenceText = '',
  language: 'match' | 'en' | 'bm' = 'match'
): Pick<ComplianceRow, 'id' | 'status' | 'response' | 'reference' | 'risk_note'>[] {
  const refSentences = referenceText
    .split(/[\n.!?]+/)
    .map(s => s.trim())
    .filter(s => s.length >= 25);

  return targetRows
    .filter(r => !r.is_section_header)
    .map(r => {
      const req = r.requirement;
      const isMalay =
        language === 'bm'
          ? true
          : language === 'en'
            ? false
            : /\b(hendaklah|petender|penyebutharga|pematuhan|cadangan|sistem|data)\b/i.test(req);
      const keywords = Array.from(
        new Set(
          req
            .toLowerCase()
            .replace(/[^a-z0-9\s-]/g, ' ')
            .split(/\s+/)
            .filter(w => w.length >= 4 && !STOP_WORDS.has(w))
        )
      );

      let bestMatch = '';
      let bestScore = 0;
      for (const sent of refSentences) {
        const lower = sent.toLowerCase();
        const hits = keywords.filter(k => lower.includes(k)).length;
        const score = keywords.length > 0 ? hits / Math.min(keywords.length, 6) : 0;
        if (score > bestScore) {
          bestScore = score;
          bestMatch = sent;
        }
      }

      if (bestMatch && bestScore >= 0.34) {
        const snippet = bestMatch.length > 180 ? `${bestMatch.slice(0, 177)}…` : bestMatch;
        return {
          id: r.id,
          status: 'Comply' as ComplianceStatus,
          response: isMalay
            ? `Patuh. Cadangan kami memenuhi keperluan ini: ${snippet}`
            : `Comply. Our proposed solution addresses this requirement: ${snippet}`,
          reference: 'Vault Proposal Doc (Auto-Matched)',
        };
      }

      if (/\b(cobol|legacy mainframe|proprietary hardware|custom chip|on-prem tape)\b/i.test(req)) {
        return {
          id: r.id,
          status: 'Partially Comply' as ComplianceStatus,
          response: isMalay
            ? 'Patuh Sebahagian. Keperluan legasi ini memerlukan penilaian teknikal terperinci atau kaedah integrasi alternatif.'
            : 'Partially Comply. This legacy requirement needs detailed technical validation or an alternative integration pattern.',
          reference: 'Solution Architect Review Required',
          risk_note: `Clause ${r.row_no} requires legacy compatibility sign-off.`,
        };
      }

      return {
        id: r.id,
        status: 'Comply' as ComplianceStatus,
        response: isMalay
          ? 'Patuh. Penyelesaian cadangan kami akan mematuhi spesifikasi ini mengikut skop kerja dan jadual pelaksanaan.'
          : 'Comply. Our proposed solution meets this specification as detailed in the technical proposal and implementation plan.',
        reference: 'Technical Proposal (Lampiran T3)',
      };
    });
}

// ─── Bilingual Submission Exporters (.xlsx & .docx) ──────────────────────────

export async function exportComplianceExcel(
  projectName: string,
  rows: ComplianceRow[],
  bilingual = true
): Promise<void> {
  const XLSX = await import('xlsx');
  const wb = XLSX.utils.book_new();
  const sum = calcComplianceSummary(rows);

  const summarySheet = XLSX.utils.aoa_to_sheet([
    ['S3T — Jadual Pematuhan Spesifikasi Teknikal / RFP Compliance Matrix'],
    ['Project / Projek', projectName],
    ['Exported / Tarikh', new Date().toISOString().split('T')[0]],
    [],
    ['KPI', 'Value / Nilai'],
    ['Total Clauses / Jumlah Klausa', sum.totalClauses],
    ['Mandatory (M) / Wajib', sum.mandatoryTotal],
    ['Optional (O) / Pilihan', sum.optionalTotal],
    ['Mandatory Coverage % / Liputan Wajib', `${(sum.mandatoryCoveragePct * 100).toFixed(1)}%`],
    ['Disqualification Risks (M Pending/Non-Comply)', sum.mandatoryRiskCount],
    ['Comply / Patuh', sum.complyCount],
    ['Partially Comply / Patuh Sebahagian', sum.partialCount],
    ['Non-Comply / Tidak Patuh', sum.nonComplyCount],
    ['Pending / Belum Dijawab', sum.pendingCount],
  ]);
  XLSX.utils.book_append_sheet(wb, summarySheet, bilingual ? 'Ringkasan' : 'Summary');

  const headers = bilingual
    ? [
        'Bil. / No.',
        'Seksyen / Section',
        'Skop Kerja & Spesifikasi / Requirement',
        'Kuantiti / Qty',
        'M / O',
        'Pematuhan / Compliance',
        'Cadangan & Maklum Balas / Tenderer Response',
        'Rujukan / Reference',
        'Pemilik / Owner',
      ]
    : ['No.', 'Section', 'Requirement', 'Qty', 'M/O', 'Compliance', 'Response', 'Reference', 'Owner'];

  const body = rows.map(r =>
    r.is_section_header
      ? [r.row_no, r.section, r.requirement, '', '', '', '', '', '']
      : [
          r.row_no,
          r.section,
          r.requirement,
          r.quantity ?? '',
          r.priority,
          r.status,
          r.response,
          r.reference,
          r.owner ?? '',
        ]
  );

  const wsMatrix = XLSX.utils.aoa_to_sheet([headers, ...body]);
  wsMatrix['!cols'] = [
    { wch: 10 },
    { wch: 24 },
    { wch: 58 },
    { wch: 10 },
    { wch: 7 },
    { wch: 18 },
    { wch: 54 },
    { wch: 24 },
    { wch: 18 },
  ];
  XLSX.utils.book_append_sheet(wb, wsMatrix, bilingual ? 'Jadual Pematuhan' : 'Compliance Matrix');

  const safeName = projectName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 72) || 'S3T';
  XLSX.writeFile(wb, `${safeName}_Compliance_Matrix.xlsx`);
}

export async function exportComplianceDocx(
  projectName: string,
  rows: ComplianceRow[],
  bilingual = true
): Promise<void> {
  const {
    Document, Packer, Paragraph, TextRun, HeadingLevel,
    Table, TableRow, TableCell, WidthType, AlignmentType, ShadingType,
  } = await import('docx');

  const sum = calcComplianceSummary(rows);
  const headerLabels = bilingual
    ? [
        'Bil.\nNo.',
        'Skop Kerja & Spesifikasi\nRequirement',
        'M / O',
        'Pematuhan\nCompliance',
        'Cadangan & Maklum Balas Petender\nTenderer Response & Reference',
      ]
    : ['No.', 'Requirement', 'M/O', 'Compliance', 'Response & Reference'];

  const widths = [8, 40, 7, 13, 32];

  const tblRows = [
    new TableRow({
      tableHeader: true,
      children: headerLabels.map((lbl, idx) =>
        new TableCell({
          width: { size: widths[idx], type: WidthType.PERCENTAGE },
          shading: { fill: '312E81', type: ShadingType.CLEAR },
          children: lbl.split('\n').map(line =>
            new Paragraph({
              children: [new TextRun({ text: line, bold: true, color: 'FFFFFF', size: 18 })],
            })
          ),
        })
      ),
    }),
    ...rows.map(r => {
      if (r.is_section_header) {
        return new TableRow({
          children: [
            new TableCell({
              columnSpan: 5,
              shading: { fill: 'EEF2FF', type: ShadingType.CLEAR },
              children: [new Paragraph({ children: [new TextRun({ text: r.requirement, bold: true, color: '1E1B4B', size: 18 })] })],
            }),
          ],
        });
      }
      const respParts = [r.response, r.reference ? `Ref: ${r.reference}` : ''].filter(Boolean).join('\n');
      return new TableRow({
        children: [
          new TableCell({ width: { size: widths[0], type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: r.row_no, size: 16 })] })] }),
          new TableCell({ width: { size: widths[1], type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: r.requirement, size: 16 })] })] }),
          new TableCell({ width: { size: widths[2], type: WidthType.PERCENTAGE }, children: [new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun({ text: r.priority, bold: r.priority === 'M', size: 16 })] })] }),
          new TableCell({ width: { size: widths[3], type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: r.status, bold: true, size: 16 })] })] }),
          new TableCell({ width: { size: widths[4], type: WidthType.PERCENTAGE }, children: [new Paragraph({ children: [new TextRun({ text: respParts || '—', size: 16 })] })] }),
        ],
      });
    }),
  ];

  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({
            text: bilingual
              ? 'JADUAL PEMATUHAN SPESIFIKASI TEKNIKAL / COMPLIANCE MATRIX'
              : 'TECHNICAL COMPLIANCE MATRIX',
            heading: HeadingLevel.HEADING_1,
            alignment: AlignmentType.CENTER,
          }),
          new Paragraph({
            alignment: AlignmentType.CENTER,
            spacing: { after: 200 },
            children: [
              new TextRun({ text: `${projectName}  ·  `, bold: true, size: 20 }),
              new TextRun({
                text: `${sum.totalClauses} Clauses | ${sum.mandatoryTotal} Mandatory (${(sum.mandatoryCoveragePct * 100).toFixed(1)}% covered) | ${sum.mandatoryRiskCount} Disqualification Risks`,
                size: 18,
              }),
            ],
          }),
          new Table({
            width: { size: 100, type: WidthType.PERCENTAGE },
            rows: tblRows,
          }),
        ],
      },
    ],
  });

  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const safeName = projectName.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 72) || 'S3T';
  a.href = url;
  a.download = `${safeName}_Compliance_Matrix.docx`;
  a.click();
  URL.revokeObjectURL(url);
}
