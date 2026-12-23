import { useEffect, useRef, type ReactNode } from 'react';
import { CandlestickSeries, ColorType, createChart, LineSeries } from 'lightweight-charts';
import { useGame } from '../../game/GameContext.js';
import { levelFor, MISSIONS, periodKey } from '../../game/analytics.js';
import { useApp } from '../../state/AppContext.js';
import { CLOSED, isOpen, phaseLabel, SCENARIOS, timeLabel, tradingDay, type Bar } from '../../game/market.js';

export const Panel = ({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) => (
  <section className={`panel ${className}`}>
    {(title || action) && (
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wider text-gold">{title}</h2>
        {action}
      </header>
    )}
    {children}
  </section>
);

export const Figure = ({ label, value, sub, tone }: { label: string; value: ReactNode; sub?: ReactNode; tone?: number }) => (
  <div className="min-w-0">
    <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">{label}</p>
    <p className={`mt-0.5 font-display text-xl font-extrabold tabular-nums sm:text-2xl ${tone == null ? 'text-white' : tone >= 0 ? 'text-up' : 'text-down'}`}>{value}</p>
    {sub && <p className="text-xs text-slate-400">{sub}</p>}
  </div>
);

export const Delta = ({ v, suffix = '%' }: { v: number; suffix?: string }) => (
  <span className={`tabular-nums ${v >= 0 ? 'text-up' : 'text-down'}`}>{v >= 0 ? '▲' : '▼'} {Math.abs(v).toFixed(2)}{suffix}</span>
);

/** Missions that are complete now and not yet claimed for this period. */
export function useMissions() {
  const g = useGame();
  const { data } = useApp();
  const ctx = { sim: g.sim, lessons: data?.lessonsDone ?? [], watch: g.game.watch.length };
  const xp = Object.values(g.game.claimed).reduce((a, b) => a + b, 0);
  const list = MISSIONS.map((m) => {
    const key = periodKey(m, g.sim.now.d);
    const claimed = key in g.game.claimed;
    return { ...m, key, claimed, ready: !claimed && !g.sim.invalid && m.done(ctx) };
  });
  const ready = list.filter((m) => m.ready);
  // Awarded automatically, once per period.
  useEffect(() => {
    if (ready.length) g.setGame((game) => ({ ...game, claimed: { ...game.claimed, ...Object.fromEntries(ready.map((m) => [m.key, m.xp])) } }));
  }, [ready.map((m) => m.key).join()]); // eslint-disable-line react-hooks/exhaustive-deps
  return { list, xp, level: levelFor(xp, ctx.lessons.length), ctx };
}

/** Every game screen: which account is active, the simulated clock and the feed state. */
export function GameShell({ title, children }: { title: string; children: ReactNode }) {
  const g = useGame();
  useMissions(); // awards completed missions from whichever screen the player is on
  const t = g.sim.now;
  const day = tradingDay(t.d);
  const status = g.provider.status();
  return (
    <div className="terminal">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-extrabold text-white">{title}</h1>
        <label className="flex items-center gap-2 text-xs text-slate-400">
          Account
          <select className="field !w-auto" value={g.run.scenario} onChange={(e) => g.switchTo(e.target.value)}>
            {SCENARIOS.map((s) => (
              <option key={s.id} value={s.id}>{s.name}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="mb-3 rounded-lg border border-gold/40 bg-gold/10 px-3 py-2 text-xs text-gold-light">
        <strong>SIMULATED MARKET.</strong> Invented companies and prices, virtual money. Not NSE or BSE data, not advice, nothing can be withdrawn.
        {g.market.scenario.mode === 'crisis' && <> <strong>Hypothetical scenario.</strong></>}
      </div>
      <div className="panel mb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-bold text-white" data-testid="status">
            <span className={`mr-2 inline-block size-2 rounded-full ${!status.ok ? 'bg-down' : isOpen(t) ? 'bg-up' : 'bg-slate-500'}`} />
            {phaseLabel(t)} · Session {t.d + 1}
          </p>
          <p className="text-xs text-slate-400">{timeLabel(t)}{day.skipped.length > 0 && ` · Holiday skipped: ${day.skipped.join(', ')}`}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {t.m === -1 && <button className="gbtn gbtn-go" onClick={g.open}>Open market</button>}
          {isOpen(t) && (
            <>
              <button className="gbtn gbtn-go" onClick={g.playing ? g.pause : g.play}>{g.playing ? '❚❚ Pause' : '▶ Play'}</button>
              <select aria-label="Speed" className="field !w-auto" value={g.speed} onChange={(e) => g.setSpeed(Number(e.target.value))}>
                <option value={1}>1 min/s</option>
                <option value={5}>5 min/s</option>
                <option value={15}>15 min/s</option>
              </select>
              <button className="gbtn" onClick={() => g.step(15)}>+15 min</button>
            </>
          )}
          {t.m !== CLOSED && <button className="gbtn" onClick={g.close}>Skip to close</button>}
          {t.m === CLOSED && <button className="gbtn gbtn-go" onClick={g.open}>Next session</button>}
          {t.m === CLOSED && <button className="gbtn" onClick={g.close}>Skip a day</button>}
        </div>
      </div>
      {!status.ok && (
        <div role="alert" className="mb-3 rounded-lg border border-down/60 bg-down/10 px-3 py-2 text-sm text-white">
          Price feed disconnected. {status.detail} Trading is disabled; values shown are stale.
        </div>
      )}
      {g.sim.invalid && <div role="alert" className="mb-3 rounded-lg border border-down/60 bg-down/10 px-3 py-2 text-sm text-white">This saved game could not be replayed ({g.sim.invalid}). Restart it from Play modes.</div>}
      {children}
    </div>
  );
}

function useChart(draw: (chart: ReturnType<typeof createChart>) => (() => void) | void, deps: unknown[]) {
  const ref = useRef<HTMLDivElement>(null);
  const redraw = useRef<() => void>(undefined);
  useEffect(() => {
    const chart = createChart(ref.current!, {
      autoSize: true,
      layout: { background: { type: ColorType.Solid, color: 'transparent' }, textColor: '#94a3b8' },
      grid: { vertLines: { color: '#1f3a6355' }, horzLines: { color: '#1f3a6355' } },
      rightPriceScale: { borderColor: '#1f3a63' },
      timeScale: { borderColor: '#1f3a63' },
    });
    redraw.current = draw(chart) ?? undefined;
    return () => chart.remove();
  }, deps); // eslint-disable-line react-hooks/exhaustive-deps
  return { ref, redraw };
}

export function CandleChart({ bars, symbol }: { bars: Bar[]; symbol: string }) {
  const barsRef = useRef(bars);
  barsRef.current = bars;
  const { ref, redraw } = useChart((chart) => {
    const series = chart.addSeries(CandlestickSeries, { upColor: '#34c59a', downColor: '#f0616d', wickUpColor: '#34c59a', wickDownColor: '#f0616d', borderVisible: false });
    const set = () => series.setData(barsRef.current.map((b) => ({ time: tradingDayLabel(b.d), open: b.open, high: b.high, low: b.low, close: b.close })));
    set();
    chart.timeScale().fitContent();
    return set;
  }, [symbol]);
  useEffect(() => redraw.current?.(), [bars, redraw]);
  return <div ref={ref} className="h-64 w-full sm:h-80" role="img" aria-label={`Daily candlestick chart of ${symbol}, simulated prices`} />;
}

export function CurveChart({ values }: { values: number[] }) {
  const { ref } = useChart((chart) => {
    const series = chart.addSeries(LineSeries, { color: '#c9a864', lineWidth: 2 });
    series.setData(values.map((v, i) => ({ time: tradingDayLabel(i - 1), value: v })));
    chart.timeScale().fitContent();
  }, [values.join()]);
  return <div ref={ref} className="h-52 w-full" role="img" aria-label="Account value by session" />;
}

/** Sessions before day 0 (chart history) are given the weekdays before the start date. */
function tradingDayLabel(d: number) {
  if (d >= 0) return tradingDay(d).date;
  const x = new Date(tradingDay(0).date + 'T00:00:00Z');
  for (let left = -d; left > 0; ) {
    x.setUTCDate(x.getUTCDate() - 1);
    if (x.getUTCDay() % 6 !== 0) left--;
  }
  return x.toISOString().slice(0, 10);
}
