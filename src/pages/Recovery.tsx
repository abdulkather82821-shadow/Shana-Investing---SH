import { useState } from 'react';
import { Card, Check, Notice, NumberField, PageHeader, Stat } from '../components/ui.js';
import { MISTAKES } from '../data/mistakes.js';
import { HELPLINES } from '../data/reference.js';
import { assess } from '../lib/assessment.js';
import { inr, pct } from '../lib/format.js';
import { recoveryAssessment } from '../lib/recovery.js';
import { useApp } from '../state/AppContext.js';

export default function Recovery() {
  const { data } = useApp();
  const a = data!.profile ? assess(data!.profile) : null;
  const [picked, setPicked] = useState<string[]>([]);
  const [invested, setInvested] = useState(0);
  const [current, setCurrent] = useState(0);
  const [borrowed, setBorrowed] = useState(0);
  const [surplus, setSurplus] = useState(Math.max(0, Math.round(a?.monthlySurplus ?? 0)));
  const [ef, setEf] = useState(Number((a?.emergencyMonths ?? 0).toFixed(1)));
  const [urge, setUrge] = useState(false);
  const [show, setShow] = useState(false);
  const r = recoveryAssessment({ invested, currentValue: current, borrowed, monthlySurplus: surplus, emergencyMonths: ef, urge });
  const toggle = (id: string) => setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));

  return (
    <div>
      <PageHeader title="Mistake recovery centre" subtitle="Everyone makes money mistakes. The goal is to stop the damage and rebuild — not to win it back fast." />
      <Card title="1. What happened? (select any)">
        <div className="grid gap-2 sm:grid-cols-2">
          {MISTAKES.map((m) => <Check key={m.id} checked={picked.includes(m.id)} onChange={() => toggle(m.id)}><b>{m.title}</b><span className="block text-slate-500">{m.signs.join(' · ')}</span></Check>)}
        </div>
      </Card>
      <Card title="2. Where do you stand?" className="mt-4">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <NumberField label="Money you put in" prefix="₹" value={invested} onChange={setInvested} />
          <NumberField label="Worth now (0 if gone)" prefix="₹" value={current} onChange={setCurrent} />
          <NumberField label="Borrowed money involved" prefix="₹" value={borrowed} onChange={setBorrowed} />
          <NumberField label="Monthly surplus" prefix="₹" value={surplus} onChange={setSurplus} />
          <NumberField label="Emergency fund" suffix="months" value={ef} onChange={setEf} />
        </div>
        <div className="mt-4"><Check checked={urge} onChange={setUrge}>I feel an urge to trade more to get the money back</Check></div>
        <button className="btn btn-primary mt-4" onClick={() => setShow(true)}>Build my recovery plan</button>
      </Card>

      {show && (
        <div className="mt-4 space-y-4" aria-live="polite">
          <Notice tone={r.severity === 'urgent' ? 'bad' : r.severity === 'serious' ? 'warn' : 'good'}>
            <b>{r.severity === 'urgent' ? 'Act now — protect yourself first.' : r.severity === 'serious' ? 'Serious, but recoverable with patience.' : 'Manageable. Learn and adjust.'}</b>
          </Notice>
          <Card>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              <Stat label="Loss" value={inr(r.loss)} />
              <Stat label="Loss %" value={pct(r.lossPct, 0)} />
              <Stat label="Gain needed on what’s left" value={r.neededGainPct == null ? 'Not possible' : pct(r.neededGainPct, 0)} tone="warn" />
              <Stat label="Rebuild from savings" value={r.rebuildMonths == null ? '—' : `${r.rebuildMonths} mo`} />
            </div>
          </Card>
          <Card title="Your plan">
            <ol className="list-decimal space-y-2 pl-5 text-sm">{r.steps.map((s) => <li key={s}>{s}</li>)}</ol>
          </Card>
          {MISTAKES.filter((m) => picked.includes(m.id)).map((m) => (
            <Card key={m.id} title={m.title}>
              <p className="text-sm text-slate-600">{m.why}</p>
              <div className="mt-3 grid gap-4 text-sm sm:grid-cols-2">
                <div><p className="font-bold">Do now</p><ul className="list-disc pl-5">{m.doNow.map((x) => <li key={x}>{x}</li>)}</ul></div>
                <div><p className="font-bold">Rebuild</p><ul className="list-disc pl-5">{m.rebuild.map((x) => <li key={x}>{x}</li>)}</ul></div>
              </div>
            </Card>
          ))}
          <Card title="If you were cheated">
            <ul className="space-y-1 text-sm">{HELPLINES.map((h) => <li key={h.href}><a className="link" target="_blank" rel="noreferrer" href={h.href}>{h.label}</a></li>)}</ul>
            <p className="mt-3 text-sm text-slate-600">Beware “recovery agents” who ask for a fee to get your money back — this is often a second scam. If money stress feels overwhelming, talk to someone you trust; Tele-MANAS (14416) offers free mental-health support.</p>
          </Card>
        </div>
      )}
    </div>
  );
}
