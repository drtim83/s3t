import { createRemoteJWKSet, jwtVerify } from 'jose';

export interface VerifiedUser {
  uid: string;
  email: string | null;
}

const JWKS = createRemoteJWKSet(
  new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com')
);

export function getEnv(key: string): string | undefined {
  const netlifyGlobal = globalThis as { Netlify?: { env?: { get?: (k: string) => string | undefined } } };
  const fromNetlify = netlifyGlobal.Netlify?.env?.get?.(key);
  if (fromNetlify) return fromNetlify;
  if (typeof process !== 'undefined' && process.env?.[key]) return process.env[key];
  return undefined;
}

export function isBillingEnforced(): boolean {
  return getEnv('BILLING_ENFORCED') === 'true';
}

/**
 * Verifies a Firebase Auth ID token (no Admin SDK / service account needed).
 * Returns null when the header is missing or the token is invalid.
 */
export async function verifyFirebaseUser(req: Request): Promise<VerifiedUser | null> {
  const header = req.headers.get('authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(header);
  if (!match) return null;

  const projectId = getEnv('FIREBASE_PROJECT_ID') ?? getEnv('VITE_FIREBASE_PROJECT_ID');
  if (!projectId) return null;

  try {
    const { payload } = await jwtVerify(match[1], JWKS, {
      issuer: `https://securetoken.google.com/${projectId}`,
      audience: projectId,
    });
    if (!payload.sub) return null;
    return {
      uid: payload.sub,
      email: typeof payload.email === 'string' ? payload.email : null,
    };
  } catch {
    return null;
  }
}

export function json(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}
