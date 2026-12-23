import { useState } from 'react';
import NavSearch from '../components/NavSearch.js';
import { Card, Notice, PageHeader } from '../components/ui.js';
import { CATEGORIES, HELPLINES, MACRO, RESEARCH_CHECKLIST, SMALL_SAVINGS, TAX_NOTE, type Sourced } from '../data/reference.js';
import { dateIN, today, uid } from '../lib/format.js';
import { useApp } from '../state/AppContext.js';

function Source({ s }: { s: Sourced }) {
  const stale = today() > s.validUntil;
  return (
    <p className="mt-2 text-xs text-slate-500">
      {stale && <span className="mr-1 rounded bg-amber-100 px-1.5 py-0.5 font-semibold text-amber-800">May be out of date</span>}
      As of {dateIN(s.asOf)} · Source: <a className="link" href={s.url} target="_blank" rel="noreferrer">{s.source}</a>
    </p>
  );
}

const TABS = ['Instruments', 'Mutual fund NAVs', 'Rates & economy', 'Company research'] as const;

export default function Research() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Instruments');
  const { update } = useApp();
  return (
    <div>
      <PageHeader title="Research centre" subtitle="Understand what you are buying. Figures appear only with a source and date." />
      <div role="tablist" className="mb-4 flex flex-wrap gap-2">
        {TABS.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} className={`btn ${tab === t ? 'bg-navy-900 text-white' : 'btn-secondary'}`} onClick={() => setTab(t)}>{t}</button>
        ))}
      </div>

      {tab === 'Instruments' && (
        <div className="grid gap-4 lg:grid-cols-2">
          {CATEGORIES.map((c) => (
            <Card key={c.id} title={c.title}>
              <p className="text-sm">{c.what}</p>
              <dl className="mt-3 space-y-2 text-sm">
                <div><dt className="font-semibold text-emerald-dark">Good for</dt><dd>{c.goodFor}</dd></div>
                <div><dt className="font-semibold text-red-700">Risks</dt><dd>{c.risks}</dd></div>
                <div><dt className="font-semibold">Getting started</dt><dd>{c.start}</dd></div>
              </dl>
              <div className="mt-3 flex flex-wrap gap-3 text-sm">
                {c.links.map((l) => <a key={l.href} className="link" href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>)}
              </div>
            </Card>
          ))}
        </div>
      )}

      {tab === 'Mutual fund NAVs' && (
        <Card title="Search official AMFI NAVs">
          <p className="mb-3 text-sm text-slate-600">A NAV is the price per unit. A lower NAV does not make a fund cheaper. Past NAV growth does not predict future returns.</p>
          <NavSearch onPick={(r) => update((d) => (d.watchlist.some((w) => w.code === r.code) ? d : { ...d, watchlist: [...d.watchlist, { id: uid(), kind: 'fund', code: r.code, name: `${r.name} ${r.plan} ${r.option}`.trim() }] }))} pickLabel="+ Watchlist" />
        </Card>
      )}

      {tab === 'Rates & economy' && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            {MACRO.map((m) => (
              <Card key={m.label} title={m.label}>
                <p className="text-3xl font-extrabold">{m.value}</p>
                <Source s={m} />
              </Card>
            ))}
          </div>
          <Card title={`Small savings rates — ${SMALL_SAVINGS.period}`}>
            {today() > SMALL_SAVINGS.validUntil && <div className="mb-3"><Notice tone="warn">A new quarter has started. Confirm current rates before opening an account.</Notice></div>}
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Scheme</th><th>Rate p.a.</th><th>Minimum</th><th>Lock-in</th></tr></thead>
                <tbody>
                  {SMALL_SAVINGS.rows.map((r) => (
                    <tr key={r.name} className="border-b border-slate-100"><td className="py-2 pr-3">{r.name}</td><td className="font-semibold">{r.rate.toFixed(1)}%</td><td className="whitespace-nowrap pr-3">{r.min}</td><td>{r.lockIn}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Source s={SMALL_SAVINGS} />
          </Card>
          <Card title="Tax basics (Tax Year 2026-27)">
            <ul className="list-disc space-y-1 pl-5 text-sm">{TAX_NOTE.points.map((p) => <li key={p}>{p}</li>)}</ul>
            <Source s={TAX_NOTE} />
          </Card>
        </div>
      )}

      {tab === 'Company research' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Before buying any share">
            <ol className="list-decimal space-y-2 pl-5 text-sm">{RESEARCH_CHECKLIST.map((c) => <li key={c}>{c}</li>)}</ol>
          </Card>
          <Card title="Official filings">
            <Notice tone="gold">Live or delayed share prices require a licensed market-data agreement with NSE/BSE or an authorised vendor. None is connected, so no prices are shown.</Notice>
            <ul className="mt-4 space-y-2 text-sm">
              {[
                ['NSE corporate filings & announcements', 'https://www.nseindia.com/companies-listing/corporate-filings-announcements'],
                ['BSE corporate announcements', 'https://www.bseindia.com/corporates/ann.html'],
                ['SEBI (orders, registered intermediaries)', 'https://www.sebi.gov.in/'],
                ['RBI data and publications', 'https://www.rbi.org.in/'],
              ].map(([l, h]) => <li key={h}><a className="link" href={h} target="_blank" rel="noreferrer">{l} ↗</a></li>)}
            </ul>
            <h3 className="mt-5 text-sm font-bold">Report fraud</h3>
            <ul className="mt-2 space-y-1 text-sm">{HELPLINES.map((h) => <li key={h.href}><a className="link" href={h.href} target="_blank" rel="noreferrer">{h.label}</a></li>)}</ul>
          </Card>
        </div>
      )}
    </div>
  );
}
