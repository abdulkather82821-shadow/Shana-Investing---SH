import { useState } from 'react';
import type { NavRecord } from '../../server/amfi.js';
import { fetchNav, type NavResponse } from '../lib/api.js';
import { dateIN, dateTimeIN, inr } from '../lib/format.js';
import { Notice } from './ui.js';

export const NavSource = ({ meta }: { meta: NavResponse['meta'] }) => (
  <p className="text-xs text-slate-500">
    Source: <a className="link" href={meta.sourceUrl} target="_blank" rel="noreferrer">{meta.source}</a> · fetched {dateTimeIN(meta.fetchedAt)} · <strong>delayed (end-of-day)</strong>, not a live price.
  </p>
);

export default function NavSearch({ onPick, pickLabel = 'Watch' }: { onPick?: (r: NavRecord) => void; pickLabel?: string }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState<NavResponse | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function search() {
    if (q.trim().length < 3) return setError('Type at least 3 characters.');
    setBusy(true);
    setError('');
    try {
      setRes(await fetchNav({ q: q.trim() }));
    } catch (err) {
      setRes(null);
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      {/* Not a <form>: this component is also used inside the holding form. */}
      <div className="flex gap-2">
        <input onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); void search(); } }} className="input" aria-label="Search mutual fund schemes" placeholder="Scheme name, code or ISIN — e.g. nifty 50 index direct growth" value={q} onChange={(e) => setQ(e.target.value)} />
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => void search()}>{busy ? 'Searching…' : 'Search'}</button>
      </div>
      {error && <div className="mt-3" role="alert"><Notice tone="warn">{error}</Notice></div>}
      {res && (
        <div className="mt-3 space-y-2">
          <NavSource meta={res.meta} />
          {res.results.length === 0 && <p className="text-sm text-slate-600">No matching scheme.</p>}
          <ul className="divide-y divide-slate-100">
            {res.results.map((r) => (
              <li key={r.code} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">{r.name}</p>
                  <p className="text-xs text-slate-500">{[r.plan, r.option, r.fundHouse, `code ${r.code}`].filter(Boolean).join(' · ')}</p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-bold tabular-nums">{inr(r.nav, true)}</p>
                  <p className="text-xs text-slate-500">NAV {dateIN(r.date)}</p>
                </div>
                {onPick && <button type="button" className="btn btn-secondary" onClick={() => onPick(r)}>{pickLabel}</button>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
