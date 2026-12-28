import type { ExpenseItem } from './calculations';

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(Number(code)));
}

function normalizeText(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function extractDocumentText(file: File): Promise<string> {
  const lower = file.name.toLowerCase();

  try {
    if (lower.endsWith('.txt') || lower.endsWith('.md') || lower.endsWith('.csv') || lower.endsWith('.json')) {
      return normalizeText(await file.text());
    }

    if (lower.endsWith('.docx')) {
      const JSZip = (await import('jszip')).default;
      const buf = await file.arrayBuffer();
      const zip = await JSZip.loadAsync(buf);
      const docXmlFile = zip.file('word/document.xml');
      if (!docXmlFile) {
        return `[Unable to locate word/document.xml inside ${file.name}. Paste the document text in AI Parser if needed.]`;
      }
      const xml = await docXmlFile.async('text');
      const withBreaks = xml
        .replace(/<\/w:p>/g, '\n')
        .replace(/<w:br\s*\/>/g, '\n')
        .replace(/<w:tab\s*\/>/g, '\t')
        .replace(/<\/w:tc>/g, ' | ')
        .replace(/<\/w:tr>/g, '\n');
      const stripped = withBreaks.replace(/<[^>]+>/g, '');
      const decoded = decodeXmlEntities(stripped);
      return normalizeText(decoded) || `[No extractable text found in ${file.name}.]`;
    }

    if (lower.endsWith('.xlsx') || lower.endsWith('.xls')) {
      const XLSX = await import('xlsx');
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf, { type: 'array' });
      const parts: string[] = [];
      for (const sheetName of wb.SheetNames) {
        const ws = wb.Sheets[sheetName];
        if (!ws) continue;
        const csv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
        if (csv.trim()) {
          parts.push(`=== Sheet: ${sheetName} ===\n${csv.trim()}`);
        }
      }
      return normalizeText(parts.join('\n\n')) || `[No tabular rows found in ${file.name}.]`;
    }

    if (lower.endsWith('.pdf')) {
      const pdfjsLib = await import('pdfjs-dist');
      const workerMod = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
      pdfjsLib.GlobalWorkerOptions.workerSrc = workerMod.default;
      const buf = await file.arrayBuffer();
      const loadingTask = pdfjsLib.getDocument({ data: buf });
      const pdf = await loadingTask.promise;
      const maxPages = Math.min(pdf.numPages, 60);
      const pages: string[] = [];
      for (let p = 1; p <= maxPages; p++) {
        const page = await pdf.getPage(p);
        const content = await page.getTextContent();
        const strings = content.items
          .map(item => ('str' in item ? String(item.str) : ''))
          .filter(Boolean);
        if (strings.length > 0) {
          pages.push(`--- Page ${p} ---\n${strings.join(' ')}`);
        }
      }
      const combined = normalizeText(pages.join('\n\n'));
      return combined || `[No selectable text found in ${file.name} (it may be a scanned/image PDF).]`;
    }

    // Fallback: attempt UTF-8 read
    const fallback = normalizeText(await file.text());
    return fallback || `[Unsupported file type for automatic extraction: ${file.name}.]`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Extraction error';
    return `[Could not automatically extract text from ${file.name}: ${msg}. You can preview/edit or paste text directly in the AI Parser.]`;
  }
}

function mapBoQCategory(raw: string): ExpenseItem['category'] {
  const s = raw.toLowerCase();
  if (s.includes('cloud') || s.includes('aws') || s.includes('azure') || s.includes('gcp') || s.includes('infra') || s.includes('gpu') || s.includes('hosting')) {
    return 'Cloud';
  }
  if (s.includes('soft') || s.includes('licen') || s.includes('saas') || s.includes('subscri') || s.includes('tool')) {
    return 'Software';
  }
  if (s.includes('3rd') || s.includes('third') || s.includes('audit') || s.includes('vendor') || s.includes('subcon') || s.includes('partner') || s.includes('pen')) {
    return '3rd Party';
  }
  return 'Other';
}

function parseNumber(val: unknown): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string') {
    const cleaned = val.replace(/[^0-9.-]/g, '');
    const num = parseFloat(cleaned);
    return Number.isFinite(num) ? num : 0;
  }
  return 0;
}

export async function parseBoQSpreadsheet(
  file: File
): Promise<Omit<ExpenseItem, 'id' | 'project_id'>[]> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) return [];
  const ws = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '' });

  const today = new Date().toISOString().split('T')[0];
  const items: Omit<ExpenseItem, 'id' | 'project_id'>[] = [];

  for (const row of rows) {
    const entries = Object.entries(row).map(([k, v]) => [k.trim().toLowerCase(), v] as const);
    const findVal = (patterns: string[]) =>
      entries.find(([k]) => patterns.some(p => k.includes(p)))?.[1];

    const descRaw = findVal(['description', 'item', 'name', 'service', 'product', 'deliverable']);
    const description = String(descRaw ?? '').trim();
    if (!description) continue;
    // Skip summary/total rows
    if (/^(total|grand total|subtotal|combined)/i.test(description)) continue;

    const catRaw = String(findVal(['category', 'type', 'group']) ?? 'Other');
    const costRaw = findVal(['cost', 'unit cost', 'buy', 'cogs', 'expense']);
    const sellRaw = findVal(['sell', 'price', 'revenue', 'quoted', 'amount', 'tcv']);

    const cost = parseNumber(costRaw);
    const explicitSell = parseNumber(sellRaw);
    const sell = explicitSell > 0 ? explicitSell : Math.round(cost * 1.25);

    if (cost <= 0 && sell <= 0) continue;

    const dateRaw = String(findVal(['date', 'month']) ?? '').trim();
    const date = /^\d{4}-\d{2}-\d{2}$/.test(dateRaw) ? dateRaw : today;

    items.push({
      description,
      category: mapBoQCategory(catRaw),
      cost: Math.round(cost),
      sell: Math.round(sell),
      date,
    });
  }

  return items;
}
