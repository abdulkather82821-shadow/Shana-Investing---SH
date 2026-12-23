import { Component, lazy, type ReactNode } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import Layout from './components/Layout.js';
import { useApp } from './state/AppContext.js';
import { hasConsent } from './lib/types.js';
import Landing from './pages/Landing.js';
import Auth from './pages/Auth.js';
import Onboarding from './pages/Onboarding.js';
import Dashboard from './pages/Dashboard.js';
import Advisor from './pages/Advisor.js';
import Research from './pages/Research.js';
import Portfolio from './pages/Portfolio.js';
import Risk from './pages/Risk.js';
import Calculators from './pages/Calculators.js';
import Learn from './pages/Learn.js';
import Recovery from './pages/Recovery.js';
import Settings from './pages/Settings.js';
import { Disclosures, Privacy } from './pages/Legal.js';

const Hub = lazy(() => import('./pages/game/Hub.js'));
const Trade = lazy(() => import('./pages/game/Trade.js'));
const Missions = lazy(() => import('./pages/game/Missions.js'));
const GameDoctor = lazy(() => import('./pages/game/Doctor.js'));
const Modes = lazy(() => import('./pages/game/Modes.js'));

class ErrorBoundary extends Component<{ children: ReactNode }, { error: boolean }> {
  state = { error: false };
  static getDerivedStateFromError() {
    return { error: true };
  }
  render() {
    return this.state.error ? (
      <div className="p-10 text-center">
        <h1 className="text-xl font-bold">Something went wrong on this screen.</h1>
        <p className="mt-2 text-slate-600">Your saved data is not affected.</p>
        <a className="link" href="/">Reload</a>
      </div>
    ) : (
      this.props.children
    );
  }
}

/** Signed in and core consent given; otherwise go to sign-in or onboarding. */
function Protected({ children }: { children: ReactNode }) {
  const { data, restoring } = useApp();
  const { pathname } = useLocation();
  if (restoring) return <p className="p-10 text-center text-slate-500">Loading…</p>;
  if (!data) return <Navigate to="/signin" replace state={{ from: pathname }} />;
  if (!hasConsent(data, 'core')) return <Navigate to="/onboarding" replace />;
  return children;
}

export default function App() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary key={pathname.startsWith('/app') ? '/app' : pathname}>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/signin" element={<Auth mode="signin" />} />
        <Route path="/signup" element={<Auth mode="signup" />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/privacy" element={<Privacy />} />
        <Route path="/disclosures" element={<Disclosures />} />
        <Route path="/app" element={<Protected><Layout /></Protected>}>
          <Route index element={<Dashboard />} />
          <Route path="play" element={<Hub />} />
          <Route path="play/trade" element={<Trade />} />
          <Route path="play/missions" element={<Missions />} />
          <Route path="play/doctor" element={<GameDoctor />} />
          <Route path="play/modes" element={<Modes />} />
          <Route path="advisor" element={<Advisor />} />
          <Route path="research" element={<Research />} />
          <Route path="portfolio" element={<Portfolio />} />
          <Route path="risk" element={<Risk />} />
          <Route path="calculators" element={<Calculators />} />
          <Route path="learn" element={<Learn />} />
          <Route path="recovery" element={<Recovery />} />
          <Route path="settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<div className="p-10 text-center"><h1 className="text-xl font-bold">Page not found</h1><Link className="link" to="/">Go home</Link></div>} />
      </Routes>
    </ErrorBoundary>
  );
}
