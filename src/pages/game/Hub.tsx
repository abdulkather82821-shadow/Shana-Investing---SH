import { Link } from 'react-router';
import { useGame } from '../../game/GameContext.js';
import { achievements, mentor, metrics } from '../../game/analytics.js';
import { BY_SYMBOL, INDICES, INSTRUMENTS } from '../../game/market.js';
import { inr, pct } from '../../lib/format.js';
import { CurveChart, Delta, Figure, GameShell, Panel, useMissions } from './shared.js';

export default function Hub() {
  const g = useGame();
  const m = metrics(g.market, g.sim);
  const { list, xp, level, ctx } = useMissions();
  const quotes = INSTRUMENTS.filter((i) => i.kind === 'stock' || i.kind === 'etf').map((i) => g.provider.quote(i.symbol, g.sim.now));
  const movers = [...quotes].sort((a, b) => b.changePct - a.changePct);
  const watch = g.game.watch.map((s) => g.provider.quote(s, g.sim.now));
  const badges = achievements(ctx, m);

  return (
    <GameShell title="Trading floor">
      <div className="panel mb-3 grid grid-cols-2 gap-4 lg:grid-cols-5">
        <Figure label="Portfolio value" value={inr(m.equity)} sub={`Invested ${inr(m.invested)}`} />
        <Figure label="Virtual cash" value={inr(g.sim.state.cash)} />
        <Figure label="Day P&L" value={inr(m.dayPnl)} tone={m.dayPnl} />
        <Figure label="Total return" value={pct(m.totalReturnPct, 2)} tone={m.totalReturnPct} sub={`Large 16: ${pct(m.benchmarkPct, 2)}`} />
        <Figure label={`Level ${level.number}`} value={`${xp} XP`} sub={level.name} />
      </div>
      <div className="mb-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {INDICES.map((ix) => {
          const v = g.market.indexValue(ix.id, g.sim.now);
          return (
            <div key={ix.id} className="panel">
              <p className="text-xs text-slate-400">{ix.name}</p>
              <p className="font-display text-lg font-bold tabular-nums text-white">{v.value.toLocaleString('en-IN', { maximumFractionDigits: 2 })}</p>
              <p className="text-xs"><Delta v={v.changePct} /></p>
            </div>
          );
        })}
      </div>
      <div className="grid gap-3 lg:grid-cols-3">
        <Panel title="Holdings" className="lg:col-span-2" action={<Link className="glink" to="/app/play/trade">Trade →</Link>}>
          {m.rows.length === 0 ? (
            <p className="text-sm text-slate-400">No holdings yet. Open the market, then place your first order.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="gtable">
                <thead><tr><th>Instrument</th><th>Qty</th><th>Avg cost</th><th>Price</th><th>Value</th><th>P&L</th></tr></thead>
                <tbody>
                  {m.rows.map((r) => (
                    <tr key={r.symbol}>
                      <td><Link className="glink" to={`/app/play/trade?s=${r.symbol}`}>{r.symbol}</Link></td>
                      <td>{r.qty}</td><td>{r.avg.toFixed(2)}</td><td>{r.price.toFixed(2)}</td><td>{inr(r.value)}</td>
                      <td className={r.pnl >= 0 ? 'text-up' : 'text-down'}>{inr(r.pnl)} ({pct(r.pnlPct)})</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>
        <Panel title="Watchlist">
          {watch.length === 0 ? <p className="text-sm text-slate-400">Star instruments on the Trade screen.</p> : (
            <ul className="space-y-1.5 text-sm">
              {watch.map((q) => (
                <li key={q.symbol} className="flex justify-between gap-2"><Link className="glink" to={`/app/play/trade?s=${q.symbol}`}>{q.symbol}</Link><span className="tabular-nums">{q.ltp.toFixed(2)} <Delta v={q.changePct} /></span></li>
              ))}
            </ul>
          )}
        </Panel>
        <Panel title="Account value" className="lg:col-span-2">
          {m.curve.length > 2 ? <CurveChart values={m.curve} /> : <p className="text-sm text-slate-400">The curve appears after your first sessions.</p>}
        </Panel>
        <Panel title="Movers">
          {[['Top gainers', movers.slice(0, 4)], ['Top losers', movers.slice(-4).reverse()]].map(([label, items]) => (
            <div key={label as string} className="mb-2">
              <p className="mb-1 text-xs text-slate-400">{label as string}</p>
              {(items as typeof movers).map((q) => (
                <p key={q.symbol} className="flex justify-between text-sm"><Link className="glink" title={BY_SYMBOL.get(q.symbol)!.name} to={`/app/play/trade?s=${q.symbol}`}>{q.symbol}</Link><Delta v={q.changePct} /></p>
              ))}
            </div>
          ))}
        </Panel>
        <Panel title="Next missions" action={<Link className="glink" to="/app/play/missions">All →</Link>}>
          <ul className="space-y-2 text-sm">
            {list.filter((x) => !x.claimed).slice(0, 4).map((x) => (
              <li key={x.key}><p className="font-semibold text-white">{x.title} <span className="text-gold">+{x.xp}</span></p><p className="text-xs text-slate-400">{x.objective}</p></li>
            ))}
          </ul>
        </Panel>
        <Panel title="Mentor notes" action={<Link className="glink" to="/app/play/doctor">Portfolio doctor →</Link>}>
          <ul className="space-y-1.5 text-sm">
            {mentor(g.market, g.sim).insights.slice(0, 3).map((i) => <li key={i.text}><span className="chip">{i.kind}</span> {i.text}</li>)}
          </ul>
        </Panel>
        <Panel title="Achievements">
          <ul className="space-y-1.5 text-sm">
            {badges.map((b) => <li key={b.id} className={b.ok ? 'text-white' : 'text-slate-500'}>{b.ok ? '🏆' : '○'} <strong>{b.id}</strong> <span className="text-xs">{b.detail}</span></li>)}
          </ul>
        </Panel>
      </div>
    </GameShell>
  );
}
