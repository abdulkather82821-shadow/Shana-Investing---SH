import type { NavRecord } from '../../server/amfi.js';

export interface NavResponse {
  results: NavRecord[];
  meta: { source: string; sourceUrl: string; fetchedAt: string; delayed: boolean; note: string };
}

async function readJson<T>(res: Response): Promise<T> {
  const body = await res.json().catch(() => null);
  if (!res.ok || !body) throw new Error((body as { error?: string } | null)?.error ?? 'Service unavailable');
  return body as T;
}

export const fetchNav = async (params: { q: string } | { codes: string[] }) =>
  readJson<NavResponse>(await fetch('/api/nav?' + new URLSearchParams('q' in params ? { q: params.q } : { codes: params.codes.join(',') })));

export const fetchConfig = async () =>
  readJson<{ aiEnabled: boolean; aiRequiresSignIn: boolean }>(await fetch('/api/config'));

export const askAi = async (body: unknown, token: string | null) =>
  readJson<{ answer: string }>(
    await fetch('/api/advisor', { method: 'POST', headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }, body: JSON.stringify(body) }),
  );
