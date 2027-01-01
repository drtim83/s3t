import type { Config } from '@netlify/functions';
import { getDeployStore, getStore } from '@netlify/blobs';
import { getEnv, json, verifyFirebaseUser } from '../lib/auth.mts';

export const config: Config = { path: '/api/files' };

const STORE_NAME = 's3t-project-files';
const STORE_REGION = 'ap-southeast-1';
const MAX_CLOUD_BYTES = 5_500_000; // ~5.5 MB (Netlify Functions payload limit headroom)
const PROJECT_ID_RE = /^[A-Za-z0-9_-]{1,120}$/;
const FILE_ID_RE = /^[A-Za-z0-9_.-]{1,120}$/;

function getFileStore() {
  const ctx = getEnv('CONTEXT');
  if (ctx && ctx !== 'production') {
    return getDeployStore({ name: STORE_NAME, consistency: 'strong' });
  }
  return getStore({
    name: STORE_NAME,
    region: STORE_REGION,
    consistency: 'strong',
  });
}

function userProjectPrefix(uid: string, projectId: string): string {
  return `u/${uid}/${projectId}/`;
}

export default async (req: Request): Promise<Response> => {
  const method = req.method.toUpperCase();
  if (method !== 'GET' && method !== 'PUT' && method !== 'DELETE') {
    return json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed' }, 405);
  }

  const user = await verifyFirebaseUser(req);
  if (!user) {
    return json({ ok: false, code: 'AUTH_REQUIRED', error: 'Sign in required' }, 401);
  }

  const url = new URL(req.url);
  const projectId = (url.searchParams.get('projectId') ?? '').trim();
  const id = (url.searchParams.get('id') ?? '').trim();
  const deleteAll = url.searchParams.get('all') === '1';

  if (!PROJECT_ID_RE.test(projectId)) {
    return json({ ok: false, code: 'INVALID_PROJECT_ID', error: 'Invalid or missing projectId' }, 400);
  }

  const needsFileId = !(method === 'DELETE' && deleteAll);
  if (needsFileId && !FILE_ID_RE.test(id)) {
    return json({ ok: false, code: 'INVALID_FILE_ID', error: 'Invalid or missing file id' }, 400);
  }

  const prefix = userProjectPrefix(user.uid, projectId);
  const key = `${prefix}${id}`;

  try {
    const store = getFileStore();

    if (method === 'PUT') {
      const contentLenHeader = Number(req.headers.get('content-length') ?? '0');
      if (Number.isFinite(contentLenHeader) && contentLenHeader > MAX_CLOUD_BYTES) {
        return json({ ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'File exceeds 5.5 MB cloud sync limit' }, 413);
      }

      const buf = await req.arrayBuffer();
      if (buf.byteLength === 0) {
        return json({ ok: false, code: 'EMPTY_BODY', error: 'File body is empty' }, 400);
      }
      if (buf.byteLength > MAX_CLOUD_BYTES) {
        return json({ ok: false, code: 'PAYLOAD_TOO_LARGE', error: 'File exceeds 5.5 MB cloud sync limit' }, 413);
      }

      const rawName = req.headers.get('x-s3t-file-name') ?? id;
      let decodedName = id;
      try {
        decodedName = decodeURIComponent(rawName).slice(0, 240);
      } catch {
        decodedName = rawName.slice(0, 240);
      }
      const mimeType = (req.headers.get('content-type') ?? 'application/octet-stream').slice(0, 120);
      const kind = req.headers.get('x-s3t-kind') === 'txt' ? 'txt' : 'bin';

      await store.set(key, buf, {
        metadata: {
          name: decodedName,
          mimeType,
          kind,
          projectId,
          uid: user.uid,
          updatedAt: new Date().toISOString(),
        },
      });

      return json({ ok: true, id, size: buf.byteLength });
    }

    if (method === 'GET') {
      const entry = await store.getWithMetadata(key, { type: 'arrayBuffer', consistency: 'strong' });
      if (entry === null) {
        return json({ ok: false, code: 'NOT_FOUND', error: 'File not found' }, 404);
      }
      const meta = (entry.metadata ?? {}) as Record<string, unknown>;
      const mimeType = typeof meta.mimeType === 'string' && meta.mimeType ? meta.mimeType : 'application/octet-stream';
      const name = typeof meta.name === 'string' && meta.name ? meta.name : id;
      const kind = meta.kind === 'txt' ? 'txt' : 'bin';

      return new Response(entry.data, {
        status: 200,
        headers: {
          'Content-Type': mimeType,
          'X-S3T-File-Name': encodeURIComponent(name),
          'X-S3T-Kind': kind,
          'Cache-Control': 'private, no-store',
        },
      });
    }

    // DELETE
    if (deleteAll) {
      const { blobs } = await store.list({ prefix });
      let deleted = 0;
      for (const b of blobs) {
        await store.delete(b.key);
        deleted++;
      }
      return json({ ok: true, deleted });
    }

    await store.delete(key);
    return json({ ok: true, deleted: 1 });
  } catch (err) {
    console.error('files function error:', err instanceof Error ? err.message : 'unknown error');
    return json({ ok: false, code: 'STORAGE_ERROR', error: 'Cloud file storage operation failed' }, 500);
  }
};
