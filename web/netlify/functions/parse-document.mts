interface RequestBody {
  text?: string;
  mode?: 'sow' | 'rfp' | 'rfp_response';
  referenceRfpText?: string;
}

function getEnv(key: string): string | undefined {
  const netlifyGlobal = globalThis as { Netlify?: { env?: { get?: (k: string) => string | undefined } } };
  const fromNetlify = netlifyGlobal.Netlify?.env?.get?.(key);
  if (fromNetlify) return fromNetlify;
  if (typeof process !== 'undefined' && process.env?.[key]) return process.env[key];
  return undefined;
}

function buildPrompt(text: string, mode: string, referenceRfpText: string): string {
  const refSection =
    mode === 'rfp_response' && referenceRfpText.trim()
      ? `\n\nREFERENCE CLIENT RFP (for coverageChecks):\n${referenceRfpText.slice(0, 6000)}`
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
${text.slice(0, 14000)}${refSection}`;
}

export default async (req: Request) => {
  if (req.method !== 'POST') {
    return Response.json({ ok: false, error: 'Method not allowed' }, { status: 405 });
  }

  let body: RequestBody;
  try {
    body = (await req.json()) as RequestBody;
  } catch {
    return Response.json({ ok: false, error: 'Invalid JSON body' }, { status: 400 });
  }

  const text = (body.text ?? '').trim();
  const mode = body.mode ?? 'sow';
  const referenceRfpText = body.referenceRfpText ?? '';

  if (text.length < 20) {
    return Response.json({ ok: false, error: 'Document text is too short' }, { status: 400 });
  }

  const geminiKey = getEnv('GEMINI_API_KEY');
  const openaiKey = getEnv('OPENAI_API_KEY');

  if (!geminiKey && !openaiKey) {
    return Response.json({ ok: true, mode: 'fallback', reason: 'no_api_key' });
  }

  const prompt = buildPrompt(text, mode, referenceRfpText);

  try {
    if (geminiKey) {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
          }),
        }
      );
      if (!res.ok) {
        return Response.json({ ok: true, mode: 'fallback', reason: `gemini_http_${res.status}` });
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text ?? '';
      const parsed = JSON.parse(rawJson);
      return Response.json({ ok: true, mode: 'cloud', engine: 'gemini', data: parsed });
    }

    if (openaiKey) {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.2,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: 'Return strict JSON only.' },
            { role: 'user', content: prompt },
          ],
        }),
      });
      if (!res.ok) {
        return Response.json({ ok: true, mode: 'fallback', reason: `openai_http_${res.status}` });
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      const rawJson = data.choices?.[0]?.message?.content ?? '';
      const parsed = JSON.parse(rawJson);
      return Response.json({ ok: true, mode: 'cloud', engine: 'openai', data: parsed });
    }
  } catch {
    return Response.json({ ok: true, mode: 'fallback', reason: 'cloud_error' });
  }

  return Response.json({ ok: true, mode: 'fallback', reason: 'unhandled' });
};

export const config = {
  path: '/api/parse-document',
  method: ['POST'],
};
