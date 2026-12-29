// S3T — Binary & Large Extracted-Text Storage (IndexedDB)
// Keeps localStorage lean (<200 KB) by storing raw Blobs and large (>40 KB)
// extracted document texts in IndexedDB, keyed by id with a projectId index.
// Designed behind a clean interface so Firebase Cloud Storage can layer in later.

export const INLINE_TEXT_LIMIT = 40_000;
export const TEXT_PREVIEW_LIMIT = 4_000;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB

const DB_NAME = 's3t-file-blobs-v1';
const STORE_NAME = 'blobs';
const DB_VERSION = 1;

export interface FileBlobRecord {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  size: number;
  blob?: Blob;
  text?: string;
  updatedAt: string;
}

export interface SaveFileBlobInput {
  id: string;
  projectId: string;
  name: string;
  mimeType: string;
  size: number;
  blob?: Blob;
  text?: string;
}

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
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by_project', 'projectId', { unique: false });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('Failed to open file blob database'));
  });
}

export async function saveFileBlob(input: SaveFileBlobInput): Promise<boolean> {
  try {
    const db = await openDb();
    const record: FileBlobRecord = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to save file blob'));
    });
    return true;
  } catch {
    return false;
  }
}

export async function getFileBlob(
  id: string
): Promise<{ blob?: Blob; text?: string; name?: string; mimeType?: string } | null> {
  if (!id) return null;
  try {
    const db = await openDb();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).get(id);
      req.onsuccess = () => {
        const rec = req.result as FileBlobRecord | undefined;
        if (!rec) {
          resolve(null);
          return;
        }
        resolve({
          blob: rec.blob,
          text: rec.text,
          name: rec.name,
          mimeType: rec.mimeType,
        });
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read file blob'));
    });
  } catch {
    return null;
  }
}

export async function deleteFileBlob(id: string): Promise<void> {
  if (!id) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete file blob'));
    });
  } catch {
    // Best-effort cleanup
  }
}

export async function deleteProjectFileBlobs(projectId: string): Promise<void> {
  if (!projectId) return;
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const index = store.index('by_project');
      const req = index.getAllKeys(IDBKeyRange.only(projectId));
      req.onsuccess = () => {
        const keys = req.result ?? [];
        for (const key of keys) {
          store.delete(key);
        }
      };
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to delete project blobs'));
    });
  } catch {
    // Best-effort cleanup
  }
}

export async function clearAllFileBlobs(): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error('Failed to clear file blobs'));
    });
  } catch {
    // Best-effort cleanup
  }
}

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = dataUrl.slice(0, commaIdx);
    const body = dataUrl.slice(commaIdx + 1);
    const mimeMatch = /^data:([^;,]+)/i.exec(header);
    const mimeType = mimeMatch?.[1] || 'application/octet-stream';
    if (/;base64/i.test(header)) {
      const bin = atob(body);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
      }
      return new Blob([bytes], { type: mimeType });
    }
    return new Blob([decodeURIComponent(body)], { type: mimeType });
  } catch {
    return null;
  }
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
