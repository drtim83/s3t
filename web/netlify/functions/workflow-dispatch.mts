import type { Config } from '@netlify/functions';
import { getEnv, json, verifyFirebaseUser } from '../lib/auth.mts';

export const config: Config = { path: '/api/workflow/dispatch' };

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DEFAULT_FROM_EMAIL = 'S3T Workflow <notifications@s3t.app>';

function isBlockedHostname(hostname: string): boolean {
  const h = hostname.trim().toLowerCase().replace(/^\[|\]$/g, '');
  if (!h) return true;
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal') || h.endsWith('.localhost')) {
    return true;
  }
  // IPv6 loopback / private / link-local
  if (h.includes(':')) {
    if (h === '::1' || h === '::' || h.startsWith('fc') || h.startsWith('fd') || h.startsWith('fe80')) {
      return true;
    }
    return true; // Reject raw IPv6 literals for SSRF safety
  }
  // IPv4 literals — block private, loopback, link-local, metadata, unspecified
  const ipv4Match = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h);
  if (ipv4Match) {
    const a = Number(ipv4Match[1]);
    const b = Number(ipv4Match[2]);
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a >= 224) return true;
  }
  return false;
}

export default async (req: Request): Promise<Response> => {
  const method = req.method.toUpperCase();
  if (method !== 'GET' && method !== 'POST') {
    return json({ ok: false, code: 'METHOD_NOT_ALLOWED', error: 'Method not allowed' }, 405);
  }

  const user = await verifyFirebaseUser(req);
  if (!user) {
    return json({ ok: false, code: 'AUTH_REQUIRED', error: 'Sign in required' }, 401);
  }

  const apiKey = getEnv('RESEND_API_KEY');
  const fromEmail = getEnv('WORKFLOW_FROM_EMAIL') || DEFAULT_FROM_EMAIL;

  if (method === 'GET') {
    return json({
      ok: true,
      emailConfigured: Boolean(apiKey),
      fromEmail,
      webhookProxyReady: true,
    });
  }

  let body: Record<string, unknown>;
  try {
    const parsed: unknown = await req.json();
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return json({ ok: false, code: 'INVALID_JSON', error: 'Expected JSON object body' }, 400);
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return json({ ok: false, code: 'INVALID_JSON', error: 'Invalid JSON body' }, 400);
  }

  const action = typeof body.action === 'string' ? body.action : '';

  if (action === 'webhook') {
    const rawUrl = typeof body.url === 'string' ? body.url.trim() : '';
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return json({ ok: false, code: 'INVALID_URL', error: 'Enter a valid https:// webhook URL' }, 400);
    }
    if (parsedUrl.protocol !== 'https:') {
      return json({ ok: false, code: 'HTTPS_REQUIRED', error: 'Webhook URL must use https://' }, 400);
    }
    if (isBlockedHostname(parsedUrl.hostname)) {
      return json({ ok: false, code: 'BLOCKED_HOST', error: 'Private or local webhook hosts are not allowed' }, 400);
    }

    try {
      const res = await fetch(parsedUrl.toString(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'S3T-Workflow/1.0',
        },
        body: JSON.stringify({
          source: 's3t-workflow',
          event: typeof body.event === 'string' ? body.event.slice(0, 120) : 'Test Webhook',
          projectName: typeof body.projectName === 'string' ? body.projectName.slice(0, 160) : 'S3T Project',
          triggeredBy: user.email,
          timestamp: new Date().toISOString(),
        }),
        signal: AbortSignal.timeout(8000),
      });
      return json({ ok: res.ok, status: res.status, statusText: res.statusText || '' });
    } catch {
      return json({ ok: false, code: 'WEBHOOK_FAILED', error: 'Webhook request timed out or failed to connect' }, 502);
    }
  }

  if (action === 'email') {
    const to = typeof body.to === 'string' ? body.to.trim() : '';
    if (!EMAIL_RE.test(to)) {
      return json({ ok: false, code: 'INVALID_EMAIL', error: 'Enter a valid recipient email address' }, 400);
    }
    if (!apiKey) {
      return json(
        {
          ok: false,
          code: 'EMAIL_NOT_CONFIGURED',
          error: 'RESEND_API_KEY is not configured in Netlify site environment variables.',
        },
        503
      );
    }

    const subject = (typeof body.subject === 'string' && body.subject.trim()
      ? body.subject.trim()
      : 'S3T Workflow Notification'
    ).slice(0, 200);
    const text = (typeof body.text === 'string' && body.text.trim()
      ? body.text.trim()
      : `This is a workflow notification sent from S3T by ${user.email ?? 'an S3T user'}.`
    ).slice(0, 5000);

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [to],
          subject,
          text,
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) {
        return json(
          { ok: false, code: 'EMAIL_PROVIDER_ERROR', error: `Email provider rejected request (HTTP ${res.status})` },
          502
        );
      }
      const data = (await res.json()) as { id?: string };
      return json({ ok: true, id: data.id ?? null });
    } catch {
      return json({ ok: false, code: 'EMAIL_FAILED', error: 'Failed to reach email delivery provider' }, 502);
    }
  }

  return json({ ok: false, code: 'INVALID_ACTION', error: 'Action must be "webhook" or "email"' }, 400);
};
