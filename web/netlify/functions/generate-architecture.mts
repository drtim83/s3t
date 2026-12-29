import {
  chargeCredits,
  getEntitlement,
  getStripe,
  type Entitlement,
} from '../lib/billing.mts';
import { getEnv, json, verifyFirebaseUser } from '../lib/auth.mts';
import { creditsForUsage, estimateInputCredits } from '../lib/plans.mts';

interface RequestBody {
  projectName?: string;
  description?: string;
  rfpText?: string;
  wbsNames?: string[];
  boqNames?: string[];
  provider?: string;
}

type Provider = 'gemini' | 'openai';

interface ModelResult {
  parsed: unknown;
  inputTokens: number;
  outputTokens: number;
}

const MAX_CONTEXT_CHARS = 45000;
const MODEL_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;
const ALLOWED_PROVIDERS = new Set(['aws', 'azure', 'gcp', 'hybrid', 'on-prem', 'neutral']);

function buildPrompt(body: RequestBody): string {
  const providerHint = body.provider && ALLOWED_PROVIDERS.has(body.provider) ? body.provider : 'auto-detect';
  const wbs = Array.isArray(body.wbsNames) ? body.wbsNames.filter(x => typeof x === 'string').slice(0, 40).join('; ') : '';
  const boq = Array.isArray(body.boqNames) ? body.boqNames.filter(x => typeof x === 'string').slice(0, 40).join('; ') : '';
  const rfp = (body.rfpText ?? '').slice(0, MAX_CONTEXT_CHARS);

  return `You are a Principal Enterprise Solution Architect. Generate a clean, realistic cloud/hybrid Solution Architecture Diagram model grounded in the project context below.

Return STRICT JSON ONLY (no markdown fences) matching:
{
  "title": "Concise diagram title",
  "summary": "1-2 sentence executive architecture summary",
  "provider": "aws" | "azure" | "gcp" | "hybrid" | "on-prem" | "neutral",
  "direction": "LR",
  "nodes": [
    {
      "id": "snake_case_unique_id",
      "label": "Short service name (max 28 chars)",
      "subtitle": "Specific tech / SLA detail (max 34 chars)",
      "zone": "users" | "edge_security" | "app_compute" | "data_ai" | "integration" | "ops_governance",
      "category": "users" | "waf_gateway" | "network" | "compute" | "container" | "serverless" | "database" | "data_warehouse" | "storage" | "streaming" | "ai_ml" | "identity" | "monitoring" | "integration" | "external",
      "notes": "Brief justification or sizing note"
    }
  ],
  "edges": [
    {
      "id": "e1",
      "source": "<node id>",
      "target": "<node id>",
      "label": "Short action (max 16 chars)",
      "protocol": "HTTPS | TLS 1.3 | gRPC | SQL | CDC | REST | Parquet | Queue",
      "style": "solid" | "dashed"
    }
  ]
}

Rules:
- Produce 8 to 14 well-chosen nodes spread across the relevant zones.
- Include Security (edge_security or identity) and Observability/Governance (ops_governance).
- Every edge source/target MUST reference a valid node id.
- Use dashed style for IAM, encryption, telemetry, and async event flows.
- Preferred cloud provider hint: ${providerHint}.

PROJECT NAME: ${(body.projectName ?? '').slice(0, 120)}
DESCRIPTION: ${(body.description ?? '').slice(0, 600)}
WBS DELIVERABLES: ${wbs}
PROCUREMENT / BOQ ITEMS: ${boq}
RFP / SOW CONTEXT:
${rfp}`;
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

  if (body.projectName !== undefined && typeof body.projectName !== 'string') {
    return json({ ok: false, code: 'INVALID_INPUT', error: 'projectName must be a string' }, 400);
  }
  if (body.rfpText !== undefined && typeof body.rfpText !== 'string') {
    return json({ ok: false, code: 'INVALID_INPUT', error: 'rfpText must be a string' }, 400);
  }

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
      return json({ ok: false, code: 'BILLING_LOOKUP_FAILED', message: 'Could not verify your subscription.' }, 502);
    }
  }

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
        { ok: false, code: 'PLAN_REQUIRED', message: 'Managed AI credits are included with Pro. Subscribe to Basic ($29.99/mo) to use your own API key.' },
        402
      );
    }
  }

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

    const promptChars = (body.rfpText?.length ?? 0) + (body.description?.length ?? 0) + 1200;
    const needed = Math.max(1, estimateInputCredits(model, Math.min(promptChars, MAX_CONTEXT_CHARS + 2000)));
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

  const prompt = buildPrompt(body);

  try {
    const result = provider === 'gemini'
      ? await callGemini(apiKey!, model, prompt)
      : await callOpenAI(apiKey!, model, prompt);

    if ('httpStatus' in result) {
      const reason = `${provider}_http_${result.httpStatus}`;
      if (useByok && (result.httpStatus === 400 || result.httpStatus === 401 || result.httpStatus === 403)) {
        return json({ ok: false, code: 'BYOK_REJECTED', message: 'Your AI provider rejected the key or model.', reason }, 400);
      }
      return json({ ok: true, mode: 'fallback', reason });
    }

    let creditsUsed = 0;
    if (!useByok && ent) {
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
  path: '/api/generate-architecture',
};
