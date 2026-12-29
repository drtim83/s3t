import {
  chargeCredits,
  getEntitlement,
  getStripe,
  type Entitlement,
} from '../lib/billing.mts';
import { getEnv, json, verifyFirebaseUser } from '../lib/auth.mts';
import { creditsForUsage, estimateInputCredits } from '../lib/plans.mts';

interface RequestBody {
  text?: string;
  mode?: 'sow' | 'rfp' | 'rfp_response';
  referenceRfpText?: string;
}

type Provider = 'gemini' | 'openai';

interface ModelResult {
  parsed: unknown;
  inputTokens: number;
  outputTokens: number;
}

const MAX_DOC_CHARS = 60000;
const MODEL_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;
const VALID_MODES = new Set(['sow', 'rfp', 'rfp_response']);

function buildPrompt(text: string, mode: string, referenceRfpText: string): string {
  const refSection =
    mode === 'rfp_response' && referenceRfpText.trim()
      ? `\n\nREFERENCE CLIENT RFP (for coverageChecks):\n${referenceRfpText.slice(0, 12000)}`
      : '';

  return `You are an enterprise IT presales architect. Parse the following ${mode} document and return STRICT JSON matching this schema:
{
  "wbsItems": [{ "wbs_code": "1", "level": 1, "name": "...", "description": "...", "phase": "Phase 1", "effort_hours": 0, "status": "not_started" }],
  "raidItems": [{ "type": "Risk"|"Assumption"|"Issue"|"Dependency", "title": "...", "description": "...", "probability": 30, "cost_impact": 80000, "mitigation": "...", "include_in_sow": true }],
  "milestones": [{ "name": "...", "phase": "Milestone 1", "billing_month": 1, "percentage": 20, "deliverable": "..." }],
  "coverageChecks": [{ "requirement": "...", "covered": true, "matchedTerms": ["term1"] }]
}
Rules:
- Convert explicit man-days to hours (1 MD = 8 hours).
- Do NOT include section headings ending in ":" as RAID risks.
- Keep hyphenated words like "Go-Live" and "Sign-Off" intact in milestone names.
- Return valid JSON only (no markdown fences).

DOCUMENT (${mode}):
${text.slice(0, MAX_DOC_CHARS)}${refSection}`;
}

async function callGemini(apiKey: string, model: string, prompt: string): Promise<ModelResult | { httpStatus: number }> {
  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
      }),
    }
  );
  if (!res.ok) return { httpStatus: res.status };
  const data = (await res.json()) as {
    candidates?: { content?: { parts?: { text?: string }[] } }[];
    usageMetadata?: { promptTokenCount?: number; candidatesTokenCount?: number; thoughtsTokenCount?: number };
  };
  const raw = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
  return {
    parsed: JSON.parse(raw),
    inputTokens: data.usageMetadata?.promptTokenCount ?? 0,
    outputTokens: (data.usageMetadata?.candidatesTokenCount ?? 0) + (data.usageMetadata?.thoughtsTokenCount ?? 0),
  };
}

async function callOpenAI(apiKey: string, model: string, prompt: string): Promise<ModelResult | { httpStatus: number }> {
  const res = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'Return strict JSON only.' },
        { role: 'user', content: prompt },
      ],
    }),
  });
  if (!res.ok) return { httpStatus: res.status };
  const data = (await res.json()) as {
    choices?: { message?: { content?: string } }[];
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };
  const raw = data.choices?.[0]?.message?.content ?? '';
  return {
    parsed: JSON.parse(raw),
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

export default async (req: Request) => {
  if (req.method !== 'POST') return json({ ok: false, error: 'Method not allowed' }, 405);

  let parsed: unknown;
  try {
    parsed = await req.json();
  } catch {
    return json({ ok: false, code: 'INVALID_BODY', error: 'Invalid JSON body' }, 400);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return json({ ok: false, code: 'INVALID_BODY', error: 'Invalid JSON body' }, 400);
  }

  const body = parsed as RequestBody;

  // BYOK headers are read once and never logged or persisted.
  const byokKey = req.headers.get('x-user-ai-key')?.trim() ?? '';
  const byokProvider = (req.headers.get('x-user-ai-provider') ?? 'gemini').toLowerCase() as Provider;
  const byokModel = req.headers.get('x-user-ai-model')?.trim() ?? '';
  const useByok = byokKey.length > 0;

  const user = await verifyFirebaseUser(req);
  if (!user) {
    return json(
      {
        ok: false,
        code: 'AUTH_REQUIRED',
        message: useByok ? 'Sign in to use your own API key.' : 'Sign in to use managed AI.',
      },
      401
    );
  }

  if (typeof body.text !== 'string') {
    return json({ ok: false, code: 'INVALID_TEXT', error: 'Document text must be a string' }, 400);
  }
  const text = body.text.trim();
  if (text.length < 20) return json({ ok: false, error: 'Document text is too short' }, 400);

  if (body.mode !== undefined && (typeof body.mode !== 'string' || !VALID_MODES.has(body.mode))) {
    return json({ ok: false, code: 'INVALID_MODE', error: 'Mode must be sow, rfp, or rfp_response' }, 400);
  }
  const mode = body.mode ?? 'sow';

  if (body.referenceRfpText !== undefined && typeof body.referenceRfpText !== 'string') {
    return json({ ok: false, code: 'INVALID_REF', error: 'referenceRfpText must be a string' }, 400);
  }
  const referenceRfpText = body.referenceRfpText ?? '';

  if (useByok) {
    if (byokKey.length > 512) {
      return json({ ok: false, code: 'BAD_KEY', message: 'API key is too long.' }, 400);
    }
    if (byokProvider !== 'gemini' && byokProvider !== 'openai') {
      return json({ ok: false, code: 'BAD_PROVIDER', message: 'Provider must be gemini or openai.' }, 400);
    }
    if (byokModel && !MODEL_ID_PATTERN.test(byokModel)) {
      return json({ ok: false, code: 'BAD_MODEL', message: 'Invalid model id.' }, 400);
    }
  }

  let ent: Entitlement | null = null;

  if (getStripe()) {
    try {
      ent = await getEntitlement(user.uid);
    } catch {
      return json({ ok: false, code: 'BILLING_LOOKUP_FAILED', message: 'Could not verify your subscription. Try again.' }, 502);
    }
  }

  // ── Access rules ───────────────────────────────────────────────────────────
  // BYOK: unlocked on purchased Basic ($29.99/mo), or on Pro ($69.99/mo) when in credit overage (<= 0).
  // Managed AI (S3T's own key): strictly requires an active Pro plan with credits.
  if (useByok) {
    const byokAllowed = Boolean(ent && (ent.plan === 'basic' || (ent.plan === 'pro' && ent.creditsRemaining <= 0)));
    if (!byokAllowed) {
      const msg = ent?.plan === 'pro'
        ? 'Your Pro plan still has managed AI credits available. BYOK unlocks on Pro when your credits reach 0.'
        : 'Bring Your Own AI Key is available after purchasing Basic ($29.99/mo), or on Pro ($69.99/mo) once credits are exhausted.';
      return json({ ok: false, code: 'BYOK_NOT_ALLOWED', message: msg }, 402);
    }
  } else {
    if (!ent || ent.plan !== 'pro') {
      return json(
        { ok: false, code: 'PLAN_REQUIRED', message: 'Managed AI credits are included with the Pro plan. Subscribe to Basic ($29.99/mo) to use your own API key.' },
        402
      );
    }
  }

  // ── Resolve provider, key and model ────────────────────────────────────────
  let provider: Provider;
  let apiKey: string | undefined;
  let model: string;

  if (useByok) {
    provider = byokProvider;
    apiKey = byokKey;
    model = byokModel || (provider === 'openai' ? 'gpt-4o-mini' : 'gemini-helium');
  } else {
    const geminiKey = getEnv('GEMINI_API_KEY');
    const openaiKey = getEnv('OPENAI_API_KEY');
    if (geminiKey) {
      provider = 'gemini';
      apiKey = geminiKey;
      model = getEnv('S3T_MANAGED_MODEL') ?? 'gemini-helium';
    } else if (openaiKey) {
      provider = 'openai';
      apiKey = openaiKey;
      model = getEnv('S3T_MANAGED_OPENAI_MODEL') ?? 'gpt-4o-mini';
    } else {
      return json({ ok: true, mode: 'fallback', reason: 'no_api_key' });
    }

    const needed = Math.max(1, estimateInputCredits(model, Math.min(text.length, MAX_DOC_CHARS) + referenceRfpText.length));
    if (!ent || ent.creditsRemaining < needed) {
      return json(
        {
          ok: false,
          code: 'QUOTA_EXCEEDED',
          message: 'Not enough AI credits left this cycle. Buy a top-up pack, wait for your monthly reset, or connect your own API key (BYOK) in Plans & Billing.',
          creditsRemaining: ent?.creditsRemaining ?? 0,
          resetAt: ent?.periodEnd ?? null,
        },
        402
      );
    }
  }

  const prompt = buildPrompt(text, mode, referenceRfpText);

  try {
    const result = provider === 'gemini' ? await callGemini(apiKey!, model, prompt) : await callOpenAI(apiKey!, model, prompt);

    if ('httpStatus' in result) {
      const reason = `${provider}_http_${result.httpStatus}`;
      if (useByok && (result.httpStatus === 400 || result.httpStatus === 401 || result.httpStatus === 403)) {
        return json({ ok: false, code: 'BYOK_REJECTED', message: 'Your AI provider rejected the key or model. Check them in Billing & AI settings.', reason }, 400);
      }
      return json({ ok: true, mode: 'fallback', reason });
    }

    let creditsUsed = 0;
    if (!useByok && user && ent) {
      creditsUsed = creditsForUsage(model, result.inputTokens, result.outputTokens);
      await chargeCredits(user.uid, ent, creditsUsed);
    }

    return json({
      ok: true,
      mode: 'cloud',
      engine: provider,
      source: useByok ? 'byok' : 'managed',
      creditsUsed,
      data: result.parsed,
    });
  } catch {
    return json({ ok: true, mode: 'fallback', reason: 'cloud_error' });
  }
};

export const config = {
  path: '/api/parse-document',
};
