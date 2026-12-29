// S3T — BYO Cloud Icon Pack Storage (IndexedDB)
// Keeps localStorage completely clean while letting customers upload their own
// AWS / Azure / GCP / Huawei / Databricks / Fortinet SVG/PNG/.zip/.mxlibrary packs.
import JSZip from 'jszip';
import type { ArchNode, CustomIconAsset } from './architecture';

const DB_NAME = 's3t-icon-packs-v1';
const STORE_NAME = 'icons';
const DB_VERSION = 1;
const MAX_ICONS_PER_IMPORT = 200;
const MAX_SINGLE_ICON_BYTES = 256 * 1024; // 256 KB

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open icon pack database'));
  });
}

export async function listCustomIcons(): Promise<CustomIconAsset[]> {
  try {
    const db = await openDb();
    return await new Promise<CustomIconAsset[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as CustomIconAsset[]) ?? [];
        items.sort((a, b) => a.name.localeCompare(b.name));
        resolve(items);
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to list custom icons'));
    });
  } catch {
    return [];
  }
}

export async function saveCustomIcons(icons: CustomIconAsset[]): Promise<void> {
  if (icons.length === 0) return;
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    icons.forEach(icon => store.put(icon));
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to save custom icons'));
  });
}

export async function deleteCustomIcon(id: string): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to delete custom icon'));
  });
}

export async function clearCustomIcons(): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    tx.objectStore(STORE_NAME).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('Failed to clear custom icons'));
  });
}

function makeIconId(): string {
  const rand = typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID().slice(0, 8)
    : Math.random().toString(36).slice(2, 10);
  return `icon-${rand}`;
}

function normalizeNameAndTags(filename: string): { name: string; tags: string[] } {
  const base = filename.split('/').pop() ?? filename;
  const withoutExt = base.replace(/\.(svg|png)$/i, '');
  const clean = withoutExt
    .replace(/^(arch_|res_|icon_|aws_|azure_|gcp_)+/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const tags = Array.from(
    new Set(
      clean
        .toLowerCase()
        .split(/[^a-z0-9]+/)
        .filter(t => t.length >= 2)
    )
  );
  return { name: clean || base, tags };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function bytesToDataUrl(bytes: Uint8Array, ext: string): string {
  const mime = ext === 'svg' ? 'image/svg+xml' : 'image/png';
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

export async function parseIconPackFiles(
  files: FileList | File[]
): Promise<{ icons: CustomIconAsset[]; skipped: number }> {
  const list = Array.from(files);
  const icons: CustomIconAsset[] = [];
  let skipped = 0;
  const now = new Date().toISOString();

  for (const file of list) {
    if (icons.length >= MAX_ICONS_PER_IMPORT) {
      skipped++;
      continue;
    }
    const lower = file.name.toLowerCase();

    if (lower.endsWith('.zip')) {
      const packName = file.name.replace(/\.zip$/i, '');
      const zip = await JSZip.loadAsync(await file.arrayBuffer());
      const entries = Object.values(zip.files).filter(f => !f.dir && !f.name.includes('__MACOSX'));
      for (const entry of entries) {
        if (icons.length >= MAX_ICONS_PER_IMPORT) {
          skipped++;
          continue;
        }
        const entryLower = entry.name.toLowerCase();
        if (!entryLower.endsWith('.svg') && !entryLower.endsWith('.png')) continue;
        const bytes = await entry.async('uint8array');
        if (bytes.byteLength === 0 || bytes.byteLength > MAX_SINGLE_ICON_BYTES) {
          skipped++;
          continue;
        }
        const ext = entryLower.endsWith('.svg') ? 'svg' : 'png';
        const { name, tags } = normalizeNameAndTags(entry.name);
        icons.push({
          id: makeIconId(),
          name,
          packName,
          mimeType: ext === 'svg' ? 'image/svg+xml' : 'image/png',
          dataUrl: bytesToDataUrl(bytes, ext),
          tags,
          uploaded_at: now,
        });
      }
      continue;
    }

    if (lower.endsWith('.mxlibrary') || lower.endsWith('.xml')) {
      const text = await file.text();
      const packName = file.name.replace(/\.(mxlibrary|xml)$/i, '');
      const match = text.match(/<mxlibrary>([\s\S]*?)<\/mxlibrary>/i);
      const rawJson = match ? match[1] : text;
      try {
        const arr = JSON.parse(rawJson) as unknown;
        if (Array.isArray(arr)) {
          for (const item of arr) {
            if (icons.length >= MAX_ICONS_PER_IMPORT) {
              skipped++;
              continue;
            }
            if (!item || typeof item !== 'object') continue;
            const entry = item as Record<string, unknown>;
            const data = typeof entry.data === 'string' ? entry.data : '';
            if (!data.startsWith('data:image/')) {
              skipped++;
              continue;
            }
            const title = typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : 'Custom Icon';
            const { name, tags } = normalizeNameAndTags(title);
            const mimeType = data.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png';
            icons.push({
              id: makeIconId(),
              name,
              packName,
              mimeType,
              dataUrl: data,
              tags,
              uploaded_at: now,
            });
          }
        }
      } catch {
        skipped++;
      }
      continue;
    }

    if (lower.endsWith('.svg') || lower.endsWith('.png')) {
      if (file.size === 0 || file.size > MAX_SINGLE_ICON_BYTES) {
        skipped++;
        continue;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const ext = lower.endsWith('.svg') ? 'svg' : 'png';
      const { name, tags } = normalizeNameAndTags(file.name);
      icons.push({
        id: makeIconId(),
        name,
        packName: 'Custom Uploads',
        mimeType: ext === 'svg' ? 'image/svg+xml' : 'image/png',
        dataUrl: bytesToDataUrl(bytes, ext),
        tags,
        uploaded_at: now,
      });
      continue;
    }

    skipped++;
  }

  return { icons, skipped };
}

export function autoMatchCustomIcons(nodes: ArchNode[], icons: CustomIconAsset[]): Record<string, string> {
  const matches: Record<string, string> = {};
  if (icons.length === 0) return matches;

  for (const node of nodes) {
    const haystack = `${node.label} ${node.subtitle ?? ''} ${node.category}`.toLowerCase();
    const nodeTokens = new Set(haystack.split(/[^a-z0-9]+/).filter(t => t.length >= 2));

    let bestIcon: CustomIconAsset | null = null;
    let bestScore = 0;

    for (const icon of icons) {
      let score = 0;
      for (const tag of icon.tags) {
        if (nodeTokens.has(tag)) score += tag.length >= 4 ? 3 : 2;
        else if (tag.length >= 4 && haystack.includes(tag)) score += 1;
      }
      if (score > bestScore) {
        bestScore = score;
        bestIcon = icon;
      }
    }

    if (bestIcon && bestScore >= 2) {
      matches[node.id] = bestIcon.id;
    }
  }

  return matches;
}
