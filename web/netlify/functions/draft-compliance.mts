import {
  chargeCredits,
  getEntitlement,
  getStripe,
  type Entitlement,
} from '../lib/billing.mts';
import { getEnv, json, verifyFirebaseUser } from '../lib/auth.mts';
import { creditsForUsage, estimateInputCredits } from '../lib/plans.mts';

interface InputRow {
  id: string;
  row_no?: string;
  section?: string;
  requirement: string;
  priority?: 'M' | 'O' | 'I';
}

interface RequestBody {
  rows?: InputRow[];
  referenceContext?: string;
  modelTier?: 'standard' | 'deep';
  language?: 'match' | 'en' | 'bm';
}

type Provider = 'gemini' | 'openai';

interface ModelResult {
  parsed: { drafts?: DraftItem[] };
  inputTokens: number;
  outputTokens: number;
}

interface DraftItem {
  id: string;
  status: 'Comply' | 'Partially Comply' | 'Non-Comply' | 'Noted';
  response: string;
  reference: string;
  risk_note?: string;
}

const MAX_BATCH_ROWS = 30;
const MAX_REF_CHARS = 50000;
const MODEL_ID_PATTERN = /^[A-Za-z0-9._:-]{1,64}$/;

function buildPrompt(rows: InputRow[], referenceContext: string, language: string): string {
  // Reference context is placed FIRST as a stable prefix to maximize implicit context cache hits across batches.
  const refBlock = referenceContext.trim()
    ? `PROPOSAL / TECHNICAL REFERENCE CONTEXT:\n${referenceContext.slice(0, MAX_REF_CHARS)}\n\n---\n\n`
    : '';

  const langRule =
    language === 'bm'
      ? 'Write all "response" values in professional Bahasa Melayu (Malaysian tender register).'
      : language === 'en'
        ? 'Write all "response" values in concise, authoritative English.'
        : 'Match each row\'s language: answer Bahasa Melayu clauses in Bahasa Melayu, and English clauses in English.';

  const rowsPayload = rows.map(r => ({
    id: r.id,
    no: r.row_no ?? '',
    section: r.section ?? '',
    priority: r.priority ?? 'M',
    requirement: r.requirement.slice(0, 1200),
  }));

  return `${refBlock}You are a senior enterprise IT pre-sales architect drafting a Malaysian RFP Technical Compliance Matrix (Jadual Pematuhan Spesifikasi Teknikal).

For EACH input row, return a compliance response in STRICT JSON:
{
  "drafts": [
    {
      "id": "<exact input id>",
      "status": "Comply" | "Partially Comply" | "Non-Comply" | "Noted",
      "response": "Concise, defensible tenderer commitment (2-4 sentences). State concrete capability or alternative if Partial/Non-Comply.",
      "reference": "Specific section/document citation from reference context if matched, else proposed appendix (e.g. Lampiran T3 Sec x).",
      "risk_note": "Optional brief risk/cost note ONLY when status is Partially Comply or Non-Comply."
    }
  ]
}

Rules:
- Return one entry per input row with the exact matching "id".
- ${langRule}
- Flag unrealistic/proprietary/legacy requirements honestly as "Partially Comply" or "Non-Comply" with a practical alternative and a concise "risk_note".
- For Mandatory ("M") clauses, highlight disqualification risk clearly if not fully compliant.
- Return valid JSON only (no markdown fences).

COMPLIANCE ROWS (${rows.length}):
${JSON.stringify(rowsPayload)}`;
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
    parsed: JSON.parse(raw) as { drafts?: DraftItem[] },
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
    parsed: JSON.parse(raw) as { drafts?: DraftItem[] },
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

  if (!Array.isArray(body.rows)) {
    return json({ ok: false, code: 'INVALID_ROWS', error: 'No compliance rows supplied' }, 400);
  }
  const rows = body.rows.slice(0, MAX_BATCH_ROWS);
  if (rows.length === 0) return json({ ok: false, error: 'No compliance rows supplied' }, 400);
  for (const r of rows) {
    if (
      !r ||
      typeof r !== 'object' ||
      typeof r.id !== 'string' ||
      r.id.trim().length === 0 ||
      typeof r.requirement !== 'string' ||
      r.requirement.trim().length === 0
    ) {
      return json({ ok: false, code: 'INVALID_ROW', error: 'Each row must include non-empty string id and requirement' }, 400);
    }
  }
  if (body.referenceContext !== undefined && typeof body.referenceContext !== 'string') {
    return json({ ok: false, code: 'INVALID_REF', error: 'referenceContext must be a string' }, 400);
  }
  const referenceContext = (body.referenceContext ?? '').slice(0, MAX_REF_CHARS);
  const modelTier = body.modelTier === 'deep' ? 'deep' : 'standard';
  const language = body.language === 'bm' || body.language === 'en' ? body.language : 'match';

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

  // BYOK: unlocked on purchased Basic ($29.99/mo), or on Pro ($69.99/mo) when in credit overage (<= 0).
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
    model = byokModel || (
      provider === 'openai'
        ? (modelTier === 'deep' ? 'gpt-4o' : 'gpt-4o-mini')
        : (modelTier === 'deep' ? 'gemini-4-neon' : 'gemini-helium')
    );
  } else {
    const geminiKey = getEnv('GEMINI_API_KEY');
    const openaiKey = getEnv('OPENAI_API_KEY');
    if (geminiKey) {
      provider = 'gemini';
      apiKey = geminiKey;
      model = modelTier === 'deep'
        ? (getEnv('S3T_DEEP_MODEL') ?? 'gemini-4-neon')
        : (getEnv('S3T_MANAGED_MODEL') ?? 'gemini-helium');
    } else if (openaiKey) {
      provider = 'openai';
      apiKey = openaiKey;
      model = modelTier === 'deep' ? 'gpt-4o' : (getEnv('S3T_MANAGED_OPENAI_MODEL') ?? 'gpt-4o-mini');
    } else {
      return json({ ok: true, mode: 'fallback', reason: 'no_api_key' });
    }

    const promptChars = referenceContext.length + rows.reduce((s, r) => s + r.requirement.length + 120, 0);
    const needed = Math.max(1, estimateInputCredits(model, promptChars));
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

  const prompt = buildPrompt(rows, referenceContext, language);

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
    if (!useByok && user && ent) {
      creditsUsed = creditsForUsage(model, result.inputTokens, result.outputTokens);
      await chargeCredits(user.uid, ent, creditsUsed);
    }

    const drafts = Array.isArray(result.parsed.drafts) ? result.parsed.drafts : [];
    return json({
      ok: true,
      mode: 'cloud',
      engine: provider,
      source: useByok ? 'byok' : 'managed',
      model,
      creditsUsed,
      drafts,
    });
  } catch {
    return json({ ok: true, mode: 'fallback', reason: 'cloud_error' });
  }
};

export const config = {
  path: '/api/draft-compliance',
};
