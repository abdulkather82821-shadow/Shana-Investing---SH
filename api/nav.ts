import { parseNavFile, searchNav, type NavRecord } from '../server/amfi.js';
import { clientIp, json, rateLimited } from '../server/http.js';

const DEFAULT_URL = 'https://portal.amfiindia.com/spages/NAVAll.txt';
const TTL = 60 * 60 * 1000;
let cache: { at: number; records: NavRecord[] } | null = null;

async function load() {
  if (cache && Date.now() - cache.at < TTL) return cache;
  const res = await fetch(process.env.AMFI_NAV_URL || DEFAULT_URL, { signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`AMFI responded ${res.status}`);
  const records = parseNavFile(await res.text());
  // A near-empty result means the format changed: fail loudly rather than show wrong data.
  if (records.length < 1000) throw new Error(`Unexpected AMFI file (${records.length} rows)`);
  cache = { at: Date.now(), records };
  return cache;
}

export async function GET(request: Request) {
  if (rateLimited(`nav:${clientIp(request)}`, 60, 60_000)) return json({ error: 'Too many requests. Try again in a minute.' }, 429);
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') ?? '').slice(0, 80).trim();
  const codes = (url.searchParams.get('codes') ?? '').split(',').filter((c) => /^\d{5,7}$/.test(c)).slice(0, 50);
  if (q.length < 3 && !codes.length) return json({ error: 'Search with at least 3 characters.' }, 400);
  try {
    const { records, at } = await load();
    const results = codes.length ? records.filter((r) => codes.includes(r.code)) : searchNav(records, q);
    return json(
      {
        results,
        meta: { source: 'AMFI (Association of Mutual Funds in India) daily NAV file', sourceUrl: process.env.AMFI_NAV_URL || DEFAULT_URL, fetchedAt: new Date(at).toISOString(), delayed: true, note: 'End-of-day NAV published by AMFI; not a live price.' },
      },
      200,
      { 'cache-control': 'public, max-age=300' },
    );
  } catch (err) {
    console.error('NAV fetch failed', err);
    return json({ error: 'NAV data is unavailable right now. No values are shown rather than guessing. Check amfiindia.com.' }, 503);
  }
}
