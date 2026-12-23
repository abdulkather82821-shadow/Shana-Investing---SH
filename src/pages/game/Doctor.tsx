import { useState } from 'react';
import { useGame } from '../../game/GameContext.js';
import { exposure, mentor, metrics } from '../../game/analytics.js';
import { askAi } from '../../lib/api.js';
import { pct } from '../../lib/format.js';
import { hasConsent } from '../../lib/types.js';
import { useApp } from '../../state/AppContext.js';
import { Figure, GameShell, Panel } from './shared.js';

export default function Doctor() {
  const g = useGame();
  const { ai, data, session } = useApp();
  const m = metrics(g.market, g.sim);
  const report = mentor(g.market, g.sim);
  const sectors = exposure(m.rows.map((r) => ({ symbol: r.symbol, value: r.value })));
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const canAsk = ai.enabled && !!data && hasConsent(data, 'ai');

  const ask = async () => {
    setBusy(true);
    try {
      const context = `GAME with an invented market and virtual money, as of ${report.asOf}. ${report.insights.map((i) => `${i.kind}: ${i.text}`).join(' ')}`.slice(0, 1000);
      const res = await askAi({ messages: [{ role: 'user', content: question }], context }, (await session?.accessToken?.()) ?? null);
      setAnswer(res.answer);
    } catch (e) {
      setAnswer((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <GameShell title="Portfolio doctor">
      <div className="panel mb-3 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Figure label="Max drawdown" value={pct(m.maxDrawdownPct)} />
        <Figure label="Volatility (annualised)" value={m.days >= 5 ? pct(m.volatilityPct) : '—'} sub={`${m.days} sessions`} />
        <Figure label="Consistency" value={m.investedDays ? pct(m.consistencyPct, 0) : '—'} sub="Invested sessions without a loss" />
        <Figure label="Charges paid" value={`₹${m.feesPaid.toFixed(2)}`} />
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Findings" className="lg:col-span-2">
          <ul className="space-y-2 text-sm">
            {report.insights.map((i) => <li key={i.text}><span className="chip">{i.kind}</span> {i.text}</li>)}
          </ul>
          <p className="mt-3 text-[11px] text-slate-400">Source: {report.source}, {report.asOf}. Rule-based analysis of this game only; not advice about real investments.</p>
        </Panel>
        <Panel title="Sector exposure">
          {sectors.length === 0 ? <p className="text-sm text-slate-400">Nothing invested.</p> : sectors.map(([s, w]) => (
            <div key={s} className="mb-2 text-sm">
              <p className="flex justify-between"><span>{s}</span><span>{pct(w * 100, 0)}</span></p>
              <div className="h-1.5 rounded bg-white/10"><div className="h-full rounded bg-gold" style={{ width: `${w * 100}%` }} /></div>
            </div>
          ))}
        </Panel>
      </div>
      <Panel title="Ask the AI mentor" className="mt-3">
        {canAsk ? (
          <>
            <label className="flabel">Your question<input className="field" value={question} maxLength={500} onChange={(e) => setQuestion(e.target.value)} /></label>
            <button className="gbtn gbtn-go" disabled={busy || !question.trim()} onClick={() => void ask()}>{busy ? 'Thinking…' : 'Ask'}</button>
            {answer && <p className="mt-3 whitespace-pre-wrap text-sm">{answer}</p>}
          </>
        ) : (
          <p className="text-sm text-slate-400">{ai.enabled ? 'Turn on AI consent in Profile & settings to use it.' : 'No AI model is connected on this deployment. The findings above are calculated by fixed rules.'}</p>
        )}
      </Panel>
    </GameShell>
  );
}
