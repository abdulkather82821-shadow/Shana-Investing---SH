import { Link, useNavigate } from 'react-router';
import { Disclosure, Logo } from '../components/Layout.js';
import { useApp } from '../state/AppContext.js';

const FEATURES = [
  ['Trade without risking a rupee', 'Market, limit and stop orders with spreads, slippage and charges, in a clearly labelled simulated market.'],
  ['Crisis simulator and challenges', 'Hypothetical crashes, rate shocks and frozen markets. Compare replay-verified scores with friends.'],
  ['Know where you stand', 'A transparent financial health check: emergency fund, debt, surplus and protection — every point explained.'],
  ['Ask, without jargon', 'A money guide that asks before it suggests, explains risks, and calls out “double your money” claims.'],
  ['Portfolio doctor', 'Spot concentration, overlapping funds, high fees and money that may be needed too soon.'],
  ['Honest calculators', 'SIP, EMI, XIRR, retirement and more — clearly labelled as illustrations, never promises.'],
  ['Research with sources', 'Dated rates from official releases and end-of-day mutual fund NAVs from AMFI.'],
  ['Recover from mistakes', 'A calm plan after panic selling, tips or borrowed-money trades — not another risky bet.'],
];

export default function Landing() {
  const { data, startDemo } = useApp();
  const navigate = useNavigate();
  const demo = () => {
    startDemo();
    navigate('/app');
  };
  return (
    <div>
      <div className="bg-navy-900 text-white">
        <header className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 sm:px-6">
          <Logo light />
          <div className="flex items-center gap-2">
            {data ? (
              <Link to="/app" className="btn btn-primary">Open dashboard</Link>
            ) : (
              <>
                <Link to="/signin" className="btn text-slate-200 hover:text-white">Sign in</Link>
                <Link to="/signup" className="btn btn-primary hidden sm:inline-flex">Create account</Link>
              </>
            )}
          </div>
        </header>
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pb-20 pt-10 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:pt-16">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.18em] text-gold">A market strategy game for India’s first-time investors</p>
            <h1 className="mt-4 text-4xl font-extrabold leading-tight sm:text-5xl">Play the market. Master the money. Understand the risk.</h1>
            <p className="mt-5 max-w-xl text-lg text-slate-300">
              Start with ₹1,00,000 of virtual cash in an invented market, survive crashes, finish missions and level up. Then use the money tools for your real life. No hot tips, no real trading, no live exchange data.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/signup" className="btn btn-primary px-6 py-3 text-base">Start your health check</Link>
              <button onClick={demo} className="btn border border-white/25 px-6 py-3 text-base text-white hover:bg-white/10">Try a demo (synthetic data)</button>
            </div>
          </div>
          <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
            <p className="font-display text-lg font-bold">The order that protects you</p>
            <ol className="mt-4 space-y-3">
              {['Spend less than you earn', 'Build an emergency fund', 'Clear high-interest debt', 'Insure health and dependants', 'Invest for goals, matched to time'].map((s, i) => (
                <li key={s} className="flex items-center gap-4 rounded-xl bg-navy-800/80 px-4 py-3">
                  <span className="grid size-8 shrink-0 place-items-center rounded-full border border-gold text-sm font-bold text-gold">{i + 1}</span>
                  <span>{s}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </div>
      <main className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-extrabold sm:text-3xl">Built for careful decisions</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FEATURES.map(([t, d]) => (
            <div key={t} className="rounded-2xl border border-slate-200 bg-white p-6">
              <div className="h-1 w-10 rounded bg-gold" />
              <h3 className="mt-4 text-lg font-bold">{t}</h3>
              <p className="mt-2 text-sm text-slate-600">{d}</p>
            </div>
          ))}
        </div>
        <div className="mt-12 rounded-2xl bg-navy-900 p-8 text-white">
          <h2 className="text-xl font-bold">What we will never do</h2>
          <ul className="mt-4 grid gap-2 text-slate-300 sm:grid-cols-2">
            <li>✕ Promise guaranteed returns</li>
            <li>✕ Invent prices, balances or performance</li>
            <li>✕ Push products for commission</li>
            <li>✕ Trade on your behalf</li>
          </ul>
        </div>
        <footer className="mt-10 border-t border-slate-200 pt-4"><Disclosure /></footer>
      </main>
    </div>
  );
}
