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
      wb.SheetNames.forEach((sheetName, idx) => {
        const meta = wb.Workbook?.Sheets?.[idx];
        if (meta && meta.Hidden) return;
        const ws = wb.Sheets[sheetName];
        if (!ws) return;
        const rawCsv = XLSX.utils.sheet_to_csv(ws, { blankrows: false });
        const cleanedLines = rawCsv
          .split('\n')
          .map(line =>
            line
              .replace(/#(VALUE|REF|NAME\?|DIV\/0|N\/A|NUM)!?/gi, '')
              .replace(/,+$/, '')
              .trimEnd()
          )
          .filter(line => line.replace(/,/g, '').trim().length > 0);
        if (cleanedLines.length > 0) {
          parts.push(`=== Sheet: ${sheetName} ===\n${cleanedLines.join('\n')}`);
        }
      });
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

function parseFlexibleDate(val: unknown, fallback: string): string {
  if (typeof val === 'number' && Number.isFinite(val) && val > 20000 && val < 90000) {
    // Excel serial date (days since 1899-12-30)
    const utcMs = Math.round((val - 25569) * 86400 * 1000);
    const d = new Date(utcMs);
    if (!Number.isNaN(d.getTime())) return d.toISOString().split('T')[0];
  }
  const s = String(val ?? '').trim();
  if (!s) return fallback;
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
  if (/^\d{4}-\d{2}$/.test(s)) return `${s}-01`;
  const dmy = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(s);
  if (dmy) {
    const [, dd, mm, yyyy] = dmy;
    return `${yyyy}-${mm.padStart(2, '0')}-${dd.padStart(2, '0')}`;
  }
  return fallback;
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

function inferCategoryFromSheet(sheetName: string): ExpenseItem['category'] {
  const s = sheetName.toLowerCase();
  if (/perisian|software|license|licence/.test(s)) return 'Software';
  if (/perkhidmatan|service|subcon|implement/.test(s)) return '3rd Party';
  if (/big data|cloud|analytics|infra|hosting/.test(s)) return 'Cloud';
  if (/hardware|server|perkakasan|storage|appliance/.test(s)) return '3rd Party';
  return 'Other';
}

function parseSheetBoQRows(
  rows2d: unknown[][],
  sheetName: string,
  today: string
): Omit<ExpenseItem, 'id' | 'project_id'>[] {
  // Scan first 21 rows to find the real column header row (skips title banners)
  let headerIdx = -1;
  let headers: string[] = [];
  for (let r = 0; r < Math.min(21, rows2d.length); r++) {
    const raw = (rows2d[r] ?? []).map(c => String(c ?? '').trim().toLowerCase());
    const hasDesc = raw.some(
      h =>
        /(description|perkara|item|service|product|deliverable|scope|spec)/.test(h) &&
        !/^(item\s*no\.?|bil\.?|no\.?|s\/n|#)$/.test(h)
    );
    const hasMoney = raw.some(h =>
      /(cost|sell|price|harga|jumlah|kos|amount|revenue|tcv|quoted|\by1\b|\byear\s*1\b|\btahun\s*1\b)/.test(h)
    );
    if (hasDesc && hasMoney) {
      headerIdx = r;
      headers = raw;
      break;
    }
  }
  if (headerIdx === -1) return [];

  // Match description (strictly skipping Item No / Bil columns)
  const descIdx = headers.findIndex(
    h =>
      /(description|perkara|service|product|deliverable|scope|spec)/.test(h) ||
      (/\bitem\b/.test(h) && !/no\.?$|#/.test(h))
  );
  if (descIdx === -1) return [];

  const catIdx = headers.findIndex(h => /(category|type|group|kategori)/.test(h));
  const qtyIdx = headers.findIndex(h => /(^qty$|quantity|kuantiti)/.test(h));
  const dateIdx = headers.findIndex(h => /(date|month|tarikh)/.test(h));
  const marginPctIdx = headers.findIndex(h => /(margin\s*%|margin\s*pct|margin\s*percent|markup)/.test(h));
  const yearCols = [1, 2, 3, 4, 5].map(y =>
    headers.findIndex(h => new RegExp(`(^|\\b)(y${y}|year\\s*${y}|tahun\\s*${y})(\\b|$)`, 'i').test(h))
  );
  const hasYearCols = yearCols.some(i => i !== -1);

  // Match cost FIRST (prefer specific phrases so "Cost Price" never collides with Sell)
  let costIdx = headers.findIndex(h =>
    /(unit\s*cost|cost\s*price|\bbuy\b|cogs|expense|\bkos\b)/.test(h)
  );
  if (costIdx === -1) {
    costIdx = headers.findIndex(h => /\bcost\b/.test(h));
  }

  // Match sell STRICTLY skipping costIdx
  let sellIdx = headers.findIndex(
    (h, i) =>
      i !== costIdx &&
      /(sell\s*price|\bsell\b|revenue|quoted|\btcv\b|jumlah|amount|total)/.test(h)
  );
  if (sellIdx === -1) {
    sellIdx = headers.findIndex(
      (h, i) => i !== costIdx && /(harga\s*seunit|unit\s*price|\bprice\b|harga)/.test(h)
    );
  }
  const unitPriceIdx = headers.findIndex(
    (h, i) => i !== costIdx && i !== sellIdx && /(harga\s*seunit|unit\s*price)/.test(h)
  );

  if (costIdx === -1 && sellIdx === -1 && !hasYearCols) return [];

  const fallbackCat = inferCategoryFromSheet(sheetName);
  const items: Omit<ExpenseItem, 'id' | 'project_id'>[] = [];

  for (let r = headerIdx + 1; r < rows2d.length; r++) {
    const row = rows2d[r] ?? [];
    const description = String(row[descIdx] ?? '').trim();
    if (!description) continue;
    // Skip unit sub-header rows like "(RM)" or summary/total/SST rows
    if (/^\(?\s*rm\s*\)?$/i.test(description)) continue;
    if (/^(total|grand total|subtotal|combined|jumlah|nilai\s+\d+%?\s+cukai)/i.test(description)) continue;

    const qtyRaw = qtyIdx !== -1 ? parseNumber(row[qtyIdx]) : 1;
    const qty = qtyRaw > 0 ? qtyRaw : 1;

    const yearlyCosts = hasYearCols
      ? yearCols.map(idx => (idx !== -1 ? Math.max(0, Math.round(parseNumber(row[idx]))) : 0))
      : undefined;
    const yearlySum = yearlyCosts ? yearlyCosts.reduce((s, v) => s + v, 0) : 0;

    const rawCost = costIdx !== -1 ? parseNumber(row[costIdx]) : 0;
    const rawSell = sellIdx !== -1 ? parseNumber(row[sellIdx]) : 0;
    const rawUnitPrice = unitPriceIdx !== -1 ? parseNumber(row[unitPriceIdx]) : 0;
    const rawMarginCell = marginPctIdx !== -1 ? row[marginPctIdx] : '';
    const hasMarginCell = rawMarginCell !== '' && rawMarginCell !== null && rawMarginCell !== undefined;
    const rawMarginPct = hasMarginCell ? parseNumber(rawMarginCell) : NaN;
    const scaledMargin =
      Number.isFinite(rawMarginPct) &&
      !String(rawMarginCell).includes('%') &&
      Math.abs(rawMarginPct) > 0 &&
      Math.abs(rawMarginPct) < 1
        ? rawMarginPct * 100
        : rawMarginPct;
    const marginPctNorm =
      Number.isFinite(scaledMargin) && scaledMargin > -200 && scaledMargin < 99
        ? scaledMargin
        : undefined;

    let cost = rawCost > 0 ? rawCost : yearlySum;
    let sell: number;

    if (costIdx === -1 && sellIdx !== -1) {
      sell = rawSell > 0 ? rawSell : rawUnitPrice > 0 ? rawUnitPrice * qty : 0;
      cost = sell > 0 ? Math.round(sell * (marginPctNorm !== undefined ? 1 - marginPctNorm / 100 : 0.8)) : 0;
    } else if (rawSell > 0) {
      sell = rawSell;
    } else if (cost > 0 && marginPctNorm !== undefined && marginPctNorm < 95) {
      sell = Math.round(cost / (1 - marginPctNorm / 100));
    } else {
      sell = cost > 0 ? Math.round(cost * 1.25) : 0;
    }

    if (cost <= 0 && sell <= 0) continue;

    const catRaw = catIdx !== -1 ? String(row[catIdx] ?? '').trim() : '';
    const category = catRaw ? mapBoQCategory(catRaw) : fallbackCat;

    const date = dateIdx !== -1 ? parseFlexibleDate(row[dateIdx], today) : today;
    const derivedMarginPct = marginPctNorm !== undefined
      ? Number(marginPctNorm.toFixed(1))
      : (sell > 0 ? Number((((sell - cost) / sell) * 100).toFixed(1)) : 20);

    // Trim trailing zero years so Procurement page auto-sizes to project years cleanly
    let trimmedYears: number[] | undefined;
    if (yearlyCosts && yearlySum > 0) {
      let lastNonZero = yearlyCosts.length - 1;
      while (lastNonZero > 0 && yearlyCosts[lastNonZero] === 0) lastNonZero--;
      trimmedYears = yearlyCosts.slice(0, lastNonZero + 1);
    }

    items.push({
      description,
      category,
      cost: Math.round(cost),
      sell: Math.round(sell),
      date,
      margin_pct: derivedMarginPct,
      ...(trimmedYears ? { yearly_costs: trimmedYears } : {}),
    });
  }

  return items;
}

export async function parseBoQSpreadsheet(
  file: File
): Promise<Omit<ExpenseItem, 'id' | 'project_id'>[]> {
  const XLSX = await import('xlsx');
  const buf = await file.arrayBuffer();
  const wb = XLSX.read(buf, { type: 'array' });
  const today = new Date().toISOString().split('T')[0];

  const isSummarySheet = (name: string) =>
    /(ringkasan|summary|jadual\s+pembayaran|payment\s+schedule)/i.test(name);

  const visibleSheets = wb.SheetNames.filter((_, idx) => !wb.Workbook?.Sheets?.[idx]?.Hidden);
  const detailSheets = visibleSheets.filter(n => !isSummarySheet(n));
  const summarySheets = visibleSheets.filter(n => isSummarySheet(n));

  const detailItems: Omit<ExpenseItem, 'id' | 'project_id'>[] = [];
  for (const name of detailSheets) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows2d = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    detailItems.push(...parseSheetBoQRows(rows2d, name, today));
  }
  if (detailItems.length > 0) return detailItems;

  const summaryItems: Omit<ExpenseItem, 'id' | 'project_id'>[] = [];
  for (const name of summarySheets) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const rows2d = XLSX.utils.sheet_to_json<unknown[]>(ws, { header: 1, defval: '' });
    summaryItems.push(...parseSheetBoQRows(rows2d, name, today));
  }
  return summaryItems;
}
