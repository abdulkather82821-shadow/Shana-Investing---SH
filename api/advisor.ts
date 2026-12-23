import { SYSTEM_PROMPT } from '../src/lib/advisor/prompt.js';
import { reviewAiAnswer } from '../src/lib/advisor/guardrails.js';
import { aiUsable, authRequired, clientIp, json, rateLimited } from '../server/http.js';

interface Body {
  messages: { role: 'user' | 'assistant'; content: string }[];
  context?: string;
  safetyNotes?: string;
}

function validate(b: unknown): Body | null {
  const x = b as Body;
  if (!x || !Array.isArray(x.messages) || x.messages.length < 1 || x.messages.length > 12) return null;
  if (!x.messages.every((m) => (m.role === 'user' || m.role === 'assistant') && typeof m.content === 'string' && m.content.length > 0 && m.content.length <= 4000)) return null;
  if (x.messages[x.messages.length - 1].role !== 'user') return null;
  if (x.context != null && (typeof x.context !== 'string' || x.context.length > 1000)) return null;
  if (x.safetyNotes != null && (typeof x.safetyNotes !== 'string' || x.safetyNotes.length > 2000)) return null;
  return x;
}

async function signedInUser(request: Request) {
  const token = request.headers.get('authorization');
  if (!token?.startsWith('Bearer ')) return null;
  const res = await fetch(`${process.env.SUPABASE_URL}/auth/v1/user`, {
    headers: { authorization: token, apikey: process.env.SUPABASE_ANON_KEY! },
    signal: AbortSignal.timeout(8000),
  });
  return res.ok ? ((await res.json()) as { id: string }).id : null;
}

export async function POST(request: Request) {
  if (!aiUsable()) return json({ error: 'AI model is not configured.' }, 501);
  let user = clientIp(request);
  if (authRequired()) {
    const id = await signedInUser(request).catch(() => null);
    if (!id) return json({ error: 'Sign in to use the AI model.' }, 401);
    user = id;
  }
  if (rateLimited(`ai:${user}`, 15, 60_000)) return json({ error: 'Too many questions. Try again in a minute.' }, 429);

  const body = validate(await request.json().catch(() => null));
  if (!body) return json({ error: 'Invalid request.' }, 400);

  const system = [
    SYSTEM_PROMPT,
    body.context ? `User's summary (shared with consent): ${body.context}` : 'The user has not shared financial details. Ask before assuming anything.',
    body.safetyNotes ? `Automated safety checks raised the following; address them first:\n${body.safetyNotes}` : '',
  ]
    .filter(Boolean)
    .join('\n\n');

  try {
    const res = await fetch(`${process.env.AI_BASE_URL!.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${process.env.AI_API_KEY}` },
      body: JSON.stringify({ model: process.env.AI_MODEL, messages: [{ role: 'system', content: system }, ...body.messages], temperature: 0.2, max_tokens: 700 }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) throw new Error(`AI provider responded ${res.status}`);
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const answer = data.choices?.[0]?.message?.content?.trim();
    if (!answer) throw new Error('Empty AI answer');
    return json({ answer: reviewAiAnswer(answer) });
  } catch (err) {
    console.error('AI request failed', err instanceof Error ? err.message : err);
    return json({ error: 'The AI model is unavailable right now.' }, 502);
  }
}
