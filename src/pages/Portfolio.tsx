import { useState, type ChangeEvent, type FormEvent } from 'react';
import NavSearch from '../components/NavSearch.js';
import { Card, Donut, Empty, Notice, NumberField, PageHeader, SelectField, Stat, TextField } from '../components/ui.js';
import { fetchNav } from '../lib/api.js';
import { CSV_HEADER, holdingsFromCsv, parseTopHoldings } from '../lib/csv.js';
import { dateIN, inr, pct, today, uid } from '../lib/format.js';
import { analysePortfolio, holdingReturns } from '../lib/portfolio.js';
import { ASSET_CLASSES, type AssetClass, type Holding } from '../lib/types.js';
import { useApp } from '../state/AppContext.js';

const blank = () => ({ name: '', assetClass: 'index_fund' as AssetClass, invested: 0, currentValue: 0, startDate: '', er: '', plan: '' as '' | 'direct' | 'regular', units: 0, amfiCode: '', top: '' });

function HoldingForm({ initial, onSave, onCancel }: { initial?: Holding; onSave: (h: Holding) => void; onCancel: () => void }) {
  const [f, setF] = useState(() =>
    initial
      ? { name: initial.name, assetClass: initial.assetClass, invested: initial.invested, currentValue: initial.currentValue, startDate: initial.startDate ?? '', er: initial.expenseRatioPct?.toString() ?? '', plan: initial.plan ?? ('' as const), units: initial.units ?? 0, amfiCode: initial.amfiCode ?? '', top: (initial.topHoldings ?? []).map((t) => `${t.name}: ${t.weight}`).join('; ') }
      : blank(),
  );
  const [error, setError] = useState('');
  const set = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((x) => ({ ...x, [k]: v }));
  const isFund = ['equity_fund', 'index_fund', 'debt_fund', 'hybrid_fund', 'gold'].includes(f.assetClass);

  function submit(e: FormEvent) {
    e.preventDefault();
    if (!f.name.trim()) return setError('Enter a name.');
    if (!(f.currentValue > 0 || f.invested > 0)) return setError('Enter the amount invested and current value.');
    if (f.startDate && f.startDate > today()) return setError('The start date cannot be in the future.');
    const er = Number(f.er);
    onSave({
      id: initial?.id ?? uid(), name: f.name.trim().slice(0, 120), assetClass: f.assetClass, invested: f.invested, currentValue: f.currentValue, valueAsOf: today(),
      startDate: f.startDate || undefined, expenseRatioPct: f.er !== '' && er >= 0 && er < 10 ? er : undefined, plan: f.plan || undefined,
      units: f.units || undefined, amfiCode: f.amfiCode || undefined, topHoldings: parseTopHoldings(f.top),
    });
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {isFund && (
        <details className="rounded-xl bg-slate-50 p-3 text-sm">
          <summary className="cursor-pointer font-medium">Look up the fund on AMFI (fills name and code)</summary>
          <div className="mt-3"><NavSearch pickLabel="Use" onPick={(r) => setF((x) => ({ ...x, name: `${r.name} ${r.plan} ${r.option}`.trim().slice(0, 120), amfiCode: r.code, plan: /direct/i.test(r.plan || r.name) ? 'direct' : /regular/i.test(r.plan || r.name) ? 'regular' : x.plan, currentValue: x.units ? Math.round(x.units * r.nav * 100) / 100 : x.currentValue }))} /></div>
        </details>
      )}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <TextField label="Name" value={f.name} onChange={(v) => set('name', v)} required />
        <SelectField label="Type" value={f.assetClass} onChange={(v) => set('assetClass', v)} options={Object.entries(ASSET_CLASSES).map(([value, label]) => ({ value: value as AssetClass, label }))} />
        <TextField label="First invested on" type="date" value={f.startDate} onChange={(v) => set('startDate', v)} />
        <NumberField label="Total invested" prefix="₹" value={f.invested} onChange={(v) => set('invested', v)} />
        <NumberField label="Current value" prefix="₹" value={f.currentValue} onChange={(v) => set('currentValue', v)} hint="From your statement" />
        {isFund && <TextField label="Expense ratio (%)" type="number" value={f.er} onChange={(v) => set('er', v)} hint="From the factsheet" />}
        {isFund && <SelectField label="Plan" value={f.plan} onChange={(v) => set('plan', v)} options={[{ value: '', label: 'Not sure' }, { value: 'direct', label: 'Direct' }, { value: 'regular', label: 'Regular' }]} />}
        {isFund && <NumberField label="Units held (optional)" value={f.units} onChange={(v) => set('units', v)} hint="Enables NAV refresh with an AMFI code" />}
        {isFund && <TextField label="AMFI scheme code" value={f.amfiCode} onChange={(v) => set('amfiCode', v.replace(/\D/g, ''))} />}
      </div>
      {(f.assetClass === 'equity_fund' || f.assetClass === 'index_fund' || f.assetClass === 'hybrid_fund') && (
        <TextField label="Top stock holdings (for overlap check)" value={f.top} onChange={(v) => set('top', v)} placeholder="Company A: 9.5; Company B: 7" hint="Copy the top 10 from the latest official factsheet." />
      )}
      {error && <Notice tone="bad">{error}</Notice>}
      <div className="flex gap-2">
        <button className="btn btn-primary">{initial ? 'Save changes' : 'Add holding'}</button>
        <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

export default function Portfolio() {
  const { data, update } = useApp();
  const [editing, setEditing] = useState<Holding | 'new' | null>(null);
  const [msg, setMsg] = useState<{ tone: 'good' | 'warn' | 'bad'; text: string } | null>(null);
  const holdings = data!.holdings;
  const a = analysePortfolio(holdings, data!.profile);
  const refreshable = holdings.filter((h) => h.amfiCode && h.units);

  async function importCsv(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 200_000) return setMsg({ tone: 'bad', text: 'File too large (max 200 KB).' });
    const { holdings: rows, errors } = holdingsFromCsv(await file.text(), today(), uid);
    if (rows.length) update((d) => ({ ...d, holdings: [...d.holdings, ...rows].slice(0, 500) }));
    setMsg({ tone: errors.length ? 'warn' : 'good', text: `Imported ${rows.length} holdings. ${errors.slice(0, 3).join(' ')}` });
  }

  async function refresh() {
    try {
      const res = await fetchNav({ codes: refreshable.map((h) => h.amfiCode!) });
      let n = 0;
      update((d) => ({
        ...d,
        holdings: d.holdings.map((h) => {
          const r = res.results.find((x) => x.code === h.amfiCode);
          if (!r || !h.units) return h;
          n++;
          return { ...h, currentValue: Math.round(h.units * r.nav * 100) / 100, valueAsOf: r.date };
        }),
      }));
      setMsg({ tone: 'good', text: `Updated ${n} holdings from AMFI end-of-day NAVs.` });
    } catch (e) {
      setMsg({ tone: 'bad', text: (e as Error).message });
    }
  }

  const template = `data:text/csv;charset=utf-8,${encodeURIComponent(`${CSV_HEADER}\n"Example Index Fund",index_fund,10000,10500,2025-01-15,0.2,direct,,,"Company A: 10; Company B: 8"\n`)}`;

  return (
    <div>
      <PageHeader title="Portfolio doctor" subtitle="Find concentration, overlap, high costs and mismatches. Nothing is bought or sold — you decide." action={<button className="btn btn-primary" onClick={() => setEditing('new')}>+ Add holding</button>} />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <label className="btn btn-secondary">Upload CSV<input type="file" accept=".csv,text/csv" className="sr-only" onChange={importCsv} /></label>
        <a className="btn btn-secondary" href={template} download="shana-holdings-template.csv">CSV template</a>
        {refreshable.length > 0 && <button className="btn btn-secondary" onClick={refresh}>Refresh fund NAVs</button>}
      </div>
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      {editing && (
        <Card title={editing === 'new' ? 'Add holding' : `Edit ${editing.name}`} className="mb-4">
          <HoldingForm
            key={editing === 'new' ? 'new' : editing.id}
            initial={editing === 'new' ? undefined : editing}
            onCancel={() => setEditing(null)}
            onSave={(h) => {
              update((d) => ({ ...d, holdings: d.holdings.some((x) => x.id === h.id) ? d.holdings.map((x) => (x.id === h.id ? h : x)) : [...d.holdings, h] }));
              setEditing(null);
            }}
          />
        </Card>
      )}

      {holdings.length === 0 ? (
        <Empty title="Add your holdings to begin">Type them in, or upload a CSV using the template.</Empty>
      ) : (
        <div className="space-y-4">
          <Card>
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              <Stat label="Current value" value={inr(a.total)} sub="As entered / last NAV" />
              <Stat label="Invested" value={inr(a.invested)} />
              <Stat label="Gain / loss" value={inr(a.total - a.invested)} tone={a.total >= a.invested ? 'good' : 'bad'} sub={a.invested ? pct(((a.total - a.invested) / a.invested) * 100) : undefined} />
              <Stat label="Portfolio XIRR" value={a.xirr == null ? '—' : pct(a.xirr)} sub={a.xirr == null ? 'Needs start dates, 1+ year' : 'Approx: assumes one purchase per holding'} />
            </div>
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Asset allocation">
              <Donut items={a.allocation} center={<span>{a.equityPct.toFixed(0)}%<br />equity</span>} />
              {a.weightedExpense != null && <p className="mt-3 text-sm text-slate-600">Weighted expense ratio (where entered): <b>{pct(a.weightedExpense, 2)}</b></p>}
            </Card>
            <Card title="Fund overlap">
              {a.overlaps.length === 0 ? (
                <Empty title="Add top holdings to two or more funds" />
              ) : (
                <ul className="space-y-2 text-sm">
                  {a.overlaps.map((o) => (
                    <li key={o.a + o.b} className="flex justify-between gap-3"><span>{o.a} ↔ {o.b}</span><b className="shrink-0">≥ {o.pct.toFixed(0)}%</b></li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-xs text-slate-500">Based only on the top holdings you entered, so true overlap may be higher.</p>
            </Card>
          </div>
          <Card title={`Diagnosis (${a.findings.length})`}>
            {a.findings.length === 0 && <Notice tone="good">No major warning signs from the information entered. This is not a guarantee of safety.</Notice>}
            <ul className="space-y-3">
              {a.findings.map((f) => (
                <li key={f.title}>
                  <Notice tone={f.severity === 'high' ? 'bad' : f.severity === 'medium' ? 'warn' : 'info'}>
                    <p className="font-bold">{f.title}</p>
                    <p>{f.detail}</p>
                    <p className="mt-1 text-xs font-semibold uppercase tracking-wide">Options to consider</p>
                    <ul className="list-disc pl-5">{f.options.map((o) => <li key={o}>{o}</li>)}</ul>
                  </Notice>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-slate-500">Volatility and benchmark comparisons need historical price data, which is not connected. Past performance is not a reliable guide to future returns.</p>
          </Card>
          <Card title="Holdings">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Name</th><th>Invested</th><th>Value</th><th>Return</th><th>CAGR</th><th /></tr></thead>
                <tbody>
                  {holdings.map((h) => {
                    const r = holdingReturns(h);
                    return (
                      <tr key={h.id} className="border-b border-slate-100 align-top">
                        <td className="py-2 pr-3"><b>{h.name}</b><span className="block text-xs text-slate-500">{ASSET_CLASSES[h.assetClass]} · value as of {dateIN(h.valueAsOf)}</span></td>
                        <td className="tabular-nums">{inr(h.invested)}</td>
                        <td className="tabular-nums">{inr(h.currentValue)}</td>
                        <td>{r.absolutePct == null ? '—' : pct(r.absolutePct)}</td>
                        <td>{r.cagrPct == null ? <span title="Shown after 1 year">—</span> : pct(r.cagrPct)}</td>
                        <td className="whitespace-nowrap text-right">
                          <button className="cursor-pointer link" onClick={() => { setEditing(h); window.scrollTo(0, 0); }}>Edit</button>{' '}
                          <button className="ml-3 cursor-pointer text-red-700 underline" onClick={() => confirm(`Remove ${h.name}?`) && update((d) => ({ ...d, holdings: d.holdings.filter((x) => x.id !== h.id) }))}>Remove</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
