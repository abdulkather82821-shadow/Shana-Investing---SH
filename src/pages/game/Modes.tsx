import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useGame } from '../../game/GameContext.js';
import { goalResult, metrics, MIN_RANKED_DAYS } from '../../game/analytics.js';
import { encodeResult, evaluate, verifyResult } from '../../game/challenge.js';
import { DEFAULT_CHARGES, newRun, type Charges } from '../../game/engine.js';
import { LIVE_BLOCKERS, SCENARIOS, type Scenario } from '../../game/market.js';
import { LESSONS } from '../../data/lessons.js';
import { pct } from '../../lib/format.js';
import { useApp } from '../../state/AppContext.js';
import { GameShell, Panel } from './shared.js';

const CHARGE_LABELS: Record<keyof Charges, string> = { brokeragePct: 'Brokerage %', brokerageMax: 'Brokerage cap ₹', sttPct: 'STT shares %', sttEtfSellPct: 'STT ETF sell %', exchangePct: 'Exchange %', sebiPct: 'SEBI %', stampBuyPct: 'Stamp duty (buy) %', gstPct: 'GST %' };

export default function Modes() {
  const g = useGame();
  const navigate = useNavigate();
  const { data } = useApp();
  const [charges, setCharges] = useState<Charges>(g.run.charges);
  const [code, setCode] = useState('');
  const [rivals, setRivals] = useState<ReturnType<typeof verifyResult>[]>([]);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const quiz = Object.fromEntries(LESSONS.filter((l) => data?.lessonsDone.includes(l.id)).map((l) => [l.id, l.quiz.answer]));
  const mine = evaluate(g.market, g.sim, quiz);
  const goal = goalResult(g.run.scenario, metrics(g.market, g.sim), g.sim);
  const myCode = encodeResult({ run: g.run, name: data?.displayName ?? 'Player', quiz });
  const standard = JSON.stringify(g.run.charges) === JSON.stringify(DEFAULT_CHARGES);

  const start = (s: Scenario) => {
    g.switchTo(s.id);
    navigate('/app/play');
  };
  const card = (s: Scenario) => (
    <li key={s.id} className="rounded-lg border border-white/10 p-3">
      <p className="font-semibold text-white">{s.name} {s.days && <span className="text-xs text-slate-400">· {s.days} sessions</span>}</p>
      <p className="text-sm">{s.brief}</p>
      {s.lesson && <p className="mt-1 text-xs text-slate-400">Lesson: {s.lesson}</p>}
      <div className="mt-2 flex gap-2">
        <button className="gbtn gbtn-go" disabled={g.run.scenario === s.id} onClick={() => start(s)}>{g.run.scenario === s.id ? 'Playing now' : g.game.runs[s.id] ? 'Resume' : 'Start'}</button>
        {(g.game.runs[s.id] || g.run.scenario === s.id) && <button className="gbtn" onClick={() => confirm(`Restart ${s.name}? Its holdings and history are erased.`) && g.restart(s.id)}>Restart</button>}
      </div>
    </li>
  );

  return (
    <GameShell title="Play modes">
      {goal && (
        <Panel title={`Goal: ${g.market.scenario.name}`} className="mb-3">
          <ul className="text-sm">{goal.checks.map((c) => <li key={c.label}>{c.ok ? '✅' : '⬜'} {c.label}</li>)}</ul>
          <p className="mt-2 text-sm font-semibold text-white">{goal.finished ? (goal.won ? 'Challenge won.' : 'Challenge not met. Restart to try a new market.') : `${g.sim.state.snapshots.length} of ${g.market.scenario.days} sessions done.`}</p>
        </Panel>
      )}
      <div className="grid gap-3 lg:grid-cols-2">
        <Panel title="Career and portfolio challenges"><ul className="space-y-2">{SCENARIOS.filter((s) => s.mode !== 'crisis').map(card)}</ul></Panel>
        <Panel title="Crisis simulator (hypothetical)"><ul className="space-y-2">{SCENARIOS.filter((s) => s.mode === 'crisis').map(card)}</ul></Panel>
      </div>

      <Panel title="Multiplayer: compare verified results" className="mt-3">
        <p className="text-sm">Send your result code to friends and paste theirs here. The app replays every action to recompute the score, so a claimed score is never trusted. Ranking needs {MIN_RANKED_DAYS} sessions and standard charges. Replay proves every trade was legal at the market’s prices, not that it was made without hindsight: someone can practise or edit a seed they already know. Treat this as friendly competition.</p>
        <p className="mt-2 text-sm text-white">Your score: <strong data-testid="my-score">{mine.score.total}/100</strong> {mine.score.ranked ? '' : `(unranked until ${MIN_RANKED_DAYS} sessions)`}{!standard && ' · custom charges: others will re-score you with standard charges'}</p>
        <ul className="mt-1 flex flex-wrap gap-2 text-xs">{mine.score.parts.map((p) => <li key={p.id} className="chip">{p.id} {Math.round(p.value)} × {p.weight}%</li>)}</ul>
        <label className="flabel mt-3">My result code<textarea className="field h-16 font-mono text-[10px]" readOnly value={myCode} /></label>
        <button className="gbtn" onClick={() => void navigator.clipboard?.writeText(myCode).then(() => setCopied(true))}>{copied ? 'Copied' : 'Copy code'}</button>
        <label className="flabel mt-3">Friend’s result code<textarea className="field h-16 font-mono text-[10px]" value={code} onChange={(e) => setCode(e.target.value)} /></label>
        <button className="gbtn gbtn-go" disabled={!code.trim()} onClick={() => { try { const r = verifyResult(code); setRivals((x) => [...x, r]); setCode(''); setError(''); } catch (e) { setError((e as Error).message); } }}>Verify and add</button>
        {error && <p role="alert" className="mt-2 text-sm text-down">{error}</p>}
        {rivals.length > 0 && (
          <div className="mt-3 overflow-x-auto">
            <table className="gtable">
              <thead><tr><th>Player</th><th>Account</th><th>Score</th><th>Return</th><th>Drawdown</th><th>Sessions</th></tr></thead>
              <tbody>
                {[{ name: 'You', scenario: g.run.scenario, seed: g.run.seed, ...mine }, ...rivals].sort((a, b) => Number(b.score.ranked) - Number(a.score.ranked) || b.score.total - a.score.total).map((r, i) => (
                  <tr key={i}><td>{r.name}</td><td>{r.scenario}{r.seed !== g.run.seed && ' (different market)'}</td><td>{r.score.ranked ? r.score.total : `${r.score.total} unranked`}</td><td>{pct(r.metrics.totalReturnPct)}</td><td>{pct(r.metrics.maxDrawdownPct)}</td><td>{r.metrics.days}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {rivals.length > 0 && rivals[rivals.length - 1].seed !== g.run.seed && (
          <button className="gbtn mt-2" onClick={() => { const r = rivals[rivals.length - 1]; if (confirm('Start a new account on your friend’s market? Your current account of this type is replaced.')) g.playSeed(newRun(r.seed, r.scenario)); }}>Play the same market as the latest rival</button>
        )}
      </Panel>

      <div className="mt-3 grid gap-3 lg:grid-cols-2">
        <Panel title="Live market mode: locked">
          <p className="text-sm">Setup required. No live provider is configured, and this app will not pretend otherwise.</p>
          <ul className="mt-2 list-disc pl-5 text-xs text-slate-400">{LIVE_BLOCKERS.map((b) => <li key={b}>{b}</li>)}</ul>
          <p className="mt-3 text-sm font-semibold text-white">Historical replay: locked</p>
          <p className="text-xs text-slate-400">Needs real prices at least 30 days old under a data agreement. None is in place, and invented prices are not presented as history.</p>
        </Panel>
        <Panel title="Game settings">
          <p className="mb-2 text-xs text-slate-400">Charges are fixed when an account starts, so changing them restarts this one.</p>
          <div className="grid grid-cols-2 gap-2">
            {(Object.keys(CHARGE_LABELS) as (keyof Charges)[]).map((k) => (
              <label key={k} className="flabel">{CHARGE_LABELS[k]}<input className="field" type="number" min={0} step="any" value={charges[k]} onChange={(e) => setCharges({ ...charges, [k]: Math.max(0, Number(e.target.value) || 0) })} /></label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            <button className="gbtn" onClick={() => confirm('Restart this account with these charges?') && g.restart(g.run.scenario, charges)}>Apply and restart account</button>
            <button className="gbtn" onClick={() => setCharges(DEFAULT_CHARGES)}>Standard charges</button>
          </div>
          <p className="mt-4 text-xs text-slate-400">Connection-loss drill: see how the game behaves when prices stop arriving.</p>
          <button className="gbtn mt-1" onClick={() => g.setConnected(!g.connected)}>{g.connected ? 'Disconnect price feed' : 'Reconnect price feed'}</button>
        </Panel>
      </div>
    </GameShell>
  );
}
