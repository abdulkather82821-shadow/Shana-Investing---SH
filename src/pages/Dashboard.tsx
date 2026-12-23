import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import NavSearch, { NavSource } from '../components/NavSearch.js';
import { Card, Donut, Empty, Notice, PageHeader, Progress, Stat, TextField } from '../components/ui.js';
import { LESSONS } from '../data/lessons.js';
import { fetchNav, type NavResponse } from '../lib/api.js';
import { assess } from '../lib/assessment.js';
import { goalPlan } from '../lib/finance.js';
import { dateIN, inr, uid } from '../lib/format.js';
import { analysePortfolio } from '../lib/portfolio.js';
import { useApp } from '../state/AppContext.js';

function Watchlist() {
  const { data, update } = useApp();
  const [adding, setAdding] = useState(false);
  const [symbol, setSymbol] = useState('');
  const [navs, setNavs] = useState<NavResponse | null>(null);
  const [error, setError] = useState('');
  const codes = data!.watchlist.filter((w) => w.kind === 'fund' && w.code).map((w) => w.code!);

  useEffect(() => {
    if (!codes.length) return;
    fetchNav({ codes }).then((r) => { setNavs(r); setError(''); }).catch((e: Error) => setError(e.message));
  }, [codes.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <Card title="Watchlist" action={<button className="btn btn-secondary" onClick={() => setAdding(!adding)}>{adding ? 'Done' : '+ Add'}</button>}>
      {adding && (
        <div className="mb-4 space-y-3 rounded-xl bg-slate-50 p-3">
          <p className="text-sm font-semibold">Mutual fund (AMFI)</p>
          <NavSearch onPick={(r) => update((d) => (d.watchlist.some((w) => w.code === r.code) ? d : { ...d, watchlist: [...d.watchlist, { id: uid(), kind: 'fund', code: r.code, name: `${r.name} ${r.plan} ${r.option}`.trim() }] }))} />
          <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (!symbol.trim()) return; update((d) => ({ ...d, watchlist: [...d.watchlist, { id: uid(), kind: 'stock', name: symbol.trim().toUpperCase().slice(0, 30) }] })); setSymbol(''); }}>
            <div className="flex-1"><TextField label="Company share (NSE symbol or name)" value={symbol} onChange={setSymbol} /></div>
            <button className="btn btn-secondary">Add share</button>
          </form>
        </div>
      )}
      {data!.watchlist.length === 0 && <Empty title="Nothing watched yet">Add funds or companies you want to study.</Empty>}
      <ul className="divide-y divide-slate-100">
        {data!.watchlist.map((w) => {
          const nav = w.code ? navs?.results.find((r) => r.code === w.code) : undefined;
          return (
            <li key={w.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
              <span className="min-w-0 truncate font-medium">{w.name}</span>
              <span className="flex shrink-0 items-center gap-3">
                {w.kind === 'fund' ? (
                  nav ? <span className="text-right"><b className="tabular-nums">{inr(nav.nav, true)}</b><span className="block text-xs text-slate-500">NAV {dateIN(nav.date)}</span></span> : <span className="text-xs text-slate-500">NAV unavailable</span>
                ) : (
                  <a className="text-xs link" target="_blank" rel="noreferrer" href="https://www.nseindia.com/">No price feed · check NSE</a>
                )}
                <button aria-label={`Remove ${w.name}`} className="cursor-pointer text-slate-400 hover:text-red-600" onClick={() => update((d) => ({ ...d, watchlist: d.watchlist.filter((x) => x.id !== w.id) }))}>✕</button>
              </span>
            </li>
          );
        })}
      </ul>
      {error && codes.length > 0 && <div className="mt-3"><Notice tone="warn">{error}</Notice></div>}
      {navs && codes.length > 0 && <div className="mt-2"><NavSource meta={navs.meta} /></div>}
    </Card>
  );
}

export default function Dashboard() {
  const { data } = useApp();
  const d = data!;
  const p = d.profile;
  const a = p ? assess(p) : null;
  const port = analysePortfolio(d.holdings, p);
  const recommended = LESSONS.filter((l) => !d.lessonsDone.includes(l.id))
    .sort((x, y) => {
      const want = a ? [a.emergencyMonths < a.emergencyTargetMonths && 'emergency', a.highInterestDebt > 0 && 'debt', p && !p.hasHealthCover && 'insurance'] : [];
      return Number(want.includes(y.id)) - Number(want.includes(x.id));
    })
    .slice(0, 3);

  return (
    <div>
      <PageHeader title={`Namaste${d.displayName ? `, ${d.displayName.split(' ')[0]}` : ''}`} subtitle="Everything here comes from what you entered. Nothing is estimated on your behalf without saying so." action={<Link to="/onboarding" className="btn btn-secondary">Update my details</Link>} />

      {!p || !a ? (
        <Card title="Start with your financial health check">
          <p className="text-sm text-slate-600">Takes about 3 minutes. We’ll show your emergency cover, debt load and first priorities.</p>
          <Link to="/onboarding" className="btn btn-primary mt-4">Start health check</Link>
        </Card>
      ) : (
        <>
          <Card className="mb-4">
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <Stat label="Total savings (you entered)" value={inr(p.savings)} sub={`Updated ${dateIN(p.updatedAt)}`} />
              <Stat label="Tracked investments" value={d.holdings.length ? inr(port.total) : '—'} sub={d.holdings.length ? `${inr(port.total - port.invested)} vs ${inr(port.invested)} invested` : 'Add holdings in Portfolio'} />
              <Stat label="Monthly surplus" value={inr(a.monthlySurplus)} tone={a.monthlySurplus < 0 ? 'bad' : 'default'} sub={`${(a.savingsRate * 100).toFixed(0)}% of income`} />
              <Stat label="Health score" value={`${a.score}/100`} tone={a.score < 35 ? 'bad' : a.score < 60 ? 'warn' : 'good'} sub={a.band} />
            </div>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Your priorities">
              <ol className="space-y-3">
                {a.priorities.slice(0, 4).map((x, i) => (
                  <li key={x.title} className="flex gap-3">
                    <span className="grid size-7 shrink-0 place-items-center rounded-full bg-navy-900 text-xs font-bold text-gold">{i + 1}</span>
                    <span><span className="block text-sm font-semibold">{x.title}</span><span className="text-sm text-slate-600">{x.why}</span></span>
                  </li>
                ))}
              </ol>
              <details className="mt-4 text-sm">
                <summary className="cursor-pointer font-medium text-emerald-dark">How the score is calculated</summary>
                <ul className="mt-2 space-y-2">
                  {a.pillars.map((x) => (
                    <li key={x.key}><div className="flex justify-between"><b>{x.label}</b><span>{x.score}/{x.max}</span></div><p className="text-slate-600">{x.detail}</p></li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-slate-500">A rule-of-thumb check, not a credit score or professional advice.</p>
              </details>
            </Card>
            <Card title="Emergency fund">
              <p className="text-3xl font-extrabold">{a.emergencyMonths.toFixed(1)} <span className="text-base font-medium text-slate-500">of {a.emergencyTargetMonths} months</span></p>
              <div className="my-3"><Progress value={(a.emergencyMonths / a.emergencyTargetMonths) * 100} label="Emergency fund progress" /></div>
              <p className="text-sm text-slate-600">{inr(p.emergencyFund)} saved · target {inr(a.emergencyTarget)}</p>
              <h3 className="mt-5 text-sm font-bold">Goals</h3>
              {d.goals.length === 0 && <p className="mt-1 text-sm text-slate-500">No goals yet. <Link className="link" to="/onboarding">Add one</Link></p>}
              <ul className="mt-2 space-y-3">
                {d.goals.map((g) => {
                  const plan = goalPlan(g.target, 6, g.years, g.years < 3 ? 6 : g.years < 7 ? 7 : 9, g.saved);
                  return (
                    <li key={g.id}>
                      <div className="flex justify-between text-sm"><span className="font-medium">{g.name}</span><span className="text-slate-600">{inr(g.saved)} / {inr(plan.target)}</span></div>
                      <div className="mt-1"><Progress value={(g.saved / plan.target) * 100} label={`${g.name} progress`} /></div>
                      <p className="mt-1 text-xs text-slate-500">Illustration: ~{inr(plan.monthly)}/month for {g.years} yrs (assumes 6% inflation, {g.years < 3 ? 6 : g.years < 7 ? 7 : 9}% return — not guaranteed).</p>
                    </li>
                  );
                })}
              </ul>
            </Card>
          </div>
        </>
      )}

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Investment allocation" action={<Link className="text-sm link" to="/app/portfolio">Portfolio doctor →</Link>}>
          {port.allocation.length ? <Donut items={port.allocation} center={<span>{port.equityPct.toFixed(0)}%<br />equity</span>} /> : <Empty title="No holdings yet"><Link className="link" to="/app/portfolio">Add or upload holdings</Link></Empty>}
        </Card>
        <Card title="Portfolio risk indicators">
          {!d.holdings.length ? (
            <Empty title="Nothing to analyse yet" />
          ) : port.findings.length === 0 ? (
            <Notice tone="good">No major warning signs from the information entered.</Notice>
          ) : (
            <ul className="space-y-2">
              {port.findings.slice(0, 4).map((f) => (
                <li key={f.title}><Notice tone={f.severity === 'high' ? 'bad' : f.severity === 'medium' ? 'warn' : 'info'}>{f.title}</Notice></li>
              ))}
            </ul>
          )}
        </Card>
        <Watchlist />
        <Card title="Recommended learning" action={<Link className="text-sm link" to="/app/learn">All lessons →</Link>}>
          {recommended.length === 0 ? (
            <Notice tone="good">You’ve completed every lesson. Well done!</Notice>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recommended.map((l) => (
                <li key={l.id}><Link to={`/app/learn?l=${l.id}`} className="flex justify-between gap-3 py-3 text-sm font-medium hover:text-emerald-dark"><span>{l.title}</span><span className="shrink-0 text-slate-400">{l.minutes} min →</span></Link></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
