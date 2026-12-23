import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { Card, Notice, NumberField, PageHeader, SelectField, Stat, TextField, YearBars } from '../components/ui.js';
import * as f from '../lib/finance.js';
import { inr, pct, today } from '../lib/format.js';
import { Allocation, Compare, Drawdown, PortfolioReturn, RiskReward, Valuation } from './MarketTools.js';

/** Runs a calculation and shows a friendly message instead of NaN for impossible inputs. */
function Safe({ calc }: { calc: () => ReactNode }) {
  try {
    return <>{calc()}</>;
  } catch (e) {
    return <Notice tone="warn">{(e as Error).message}</Notice>;
  }
}

const Layout = ({ inputs, result, note }: { inputs: ReactNode; result: () => ReactNode; note: string }) => (
  <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
    <Card title="Inputs"><div className="space-y-4">{inputs}</div></Card>
    <Card title="Illustration">
      <Safe calc={result} />
      <p className="mt-4 text-xs text-slate-500">{note}</p>
    </Card>
  </div>
);
const Stats = ({ children }: { children: ReactNode }) => <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-3">{children}</div>;
const HYPOTHETICAL = 'Hypothetical projection using your assumed rate. Not actual or guaranteed; real returns vary and can be negative. Taxes and costs not included.';

function Sip() {
  const [m, setM] = useState(500);
  const [r, setR] = useState(10);
  const [y, setY] = useState(10);
  const [s, setS] = useState(0);
  const [inf, setInf] = useState(6);
  return (
    <Layout
      note={HYPOTHETICAL + ' Instalments at the start of each month.'}
      inputs={<><NumberField label="Monthly investment" prefix="₹" value={m} onChange={setM} /><NumberField label="Assumed annual return" suffix="%" value={r} onChange={setR} max={50} /><NumberField label="Duration" suffix="years" value={y} onChange={setY} max={60} /><NumberField label="Yearly step-up" suffix="%" value={s} onChange={setS} max={100} /><NumberField label="Assumed inflation" suffix="%" value={inf} onChange={setInf} max={50} /></>}
      result={() => {
        const x = f.sipFutureValue(m, r, Math.round(y * 12), s);
        return (
          <>
            <Stats><Stat label="You invest" value={inr(x.invested)} /><Stat label="Possible value" value={inr(x.value)} tone="good" /><Stat label="In today’s money" value={inr(x.value / Math.pow(1 + inf / 100, y))} /></Stats>
            {x.yearly.length > 0 && <YearBars rows={x.yearly.map((q) => ({ label: String(q.year), base: q.invested, total: q.value }))} baseLabel="Invested" extraLabel="Hypothetical gain" format={inr} />}
            <p className="mt-3 text-sm text-slate-600">If returns were 0%, you would have about {inr(x.invested)}. If markets fell, less.</p>
          </>
        );
      }}
    />
  );
}

function LumpSum() {
  const [p, setP] = useState(10000);
  const [r, setR] = useState(10);
  const [y, setY] = useState(5);
  return (
    <Layout note={HYPOTHETICAL}
      inputs={<><NumberField label="One-time investment" prefix="₹" value={p} onChange={setP} /><NumberField label="Assumed annual return" suffix="%" value={r} onChange={setR} max={50} min={-50} /><NumberField label="Duration" suffix="years" value={y} onChange={setY} max={60} /></>}
      result={() => { const x = f.lumpSumFutureValue(p, r, y); return <Stats><Stat label="Invested" value={inr(p)} /><Stat label="Possible value" value={inr(x.value)} tone={x.gain >= 0 ? 'good' : 'bad'} /><Stat label="Change" value={inr(x.gain)} /></Stats>; }}
    />
  );
}

function Compound() {
  const [p, setP] = useState(10000);
  const [r, setR] = useState(7.1);
  const [y, setY] = useState(5);
  const [n, setN] = useState('4');
  return (
    <Layout note="For contracted-rate deposits. Actual bank rounding, day counts, TDS and tax may differ."
      inputs={<><NumberField label="Principal" prefix="₹" value={p} onChange={setP} /><NumberField label="Interest rate" suffix="% p.a." value={r} onChange={setR} max={50} /><NumberField label="Years" value={y} onChange={setY} max={60} /><SelectField label="Compounding" value={n} onChange={setN} options={[{ value: '1', label: 'Yearly' }, { value: '2', label: 'Half-yearly' }, { value: '4', label: 'Quarterly' }, { value: '12', label: 'Monthly' }, { value: '365', label: 'Daily' }]} /></>}
      result={() => { const x = f.compoundInterest(p, r, y, Number(n)); return <Stats><Stat label="Maturity amount" value={inr(x.amount)} tone="good" /><Stat label="Interest" value={inr(x.interest)} /><Stat label="Effective annual rate" value={pct(x.effectiveAnnualPct, 2)} /></Stats>; }}
    />
  );
}

function Real() {
  const [n, setN] = useState(7);
  const [i, setI] = useState(6.17);
  const [t, setT] = useState(30);
  const [amt, setAmt] = useState(100000);
  const [y, setY] = useState(10);
  return (
    <Layout note="Default inflation is CPI for November 2026 (6.17%, MoSPI). Future inflation is unknown. Tax is applied simply to the full return."
      inputs={<><NumberField label="Return before tax" suffix="%" value={n} onChange={setN} min={-50} max={50} /><NumberField label="Tax on returns" suffix="%" value={t} onChange={setT} max={60} /><NumberField label="Inflation" suffix="%" value={i} onChange={setI} max={50} /><NumberField label="Amount" prefix="₹" value={amt} onChange={setAmt} /><NumberField label="Years" value={y} onChange={setY} max={60} /></>}
      result={() => { const after = n > 0 ? n * (1 - t / 100) : n; const real = f.realReturnPct(after, i); return (<><Stats><Stat label="After-tax return" value={pct(after, 2)} /><Stat label="Real return" value={pct(real, 2)} tone={real < 0 ? 'bad' : 'good'} /><Stat label="Buying power later" value={inr(amt * Math.pow(1 + real / 100, y))} sub="in today’s money" /></Stats>{real < 0 && <Notice tone="warn">At these assumptions your money loses purchasing power.</Notice>}</>); }}
    />
  );
}

function Cagr() {
  const [a, setA] = useState(10000);
  const [b, setB] = useState(16105);
  const [y, setY] = useState(5);
  return (
    <Layout note="CAGR smooths out ups and downs; it is not the return earned each year, and past CAGR does not predict future returns."
      inputs={<><NumberField label="Starting value" prefix="₹" value={a} onChange={setA} /><NumberField label="Ending value" prefix="₹" value={b} onChange={setB} /><NumberField label="Years" value={y} onChange={setY} max={100} /></>}
      result={() => <Stats><Stat label="CAGR" value={pct(f.cagrPct(a, b, y), 2)} /><Stat label="Absolute return" value={pct(((b - a) / a) * 100, 2)} /></Stats>}
    />
  );
}

function Xirr() {
  const [rows, setRows] = useState([
    { date: '2024-01-01', amount: '-10000' },
    { date: '2025-01-01', amount: '-10000' },
    { date: today(), amount: '24000' },
  ]);
  const set = (i: number, patch: Partial<(typeof rows)[0]>) => setRows(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  return (
    <Layout note="Enter money you invested as negative, and withdrawals or today’s value as positive. Example values shown — replace them with yours."
      inputs={<>{rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
          <TextField label={`Date ${i + 1}`} type="date" value={r.date} onChange={(v) => set(i, { date: v })} />
          <TextField label="Amount ₹" type="number" value={r.amount} onChange={(v) => set(i, { amount: v })} />
          <button aria-label={`Remove row ${i + 1}`} className="btn btn-secondary" onClick={() => setRows(rows.filter((_, j) => j !== i))}>✕</button>
        </div>
      ))}<button className="btn btn-secondary w-full" onClick={() => setRows([...rows, { date: today(), amount: '' }])}>+ Add cash flow</button></>}
      result={() => <Stats><Stat label="XIRR (annualised)" value={pct(f.xirrPct(rows.filter((r) => r.amount !== '').map((r) => ({ date: r.date, amount: Number(r.amount) }))), 2)} /></Stats>}
    />
  );
}

function Emi() {
  const [p, setP] = useState(100000);
  const [r, setR] = useState(12);
  const [y, setY] = useState(3);
  return (
    <Layout note="Reducing-balance method. Lenders may add fees, insurance or use different rounding — check the Key Fact Statement."
      inputs={<><NumberField label="Loan amount" prefix="₹" value={p} onChange={setP} /><NumberField label="Interest rate" suffix="% p.a." value={r} onChange={setR} max={100} /><NumberField label="Tenure" suffix="years" value={y} onChange={setY} max={40} /></>}
      result={() => { const x = f.loanEmi(p, r, Math.round(y * 12)); return (<><Stats><Stat label="Monthly EMI" value={inr(x.emi)} /><Stat label="Total interest" value={inr(x.totalInterest)} tone="warn" /><Stat label="Total paid" value={inr(x.totalPaid)} /></Stats><div className="max-h-72 overflow-auto"><table className="w-full text-sm"><thead><tr className="border-b text-left text-slate-500"><th>Year</th><th>Principal</th><th>Interest</th><th>Balance</th></tr></thead><tbody>{x.yearly.map((q) => <tr key={q.year} className="border-b border-slate-100"><td className="py-1.5">{q.year}</td><td>{inr(q.principalPaid)}</td><td>{inr(q.interestPaid)}</td><td>{inr(q.balance)}</td></tr>)}</tbody></table></div></>); }}
    />
  );
}

function Emergency() {
  const [e, setE] = useState(15000);
  const [m, setM] = useState(6);
  const [c, setC] = useState(10000);
  const [s, setS] = useState(2000);
  return (
    <Layout note="Includes EMIs in essential expenses. Keep this money accessible, not in shares."
      inputs={<><NumberField label="Monthly essential expenses + EMIs" prefix="₹" value={e} onChange={setE} /><NumberField label="Months of cover" value={m} onChange={setM} min={1} max={36} /><NumberField label="Already saved" prefix="₹" value={c} onChange={setC} /><NumberField label="You can add monthly" prefix="₹" value={s} onChange={setS} /></>}
      result={() => { const x = f.emergencyFundPlan(e, m, c, s); return <Stats><Stat label="Target" value={inr(x.target)} /><Stat label="Still needed" value={inr(x.gap)} /><Stat label="Time to reach" value={x.monthsToTarget === 0 ? 'Done 🎉' : x.monthsToTarget == null ? 'Add monthly savings' : `${x.monthsToTarget} months`} sub={`${x.coveredMonths.toFixed(1)} months covered now`} /></Stats>; }}
    />
  );
}

function Retirement() {
  const [v, setV] = useState({ age: 30, retireAge: 60, lifeExpectancy: 85, monthlyExpenseToday: 20000, inflationPct: 6, preReturnPct: 10, postReturnPct: 7, existingCorpus: 0 });
  const n = (k: keyof typeof v, label: string, prefix?: string, suffix?: string) => <NumberField label={label} prefix={prefix} suffix={suffix} value={v[k]} onChange={(x) => setV((o) => ({ ...o, [k]: x }))} />;
  return (
    <Layout note="Very sensitive to assumptions: try lower returns and higher inflation. Excludes pension, EPF, NPS, tax and medical shocks unless added to existing savings."
      inputs={<>{n('age', 'Current age')}{n('retireAge', 'Retire at')}{n('lifeExpectancy', 'Plan until age')}{n('monthlyExpenseToday', 'Monthly expenses (today)', '₹')}{n('inflationPct', 'Inflation', undefined, '%')}{n('preReturnPct', 'Return before retirement', undefined, '%')}{n('postReturnPct', 'Return after retirement', undefined, '%')}{n('existingCorpus', 'Retirement savings now', '₹')}</>}
      result={() => { const x = f.retirementPlan(v); return <Stats><Stat label="Monthly expense at retirement" value={inr(x.monthlyExpenseAtRetirement)} /><Stat label="Corpus needed" value={inr(x.corpus)} /><Stat label="Monthly saving needed" value={inr(x.monthlySip)} tone="good" sub={`for ${x.yearsToRetire} years`} /></Stats>; }}
    />
  );
}

function Goal() {
  const [c, setC] = useState(200000);
  const [i, setI] = useState(6);
  const [y, setY] = useState(5);
  const [r, setR] = useState(8);
  const [e, setE] = useState(0);
  return (
    <Layout note={HYPOTHETICAL}
      inputs={<><NumberField label="Goal cost today" prefix="₹" value={c} onChange={setC} /><NumberField label="Inflation" suffix="%" value={i} onChange={setI} max={30} /><NumberField label="Years until needed" value={y} onChange={setY} max={50} /><NumberField label="Assumed return" suffix="%" value={r} onChange={setR} max={30} /><NumberField label="Already saved" prefix="₹" value={e} onChange={setE} /></>}
      result={() => { const x = f.goalPlan(c, i, y, r, e); return (<><Stats><Stat label="Future cost" value={inr(x.target)} /><Stat label="Monthly investment" value={inr(x.monthly)} tone="good" /><Stat label="You would put in" value={inr(x.totalContributed)} /></Stats>{y < 3 && r > 8 && <Notice tone="warn">For goals under 3 years, assuming high returns is risky. Consider safer options and a lower rate.</Notice>}</>); }}
    />
  );
}

const CALCS = { sip: ['SIP', Sip], lumpsum: ['Lump sum', LumpSum], compound: ['Compound interest', Compound], real: ['Inflation-adjusted', Real], cagr: ['CAGR', Cagr], xirr: ['XIRR', Xirr], emi: ['Loan EMI', Emi], emergency: ['Emergency fund', Emergency], retirement: ['Retirement', Retirement], goal: ['Goal planner', Goal], riskreward: ['Risk / reward', RiskReward], portfolio: ['Portfolio return', PortfolioReturn], drawdown: ['Drawdown', Drawdown], allocation: ['Allocation', Allocation], compare: ['Compare companies', Compare], valuation: ['Valuation', Valuation] } as const;

export default function Calculators() {
  const [params, setParams] = useSearchParams();
  const key = (params.get('c') ?? 'sip') as keyof typeof CALCS;
  const [, Calc] = CALCS[key] ?? CALCS.sip;
  return (
    <div>
      <PageHeader title="Calculators" subtitle="Change the assumptions and see how sensitive the outcome is." />
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries(CALCS).map(([k, [label]]) => (
          <button key={k} aria-pressed={k === key} className={`btn ${k === key ? 'bg-navy-900 text-white' : 'btn-secondary'}`} onClick={() => setParams({ c: k })}>{label}</button>
        ))}
      </div>
      <Calc />
    </div>
  );
}
