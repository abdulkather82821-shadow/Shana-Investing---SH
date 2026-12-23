export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } });

const hits = new Map<string, number[]>();
/** Per-instance sliding window. A soft limit; use a shared store for strict limits across instances. */
export function rateLimited(key: string, max: number, windowMs: number, now = Date.now()) {
  if (hits.size > 5000) hits.clear();
  const list = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  list.push(now);
  hits.set(key, list);
  return list.length > max;
}

export const clientIp = (req: Request) => req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'local';

export const aiConfigured = () => !!(process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL);
export const authRequired = () => !!(process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY) && process.env.ALLOW_ANONYMOUS_AI !== 'true';
export const aiUsable = () => aiConfigured() && (authRequired() || process.env.ALLOW_ANONYMOUS_AI === 'true');
