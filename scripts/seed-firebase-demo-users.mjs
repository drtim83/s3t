#!/usr/bin/env node
/**
 * Zero-dependency Firebase Auth demo user provisioner for S3T.
 *
 * Usage:
 *   node scripts/seed-firebase-demo-users.mjs
 *
 * Reads VITE_FIREBASE_API_KEY from process.env or web/.env (never hardcoded).
 * Optional: DEMO_PASSWORD (must be >= 8 characters; defaults to "Test1234!").
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '..');
const webEnvPath = path.join(repoRoot, 'web', '.env');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return {};
  const result = {};
  for (const rawLine of fs.readFileSync(filePath, 'utf8').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eqIdx = line.indexOf('=');
    if (eqIdx === -1) continue;
    const key = line.slice(0, eqIdx).trim();
    let val = line.slice(eqIdx + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    result[key] = val;
  }
  return result;
}

const fileEnv = loadEnvFile(webEnvPath);
const apiKey = (process.env.VITE_FIREBASE_API_KEY || fileEnv.VITE_FIREBASE_API_KEY || '').trim();
const password = (process.env.DEMO_PASSWORD || 'Test1234!').trim();

if (!apiKey) {
  console.error(
    'Error: VITE_FIREBASE_API_KEY is missing. Set it in your environment or in web/.env.'
  );
  process.exit(1);
}

if (password.length < 8) {
  console.error('Error: DEMO_PASSWORD must be at least 8 characters long.');
  process.exit(1);
}

const DEMO_ACCOUNTS = [
  { email: 'admin@s3t-demo.com', displayName: 'Admin Demo' },
  { email: 'user@s3t-demo.com', displayName: 'Pre Sales Architect Demo' },
  { email: 'approver@s3t-demo.com', displayName: 'Approver Demo' },
  { email: 'auditor@s3t-demo.com', displayName: 'Auditor Demo' },
  { email: 'demo@s3t-demo.com', displayName: 'Demo User' },
];

const endpoint = `https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=${encodeURIComponent(apiKey)}`;

let failures = 0;

for (const account of DEMO_ACCOUNTS) {
  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: account.email,
        password,
        displayName: account.displayName,
        returnSecureToken: false,
      }),
    });
    const body = await res.json().catch(() => ({}));

    if (res.ok) {
      console.log(`Created: ${account.email}`);
    } else if (body?.error?.message === 'EMAIL_EXISTS') {
      console.log(`Already exists: ${account.email}`);
    } else {
      failures += 1;
      const reason = body?.error?.message || `HTTP ${res.status}`;
      console.error(`Failed (${account.email}): ${reason}`);
    }
  } catch (err) {
    failures += 1;
    console.error(`Failed (${account.email}): ${err instanceof Error ? err.message : String(err)}`);
  }
}

if (failures > 0) {
  process.exit(1);
}

console.log('Done. All Firebase demo accounts are provisioned.');
