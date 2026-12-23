import { useState } from 'react';
import { Card, Notice, NumberField, PageHeader, SelectField, Stat } from '../components/ui.js';
import { recoveryGainPct } from '../lib/finance.js';
import { inr, pct } from '../lib/format.js';
import { analyseRisk, INSTRUMENTS } from '../lib/risk.js';
import { useApp } from '../state/AppContext.js';

const COLORS = ['bg-emerald-500', 'bg-lime-500', 'bg-amber-400', 'bg-orange-500', 'bg-red-600'];

export default function Risk() {
  const { data } = useApp();
  const p = data!.profile;
  const [id, setId] = useState('index');
  const [amount, setAmount] = useState(10000);
  const [years, setYears] = useState(p?.horizonYears ?? 5);
  const inst = INSTRUMENTS.find((i) => i.id === id)!;
  const share = p && p.savings > 0 ? Math.round(Math.min(100, (amount / p.savings) * 100)) : 0;
  const r = analyseRisk(inst, amount, years, share);

  return (
    <div>
      <PageHeader title="Risk analyser" subtitle="Every investment carries some risk — even cash loses to inflation. See which ones apply before you commit money." />
      <Card>
        <div className="grid gap-4 sm:grid-cols-3">
          <SelectField label="Investment type" value={id} onChange={setId} options={INSTRUMENTS.map((i) => ({ value: i.id, label: i.name }))} />
          <NumberField label="Amount" prefix="₹" value={amount} onChange={setAmount} hint={share ? `${share}% of your savings` : undefined} />
          <NumberField label="When will you need it?" suffix="years" value={years} onChange={setYears} max={50} />
        </div>
      </Card>
      {r.warnings.map((w) => <div key={w} className="mt-3"><Notice tone="bad">{w}</Notice></div>)}
      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Risk profile">
          <ul className="space-y-3">
            {r.levels.map((l) => (
              <li key={l.dimension} className="flex items-center gap-3 text-sm">
                <span className="w-36 shrink-0">{l.dimension}</span>
                <span className="flex flex-1 gap-1" aria-hidden>{[0, 1, 2, 3, 4].map((k) => <span key={k} className={`h-3 flex-1 rounded ${k <= l.level ? COLORS[l.level] : 'bg-slate-100'}`} />)}</span>
                <span className="w-20 shrink-0 text-right font-semibold">{l.label}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-slate-600">{inst.notes}</p>
        </Card>
        <Card title="Stress test (illustrative)">
          <div className="grid grid-cols-2 gap-4">
            <Stat label="Assumed sharp fall" value={pct(inst.stressFallPct, 0)} tone={inst.stressFallPct >= 25 ? 'bad' : 'default'} />
            <Stat label="Your amount could become" value={inr(r.valueAfterStress)} tone={r.stressLoss > 0 ? 'warn' : 'good'} />
            <Stat label="Gain needed to recover" value={inst.stressFallPct >= 100 ? 'Not possible' : pct(recoveryGainPct(inst.stressFallPct), 0)} />
            <Stat label="Typical minimum horizon" value={inst.minYears ? `${inst.minYears} yrs` : 'Any'} />
          </div>
          <p className="mt-4 text-xs text-slate-500">The fall size is an assumption for thinking through bad outcomes, not a forecast. Real losses can be larger or smaller. “0%” means no market-price fall, not “no risk”.</p>
        </Card>
      </div>
    </div>
  );
}
