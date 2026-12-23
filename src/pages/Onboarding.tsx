import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { Logo } from '../components/Layout.js';
import { Card, Check, Notice, NumberField, Progress, SelectField, TextField } from '../components/ui.js';
import { today, uid } from '../lib/format.js';
import { hasConsent, type FinancialProfile, type Goal } from '../lib/types.js';
import { useApp } from '../state/AppContext.js';

const blank = (): FinancialProfile => ({
  age: 25, monthlyIncome: 0, monthlyExpenses: 0, savings: 0, emergencyFund: 0, dependants: 0, hasHealthCover: false, hasTermCover: false,
  loans: [], experience: 'none', horizonYears: 5, riskTolerance: 'low', updatedAt: today(),
});

const STEPS = ['Consent', 'Income & spending', 'Savings & debts', 'Goals & comfort'];

export default function Onboarding() {
  const { data, restoring, update, setConsent } = useApp();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [p, setP] = useState<FinancialProfile>(() => data?.profile ?? blank());
  const [goals, setGoals] = useState<Goal[]>(() => data?.goals ?? []);
  const [adult, setAdult] = useState(false);
  const [core, setCore] = useState(false);
  const [aiOk, setAiOk] = useState(false);
  const [error, setError] = useState('');

  if (restoring) return null;
  if (!data) return <Navigate to="/signup" replace />;
  const consented = hasConsent(data, 'core');
  const current = consented && step === 0 ? 1 : step;
  const set = <K extends keyof FinancialProfile>(k: K, v: FinancialProfile[K]) => setP((x) => ({ ...x, [k]: v }));

  function next() {
    setError('');
    if (current === 0) {
      if (!adult || !core) return setError('Please confirm you are 18 or older and consent to processing to continue.');
      setConsent('core', true);
      if (aiOk) setConsent('ai', true);
    }
    if (current === 1 && !(p.monthlyIncome > 0 || p.monthlyExpenses > 0)) return setError('Enter your monthly income (use 0 only if you have none) and expenses.');
    if (current === 2 && p.emergencyFund > p.savings) return setError('Your emergency fund cannot be larger than your total savings.');
    if (current === 3) {
      update((d) => ({ ...d, profile: { ...p, updatedAt: today() }, goals: goals.filter((g) => g.name.trim() && g.target > 0) }));
      return navigate('/app');
    }
    setStep(current + 1);
    window.scrollTo(0, 0);
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-8">
      <Link to="/"><Logo /></Link>
      <p className="mt-6 text-sm text-slate-500">Step {current + 1} of 4 · {STEPS[current]}</p>
      <div className="mt-2"><Progress value={((current + 1) / 4) * 100} label="Onboarding progress" /></div>
      <div className="mt-6">
        <Card>
          {current === 0 && (
            <div className="space-y-4">
              <h1 className="text-xl font-extrabold">Before we ask anything</h1>
              <p className="text-sm text-slate-600">Here is exactly what we process and why (Digital Personal Data Protection Act, 2023 notice):</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
                <li><strong>What:</strong> name, email, age, income, expenses, savings, loans, insurance status, goals, holdings you enter and your chat questions.</li>
                <li><strong>Why:</strong> only to show your health check, portfolio analysis and educational guidance.</li>
                <li><strong>Sharing:</strong> never sold. Nothing is sent to an AI service unless you allow it below.</li>
                <li><strong>Your control:</strong> export or delete everything, or withdraw consent, in Settings.</li>
              </ul>
              <Link to="/privacy" className="link text-sm">Read the privacy notice</Link>
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <Check checked={adult} onChange={setAdult}>I am 18 years of age or older.</Check>
                <Check checked={core} onChange={setCore}>I consent to processing my data for the purposes above. (Required)</Check>
                <Check checked={aiOk} onChange={setAiOk}>Optional: share a rounded, name-free summary of my finances with the AI model when I ask it questions.</Check>
              </div>
            </div>
          )}
          {current === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <NumberField label="Age" value={p.age} onChange={(v) => set('age', Math.round(v))} min={18} max={100} />
              <NumberField label="People depending on your income" value={p.dependants} onChange={(v) => set('dependants', Math.round(v))} max={20} />
              <NumberField label="Monthly take-home income" prefix="₹" value={p.monthlyIncome} onChange={(v) => set('monthlyIncome', v)} />
              <NumberField label="Monthly expenses (excluding EMIs)" prefix="₹" value={p.monthlyExpenses} onChange={(v) => set('monthlyExpenses', v)} />
            </div>
          )}
          {current === 2 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <NumberField label="Total savings (bank, deposits, cash)" prefix="₹" value={p.savings} onChange={(v) => set('savings', v)} />
                <NumberField label="Of which: emergency fund" prefix="₹" value={p.emergencyFund} onChange={(v) => set('emergencyFund', v)} />
              </div>
              <div className="space-y-2">
                <Check checked={p.hasHealthCover} onChange={(v) => set('hasHealthCover', v)}>I have health insurance (own, employer or government scheme)</Check>
                <Check checked={p.hasTermCover} onChange={(v) => set('hasTermCover', v)}>I have term life insurance</Check>
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">Outstanding loans</h2>
                  <button className="btn btn-secondary" onClick={() => set('loans', [...p.loans, { id: uid(), name: 'Loan', outstanding: 0, emi: 0, ratePct: 12 }])}>+ Add loan</button>
                </div>
                {p.loans.length === 0 && <p className="mt-2 text-sm text-slate-500">No loans added. Include credit card balances you carry over.</p>}
                {p.loans.map((l, i) => {
                  const change = (patch: Partial<typeof l>) => set('loans', p.loans.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                  return (
                    <div key={l.id} className="mt-3 grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                      <TextField label="Name" value={l.name} onChange={(v) => change({ name: v })} />
                      <NumberField label="Outstanding" prefix="₹" value={l.outstanding} onChange={(v) => change({ outstanding: v })} />
                      <NumberField label="Monthly EMI / payment" prefix="₹" value={l.emi} onChange={(v) => change({ emi: v })} />
                      <NumberField label="Interest rate" suffix="% p.a." value={l.ratePct} onChange={(v) => change({ ratePct: v })} max={100} />
                      <button className="btn btn-danger sm:col-span-2" onClick={() => set('loans', p.loans.filter((_, j) => j !== i))}>Remove</button>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
          {current === 3 && (
            <div className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <SelectField label="Investing experience" value={p.experience} onChange={(v) => set('experience', v)} options={[{ value: 'none', label: 'None yet' }, { value: 'beginner', label: 'Beginner' }, { value: 'intermediate', label: 'Some years' }, { value: 'experienced', label: 'Experienced' }]} />
                <NumberField label="Main investment horizon" suffix="years" value={p.horizonYears} onChange={(v) => set('horizonYears', v)} max={50} />
                <SelectField label="If ₹10,000 fell to ₹7,000…" value={p.riskTolerance} onChange={(v) => set('riskTolerance', v)} options={[{ value: 'low', label: 'I would sell / lose sleep' }, { value: 'medium', label: 'Worried, but would wait' }, { value: 'high', label: 'Fine for long-term money' }]} />
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="font-bold">Financial goals</h2>
                  <button className="btn btn-secondary" onClick={() => setGoals([...goals, { id: uid(), name: '', target: 0, saved: 0, years: 3 }])}>+ Add goal</button>
                </div>
                {goals.map((g, i) => {
                  const change = (patch: Partial<Goal>) => setGoals(goals.map((x, j) => (j === i ? { ...x, ...patch } : x)));
                  return (
                    <div key={g.id} className="mt-3 grid gap-3 rounded-xl border border-slate-200 p-3 sm:grid-cols-2">
                      <TextField label="Goal" value={g.name} onChange={(v) => change({ name: v })} placeholder="e.g. Course fees" />
                      <NumberField label="Cost in today’s money" prefix="₹" value={g.target} onChange={(v) => change({ target: v })} />
                      <NumberField label="Already saved for it" prefix="₹" value={g.saved} onChange={(v) => change({ saved: v })} />
                      <NumberField label="Needed in" suffix="years" value={g.years} onChange={(v) => change({ years: v })} max={50} />
                      <button className="btn btn-danger sm:col-span-2" onClick={() => setGoals(goals.filter((_, j) => j !== i))}>Remove</button>
                    </div>
                  );
                })}
              </div>
              <Notice>You can change any answer later from Profile & settings.</Notice>
            </div>
          )}
          {error && <div className="mt-4" role="alert"><Notice tone="bad">{error}</Notice></div>}
          <div className="mt-6 flex justify-between">
            <button className="btn btn-secondary" disabled={current === 0 || (consented && current === 1)} onClick={() => setStep(current - 1)}>Back</button>
            <button className="btn btn-primary" onClick={next}>{current === 3 ? 'See my health check' : 'Continue'}</button>
          </div>
        </Card>
      </div>
    </div>
  );
}
