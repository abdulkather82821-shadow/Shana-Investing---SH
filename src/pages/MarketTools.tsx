/** Risk, allocation and company tools. Company figures belong to the game's invented companies. */
import { useState, type ReactNode } from 'react';
import { Card, NumberField, SelectField, Stat } from '../components/ui.js';
import { BY_SYMBOL, INSTRUMENTS } from '../game/market.js';
import { inr, pct } from '../lib/format.js';

const Box = ({ inputs, children, note }: { inputs: ReactNode; children: ReactNode; note: string }) => (
  <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
    <Card title="Inputs"><div className="space-y-4">{inputs}</div></Card>
    <Card title="Illustration">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">{children}</div>
      <p className="mt-4 text-xs text-slate-500">{note}</p>
    </Card>
  </div>
);

export function RiskReward() {
  const [entry, setEntry] = useState(500);
  const [stop, setStop] = useState(470);
  const [target, setTarget] = useState(575);
  const [capital, setCapital] = useState(100000);
  const [riskPct, setRiskPct] = useState(1);
  const risk = entry - stop;
  const valid = risk > 0 && target > entry;
  const qty = valid ? Math.min(Math.floor((capital * riskPct) / 100 / risk), Math.floor(capital / entry)) : 0;
  return (
    <Box note={valid ? 'A stop is not a guaranteed exit: prices can jump past it. Charges are not included.' : 'For a purchase, the stop must be below the entry and the target above it.'}
      inputs={<><NumberField label="Entry price" prefix="₹" value={entry} onChange={setEntry} /><NumberField label="Stop price" prefix="₹" value={stop} onChange={setStop} /><NumberField label="Target price" prefix="₹" value={target} onChange={setTarget} /><NumberField label="Capital" prefix="₹" value={capital} onChange={setCapital} /><NumberField label="Capital you are willing to lose" suffix="%" value={riskPct} onChange={setRiskPct} max={100} /></>}>
      <Stat label="Reward : risk" value={valid ? `${((target - entry) / risk).toFixed(2)} : 1` : '—'} />
      <Stat label="Position size" value={qty} sub={inr(qty * entry)} />
      <Stat label="Loss at stop" value={inr(qty * risk)} />
      <Stat label="Win rate to break even" value={valid ? pct((risk / (target - stop)) * 100, 0) : '—'} />
    </Box>
  );
}

export function PortfolioReturn() {
  const [w, setW] = useState([50, 30, 20]);
  const [r, setR] = useState([12, 7, 3]);
  const names = ['Shares', 'Debt', 'Cash'];
  const total = w.reduce((a, b) => a + b, 0);
  const result = total ? w.reduce((a, x, i) => a + x * r[i], 0) / total : 0;
  return (
    <Box note="Weighted average of the returns you assumed. It is not a forecast."
      inputs={<>{names.map((n, i) => <div key={n} className="grid grid-cols-2 gap-2"><NumberField label={`${n} weight`} suffix="%" value={w[i]} onChange={(v) => setW(w.map((x, j) => (j === i ? v : x)))} /><NumberField label={`${n} return`} suffix="%" min={-100} value={r[i]} onChange={(v) => setR(r.map((x, j) => (j === i ? v : x)))} /></div>)}</>}>
      <Stat label="Portfolio return" value={pct(result, 2)} />
      <Stat label="Weights add to" value={pct(total, 0)} sub={total === 100 ? undefined : 'Scaled to 100%'} />
    </Box>
  );
}

export function Drawdown() {
  const [peak, setPeak] = useState(120000);
  const [low, setLow] = useState(90000);
  const fall = peak > 0 && low <= peak ? (1 - low / peak) * 100 : NaN;
  return (
    <Box note="The gain needed to recover grows faster than the loss."
      inputs={<><NumberField label="Highest value" prefix="₹" value={peak} onChange={setPeak} /><NumberField label="Lowest value after it" prefix="₹" value={low} onChange={setLow} /></>}>
      <Stat label="Drawdown" value={pct(fall)} />
      <Stat label="Gain needed to recover" value={low > 0 ? pct((peak / low - 1) * 100) : '—'} />
    </Box>
  );
}

export function Allocation() {
  const [age, setAge] = useState(30);
  const [years, setYears] = useState(10);
  const [tolerance, setTolerance] = useState<'low' | 'medium' | 'high'>('medium');
  const [amount, setAmount] = useState(100000);
  const cap = years < 3 ? 0 : Math.max(10, Math.min(80, 100 - age + { low: -25, medium: -5, high: 10 }[tolerance] - (years < 7 ? 20 : 0)));
  const gold = years < 3 ? 0 : 10;
  return (
    <Box note="A rule of thumb for discussion, not personal advice. Keep an emergency fund outside this."
      inputs={<><NumberField label="Age" value={age} onChange={setAge} max={100} /><NumberField label="Years until you need it" value={years} onChange={setYears} /><SelectField label="Comfort with falls" value={tolerance} onChange={setTolerance} options={[{ value: 'low', label: 'Low' }, { value: 'medium', label: 'Medium' }, { value: 'high', label: 'High' }]} /><NumberField label="Amount" prefix="₹" value={amount} onChange={setAmount} /></>}>
      <Stat label="Shares" value={pct(cap, 0)} sub={inr((amount * cap) / 100)} />
      <Stat label="Debt and deposits" value={pct(100 - cap - gold, 0)} sub={inr((amount * (100 - cap - gold)) / 100)} />
      <Stat label="Gold" value={pct(gold, 0)} sub={inr((amount * gold) / 100)} />
    </Box>
  );
}

const COMPANIES = INSTRUMENTS.filter((i) => i.kind === 'stock').map((i) => ({ value: i.symbol, label: i.name }));

export function Compare() {
  const [a, setA] = useState('NILGIRI');
  const [b, setB] = useState('VAIGAI');
  const rows = (s: string) => {
    const c = BY_SYMBOL.get(s)!;
    return [['Sector', c.sector], ['Price-to-earnings', c.eps! > 0 ? (c.base / c.eps!).toFixed(1) : 'Loss-making'], ['Price-to-book', (c.base / c.bvps!).toFixed(1)], ['Return on equity', pct((c.eps! / c.bvps!) * 100)], ['Debt to equity', c.debtToEquity!.toFixed(2)], ['Earnings growth', pct(c.growthPct!, 0)]];
  };
  return (
    <Card title="Compare two game companies">
      <div className="mb-4 grid gap-3 sm:grid-cols-2"><SelectField label="Company A" value={a} onChange={setA} options={COMPANIES} /><SelectField label="Company B" value={b} onChange={setB} options={COMPANIES} /></div>
      <table className="w-full text-sm">
        <tbody>{rows(a).map(([label, v], i) => <tr key={label} className="border-t border-slate-100"><th className="py-2 text-left font-medium text-slate-500">{label}</th><td>{v}</td><td>{rows(b)[i][1]}</td></tr>)}</tbody>
      </table>
      <p className="mt-3 text-xs text-slate-500">Invented fundamentals at the companies’ starting prices. Banks normally show little “debt” here because deposits are their raw material. These ratios do not drive game prices.</p>
    </Card>
  );
}

export function Valuation() {
  const [symbol, setSymbol] = useState('VAIGAI');
  const c = BY_SYMBOL.get(symbol)!;
  const [growth, setGrowth] = useState(10);
  const [discount, setDiscount] = useState(13);
  const [exitPe, setExitPe] = useState(18);
  const future = c.eps! * Math.pow(1 + growth / 100, 5);
  const value = c.eps! > 0 ? (future * exitPe) / Math.pow(1 + discount / 100, 5) : NaN;
  return (
    <Box note="Five-year earnings estimate, discounted back. Small changes in assumptions move the answer a lot; try them. Loss-making companies cannot be valued this way."
      inputs={<><SelectField label="Company" value={symbol} onChange={setSymbol} options={COMPANIES} /><NumberField label="Earnings growth a year" suffix="%" min={-50} value={growth} onChange={setGrowth} /><NumberField label="Your required return" suffix="%" value={discount} onChange={setDiscount} /><NumberField label="P/E in year 5" value={exitPe} onChange={setExitPe} /></>}>
      <Stat label="Estimated value per share" value={inr(value)} />
      <Stat label="Starting price" value={inr(c.base)} />
      <Stat label="Difference" value={pct((value / c.base - 1) * 100, 0)} />
    </Box>
  );
}
