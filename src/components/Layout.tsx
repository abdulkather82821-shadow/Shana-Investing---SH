import { Suspense, useEffect, useState } from 'react';
import { GameProvider } from '../game/GameContext.js';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router';
import { useApp } from '../state/AppContext.js';

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2 font-display text-lg font-extrabold">
      <img src="/favicon.svg" alt="" className="size-8" />
      <span className={light ? 'text-white' : 'text-navy-900'}>
        Shana <span className={light ? 'text-gold' : 'text-emerald-brand'}>Investing</span>
      </span>
    </span>
  );
}

const PLAY = [
  ['/app/play', 'Trading floor', '◈'],
  ['/app/play/trade', 'Trade', '⇅'],
  ['/app/play/missions', 'Missions', '★'],
  ['/app/play/doctor', 'Game doctor', '✚'],
  ['/app/play/modes', 'Play modes', '⚔'],
] as const;

const NAV = [
  ['/app', 'Money dashboard', '▦'],
  ['/app/advisor', 'Money guide', '✦'],
  ['/app/research', 'Research', '⌕'],
  ['/app/portfolio', 'Portfolio doctor', '◔'],
  ['/app/risk', 'Risk analyser', '⚑'],
  ['/app/calculators', 'Calculators', '∑'],
  ['/app/learn', 'Learning centre', '▤'],
  ['/app/recovery', 'Mistake recovery', '↻'],
  ['/app/settings', 'Profile & settings', '⚙'],
] as const;

export const Disclosure = () => (
  <p className="text-xs leading-relaxed text-slate-500">
    Shana Investing is an education, research and decision-support tool. It is <strong>not</strong> a SEBI-registered Investment Adviser or Research Analyst, does not execute real trades and earns no commission. The game uses an invented market and virtual money.
    Investments are subject to market risks; past performance does not indicate future returns.{' '}
    <Link className="link" to="/disclosures">Disclosures</Link> · <Link className="link" to="/privacy">Privacy</Link>
  </p>
);

export default function Layout() {
  const { data, signOut, saveError } = useApp();
  const [open, setOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  useEffect(() => {
    setOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);

  const nav = (
    <nav aria-label="Main" className="space-y-1">
      {[...PLAY, ...NAV].map(([to, label, icon]) => (
        <NavLink key={to} to={to} end={to === '/app' || to === '/app/play'} className={({ isActive }) => `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'text-slate-300 hover:bg-white/5 hover:text-white'}`}>
          <span aria-hidden className="w-4 text-center text-gold">{icon}</span>
          {label}
        </NavLink>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen lg:flex">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col overflow-y-auto bg-navy-900 p-4 lg:flex">
        <Link to="/app" className="px-2 py-2"><Logo light /></Link>
        <div className="mt-6 flex-1">{nav}</div>
        <button className="rounded-lg px-3 py-2 text-left text-sm text-slate-300 hover:bg-white/5" onClick={() => signOut().then(() => navigate('/'))}>
          Sign out{data?.displayName ? ` (${data.displayName})` : ''}
        </button>
      </aside>
      <header className="sticky top-0 z-20 flex items-center justify-between bg-navy-900 px-4 py-3 lg:hidden">
        <Link to="/app"><Logo light /></Link>
        <button className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white" aria-expanded={open} onClick={() => setOpen(!open)}>
          {open ? 'Close' : 'Menu'}
        </button>
      </header>
      {open && (
        <div className="fixed inset-x-0 top-14 bottom-0 z-20 overflow-y-auto bg-navy-900 p-4 lg:hidden">
          {nav}
          <button className="mt-4 px-3 py-2 text-sm text-slate-300" onClick={() => signOut().then(() => navigate('/'))}>Sign out</button>
        </div>
      )}
      <div className="min-w-0 flex-1">
        {data?.isDemo && (
          <div className="bg-gold-light px-4 py-2 text-center text-sm font-medium text-navy-900">
            Demo mode — all figures are synthetic examples and nothing is saved. <Link to="/signup" className="link" onClick={() => void signOut()}>Create your account</Link>
          </div>
        )}
        {saveError && <div role="alert" className="bg-red-600 px-4 py-2 text-center text-sm text-white">{saveError}</div>}
        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:py-8">
          <GameProvider>
            <Suspense fallback={<p className="text-slate-500">Loading…</p>}>
              <Outlet />
            </Suspense>
          </GameProvider>
          <footer className="mt-10 border-t border-slate-200 pt-4"><Disclosure /></footer>
        </main>
      </div>
    </div>
  );
}
