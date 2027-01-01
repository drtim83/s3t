// S3T — Binary & Large Extracted-Text Storage (IndexedDB + Netlify Blobs Cloud Sync)
// Keeps localStorage lean (<200 KB) by storing raw Blobs and large (>40 KB)
// extracted document texts in IndexedDB, keyed by id with a projectId index.
// For signed-in Firebase users (never in Demo Mode), files <= 5 MB are also
// synced privately to /api/files (user-scoped Netlify Blobs in ap-southeast-1).

import { auth, isFirebaseConfigured } from './firebase';
import { useAuthStore } from '../store';

export const INLINE_TEXT_LIMIT = 40_000;
export const TEXT_PREVIEW_LIMIT = 4_000;
export const MAX_ATTACHMENT_BYTES = 25 * 1024 * 1024; // 25 MB
export const CLOUD_BLOB_MAX_BYTES = 5 * 1024 * 1024; // 5 MB cloud sync cap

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

async function getSignedInToken(): Promise<string | null> {
  try {
    if (useAuthStore.getState().isDemoMode) return null;
    if (!isFirebaseConfigured || !auth?.currentUser) return null;
    return await auth.currentUser.getIdToken();
  } catch {
    return null;
  }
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

async function putLocalRecord(record: FileBlobRecord): Promise<boolean> {
  try {
    const db = await openDb();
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

export async function saveFileBlob(input: SaveFileBlobInput): Promise<boolean> {
  const record: FileBlobRecord = {
    ...input,
    updatedAt: new Date().toISOString(),
  };
  const savedLocal = await putLocalRecord(record);

  // Best-effort cloud sync for signed-in users (0 network calls in Demo Mode)
  try {
    const isTextOnly = input.text !== undefined && !input.blob;
    const bodyBlob = isTextOnly
      ? new Blob([input.text!], { type: input.mimeType || 'text/plain;charset=utf-8' })
      : input.blob;
    if (bodyBlob && bodyBlob.size > 0 && bodyBlob.size <= CLOUD_BLOB_MAX_BYTES) {
      const token = await getSignedInToken();
      if (token && input.projectId && input.id) {
        const qs = new URLSearchParams({ projectId: input.projectId, id: input.id });
        void fetch(`/api/files?${qs.toString()}`, {
          method: 'PUT',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': input.mimeType || (isTextOnly ? 'text/plain;charset=utf-8' : 'application/octet-stream'),
            'X-S3T-File-Name': encodeURIComponent(input.name || input.id),
            'X-S3T-Kind': isTextOnly ? 'txt' : 'bin',
          },
          body: bodyBlob,
        }).catch(() => {
          // Offline or storage unavailable; local IndexedDB copy remains intact
        });
      }
    }
  } catch {
    // Non-fatal cloud sync error
  }

  return savedLocal;
}

export async function getFileBlob(
  id: string,
  projectId?: string
): Promise<{ blob?: Blob; text?: string; name?: string; mimeType?: string } | null> {
  if (!id) return null;
  try {
    const db = await openDb();
    const local = await new Promise<{ blob?: Blob; text?: string; name?: string; mimeType?: string } | null>(
      (resolve, reject) => {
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
      }
    );
    if (local) return local;
  } catch {
    // Fall through to cloud check if signed in
  }

  // Cloud fallback when missing locally and signed in (0 network calls in Demo Mode)
  if (!projectId) return null;
  try {
    const token = await getSignedInToken();
    if (!token) return null;
    const qs = new URLSearchParams({ projectId, id });
    const res = await fetch(`/api/files?${qs.toString()}`, {
      method: 'GET',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return null;
    const mimeType = res.headers.get('content-type') || 'application/octet-stream';
    const rawName = res.headers.get('x-s3t-file-name') || id;
    let name = id;
    try {
      name = decodeURIComponent(rawName);
    } catch {
      name = rawName;
    }
    const kind = res.headers.get('x-s3t-kind') === 'txt' ? 'txt' : 'bin';
    if (kind === 'txt') {
      const text = await res.text();
      void putLocalRecord({
        id,
        projectId,
        name,
        mimeType,
        size: text.length,
        text,
        updatedAt: new Date().toISOString(),
      });
      return { text, name, mimeType };
    }
    const blob = await res.blob();
    void putLocalRecord({
      id,
      projectId,
      name,
      mimeType,
      size: blob.size,
      blob,
      updatedAt: new Date().toISOString(),
    });
    return { blob, name, mimeType };
  } catch {
    return null;
  }
}

export async function deleteFileBlob(id: string, projectId?: string): Promise<void> {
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

  if (!projectId) return;
  try {
    const token = await getSignedInToken();
    if (!token) return;
    const qs = new URLSearchParams({ projectId, id });
    void fetch(`/api/files?${qs.toString()}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {
      // Best-effort cloud cleanup
    });
  } catch {
    // Best-effort cloud cleanup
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

  try {
    const token = await getSignedInToken();
    if (!token) return;
    const qs = new URLSearchParams({ projectId, all: '1' });
    void fetch(`/api/files?${qs.toString()}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    }).catch(() => {
      // Best-effort cloud cleanup
    });
  } catch {
    // Best-effort cloud cleanup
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
