/** Performance, scoring, missions and the rule-based mentor. All computed from a replayed run. */
import { LESSONS } from '../data/lessons.js';
import { inr, pct } from '../lib/format.js';
import { START_CASH, valuation, type Simulation, type Snapshot } from './engine.js';
import { BY_SYMBOL, INDICES, scenarioById, SOURCE, timeLabel, CLOSED, type Market } from './market.js';

const sectorOf = (symbol: string) => BY_SYMBOL.get(symbol)!.sector;

/** Exposure by sector as fractions of the holdings' value. */
export function exposure(weights: { symbol: string; value: number }[]) {
  const total = weights.reduce((a, w) => a + w.value, 0);
  const map = new Map<string, number>();
  for (const w of weights) map.set(sectorOf(w.symbol), (map.get(sectorOf(w.symbol)) ?? 0) + w.value / total);
  return [...map.entries()].sort((a, b) => b[1] - a[1]);
}

/** A share counts as one bet; an index ETF or fund counts as spread across many. */
export function effectiveHoldings(weights: { symbol: string; value: number }[]) {
  const total = weights.reduce((a, w) => a + w.value, 0);
  if (total <= 0) return 0;
  const hhi = weights.reduce((a, w) => {
    const i = BY_SYMBOL.get(w.symbol)!;
    const spread = i.sector === 'Index' || i.sector === 'Hybrid' ? 16 : 1;
    return a + (w.value / total) ** 2 / spread;
  }, 0);
  return 1 / hhi;
}

export function maxDrawdownPct(values: number[]) {
  let peak = values[0] ?? 0;
  let worst = 0;
  for (const v of values) {
    peak = Math.max(peak, v);
    worst = Math.max(worst, ((peak - v) / peak) * 100);
  }
  return worst;
}

export function metrics(market: Market, sim: Simulation) {
  const snaps = sim.state.snapshots;
  const current = valuation(market, sim);
  const curve = [START_CASH, ...snaps.map((s) => s.equity)];
  if (sim.now.m !== CLOSED) curve.push(current.equity);
  const daily = curve.slice(1).map((v, i) => v / curve[i] - 1);
  const mean = daily.reduce((a, b) => a + b, 0) / (daily.length || 1);
  const sd = Math.sqrt(daily.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, daily.length - 1));
  const rfDaily = 0.06 / 252;
  const sharpe = sd > 1e-6 ? ((mean - rfDaily) / sd) * Math.sqrt(252) : 0;
  const invested = snaps.filter((s) => s.invested > s.equity * 0.1);
  let investedUp = 0;
  snaps.forEach((s, i) => {
    if (s.invested > s.equity * 0.1 && s.equity >= (i ? snaps[i - 1].equity : START_CASH)) investedUp++;
  });
  const first = INDICES[0].id;
  const benchmarkPct = (market.indexValue(first, sim.now).value / market.indexValue(first, { d: 0, m: -1 }).value - 1) * 100;
  return {
    ...current,
    curve,
    days: snaps.length,
    investedDays: invested.length,
    maxDrawdownPct: maxDrawdownPct(curve),
    volatilityPct: sd * Math.sqrt(252) * 100,
    sharpe,
    consistencyPct: invested.length ? (investedUp / invested.length) * 100 : 0,
    avgEffective: invested.length ? invested.reduce((a, s) => a + effectiveHoldings(s.weights), 0) / invested.length : 0,
    benchmarkPct,
    feesPaid: sim.state.trades.reduce((a, t) => a + t.fees.total, 0),
  };
}
export type Metrics = ReturnType<typeof metrics>;

export const MIN_RANKED_DAYS = 20;
const clamp = (v: number) => Math.max(0, Math.min(100, v));

/** Competition score. Trade count never adds points. */
export function score(m: Metrics, knowledge: number, missionsDone: number, missionsTotal: number) {
  const invested = m.investedDays >= MIN_RANKED_DAYS / 2;
  const parts = [
    { id: 'Risk-adjusted return', weight: 40, value: invested ? clamp(50 + 20 * m.sharpe) : 0 },
    { id: 'Consistency', weight: 20, value: invested ? clamp(m.consistencyPct * 1.6) : 0 },
    { id: 'Diversification', weight: 20, value: clamp((m.avgEffective / 8) * 100) },
    { id: 'Knowledge', weight: 10, value: clamp(knowledge * 100) },
    { id: 'Missions', weight: 10, value: clamp((missionsDone / missionsTotal) * 100) },
  ];
  return { parts, total: Math.round(parts.reduce((a, p) => a + (p.value * p.weight) / 100, 0)), ranked: m.days >= MIN_RANKED_DAYS };
}

export function goalResult(scenarioId: string, m: Metrics, sim: Simulation) {
  const s = scenarioById(scenarioId);
  if (!s.goal || !s.days) return null;
  const sectors = new Set(sim.state.snapshots.flatMap((x) => x.weights.map((w) => sectorOf(w.symbol)))).size;
  const checks = [
    { label: `Return at least ${s.goal.returnPct}% (now ${pct(m.totalReturnPct)})`, ok: m.totalReturnPct >= s.goal.returnPct },
    { label: `Drawdown under ${s.goal.maxDrawdownPct}% (worst ${pct(m.maxDrawdownPct)})`, ok: m.maxDrawdownPct < s.goal.maxDrawdownPct },
    { label: `Held ${s.goal.minSectors}+ sectors (${sectors})`, ok: sectors >= s.goal.minSectors },
  ];
  const finished = sim.state.snapshots.length >= s.days;
  return { checks, finished, won: finished && checks.every((c) => c.ok) };
}

// ───────────────────────── Missions, levels, achievements ─────────────────────────

export interface MissionContext {
  sim: Simulation;
  lessons: string[];
  watch: number;
}
export interface Mission {
  id: string;
  cadence: 'daily' | 'weekly' | 'monthly' | 'once';
  title: string;
  objective: string;
  how: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  xp: number;
  why: string;
  done: (c: MissionContext) => boolean;
}

const held = (c: MissionContext) => [...c.sim.state.holdings.values()];
const lastSnaps = (c: MissionContext, n: number): Snapshot[] => (c.sim.state.snapshots.length >= n ? c.sim.state.snapshots.slice(-n) : []);

export const MISSIONS: Mission[] = [
  { id: 'watch', cadence: 'once', title: 'Look before you leap', objective: 'Add 3 instruments to your watchlist.', how: 'On the Trade screen, tap ☆ next to an instrument.', difficulty: 'Easy', xp: 50, why: 'Watching a price for a while before buying curbs impulse decisions.', done: (c) => c.watch >= 3 },
  { id: 'first', cadence: 'once', title: 'First small step', objective: 'Own something, using no more than a quarter of your money on it.', how: 'Buy a small quantity of any instrument during the session.', difficulty: 'Easy', xp: 50, why: 'Starting small limits the cost of early mistakes.', done: (c) => held(c).length > 0 && held(c).every((h) => h.cost <= START_CASH * 0.25) },
  { id: 'safety', cadence: 'once', title: 'Build a cushion', objective: 'Hold at least ₹10,000 in the Liquid ETF, T-bill or G-Sec.', how: 'Buy LIQUIDETF, TBILL91 or GSEC2041.', difficulty: 'Easy', xp: 80, why: 'Money you may need soon belongs in low-volatility instruments.', done: (c) => held(c).filter((h) => ['LIQUIDETF', 'TBILL91', 'GSEC2041'].includes(h.symbol)).reduce((a, h) => a + h.cost, 0) >= 10_000 },
  { id: 'spread', cadence: 'once', title: 'Not all eggs', objective: 'Hold shares from 4 different sectors.', how: 'Buy shares in four sectors.', difficulty: 'Medium', xp: 120, why: 'Companies in one sector often fall together.', done: (c) => new Set(held(c).filter((h) => BY_SYMBOL.get(h.symbol)!.kind === 'stock').map((h) => sectorOf(h.symbol))).size >= 4 },
  { id: 'stop', cadence: 'once', title: 'Plan the exit', objective: 'Place a stop-loss order on something you own.', how: 'On Trade choose Sell, then Stop-loss with a trigger below the price.', difficulty: 'Medium', xp: 100, why: 'Deciding your exit in advance limits damage from hesitation. A stop is not a guaranteed price.', done: (c) => c.sim.state.orders.some((o) => o.side === 'sell' && (o.type === 'stop' || o.type === 'stop-limit')) },
  { id: 'study', cadence: 'daily', title: 'Close without chasing', objective: 'Finish a session in which you placed no more than 3 orders.', how: 'Trade calmly, then advance to the close.', difficulty: 'Easy', xp: 20, why: 'Frequent trading raises costs and usually hurts results.', done: (c) => { const s = lastSnaps(c, 1)[0]; return !!s && s.invested > 0 && c.sim.state.orders.filter((o) => Math.floor(o.placedAt / 400) === s.d).length <= 3; } },
  { id: 'patient', cadence: 'weekly', title: 'A patient week', objective: 'Stay invested for 5 sessions without selling.', how: 'Hold your positions and advance the days.', difficulty: 'Medium', xp: 60, why: 'Time in the market avoids paying charges for noise.', done: (c) => { const s = lastSnaps(c, 5); return s.length === 5 && s.every((x) => x.invested > 0) && !c.sim.state.trades.some((t) => t.side === 'sell' && Math.floor(t.t / 400) >= s[0].d); } },
  { id: 'buffer', cadence: 'weekly', title: 'Keep a reserve', objective: 'End 5 sessions in a row with at least 15% in cash or cash-like assets while invested.', how: 'Do not deploy every rupee.', difficulty: 'Medium', xp: 60, why: 'A reserve avoids forced selling.', done: (c) => { const s = lastSnaps(c, 5); return s.length === 5 && s.every((x) => x.invested > 0 && (x.equity - x.invested + x.weights.filter((w) => ['LIQUIDETF', 'TBILL91'].includes(w.symbol)).reduce((a, w) => a + w.value, 0)) / x.equity >= 0.15); } },
  { id: 'steady', cadence: 'monthly', title: 'Steady month', objective: 'Over 21 invested sessions, keep drawdown under 5%.', how: 'Mix shares with calmer assets.', difficulty: 'Hard', xp: 200, why: 'Controlling losses matters because a 50% fall needs a 100% gain to recover.', done: (c) => { const s = lastSnaps(c, 21); return s.length === 21 && s.every((x) => x.invested > x.equity * 0.2) && maxDrawdownPct(s.map((x) => x.equity)) < 5; } },
  { id: 'broad', cadence: 'monthly', title: 'True diversification', objective: 'Keep the equivalent of 6 or more independent holdings for 21 sessions.', how: 'Spread money evenly, or use index ETFs and funds.', difficulty: 'Hard', xp: 200, why: 'Ten holdings are not diversified if one is 80% of the money.', done: (c) => { const s = lastSnaps(c, 21); return s.length === 21 && s.every((x) => effectiveHoldings(x.weights) >= 6); } },
  ...LESSONS.map((l): Mission => ({ id: `learn-${l.id}`, cadence: 'once', title: l.title, objective: 'Pass this lesson’s check question.', how: 'Open the Learning centre.', difficulty: 'Easy', xp: 60, why: l.quiz.why, done: (c) => c.lessons.includes(l.id) })),
];

/** Sessions per period: a mission can be claimed once per period, whichever run it was earned in. */
export function periodKey(m: Mission, day: number) {
  const size = { daily: 1, weekly: 5, monthly: 21, once: 0 }[m.cadence];
  return size ? `${m.id}:${Math.floor(day / size)}` : m.id;
}

export const LEVELS = [
  { name: 'Financial Beginner', xp: 0, lessons: 0 },
  { name: 'Savings Strategist', xp: 150, lessons: 1 },
  { name: 'Market Explorer', xp: 400, lessons: 2 },
  { name: 'Equity Analyst', xp: 750, lessons: 4 },
  { name: 'Portfolio Architect', xp: 1200, lessons: 5 },
  { name: 'Risk Management Specialist', xp: 1800, lessons: 7 },
  { name: 'Investment Strategist', xp: 2600, lessons: 9 },
  { name: 'Financial Intelligence Master', xp: 3600, lessons: 10 },
];
export function levelFor(xp: number, lessons: number) {
  let n = 0;
  while (n + 1 < LEVELS.length && xp >= LEVELS[n + 1].xp && lessons >= LEVELS[n + 1].lessons) n++;
  return { number: n + 1, name: LEVELS[n].name, next: LEVELS[n + 1] ?? null };
}

export function achievements(c: MissionContext, m: Metrics) {
  return [
    { id: 'Investor', detail: 'Completed a first virtual trade', ok: c.sim.state.trades.length > 0 },
    { id: 'Scholar', detail: 'Passed every lesson', ok: c.lessons.length >= LESSONS.length },
    { id: 'Diversifier', detail: '8+ effective holdings', ok: effectiveHoldings(m.rows.map((r) => ({ symbol: r.symbol, value: r.value }))) >= 8 },
    { id: 'Iron stomach', detail: '40 invested sessions with drawdown under 10%', ok: m.investedDays >= 40 && m.maxDrawdownPct < 10 },
    { id: 'Beat the index', detail: 'Ahead of Shana Large 16 after 60 sessions', ok: m.days >= 60 && m.totalReturnPct > m.benchmarkPct },
  ];
}

// ───────────────────────── Mentor / portfolio doctor ─────────────────────────

export interface Insight {
  kind: 'Fact' | 'Calculation' | 'Estimate' | 'Hypothetical' | 'Consider';
  text: string;
}
export function mentor(market: Market, sim: Simulation) {
  const m = metrics(market, sim);
  const out: Insight[] = [];
  const add = (kind: Insight['kind'], text: string) => out.push({ kind, text });
  add('Fact', `Virtual account ${inr(m.equity)}: ${inr(sim.state.cash)} cash and ${inr(m.invested)} invested across ${m.rows.length} instrument(s).`);
  if (!m.rows.length) {
    add('Consider', 'You hold nothing yet. Read a lesson, watch a few prices, then try a small order.');
  } else {
    const weights = m.rows.map((r) => ({ symbol: r.symbol, value: r.value }));
    const [top] = [...m.rows].sort((a, b) => b.value - a.value);
    const [sector, share] = exposure(weights)[0];
    add('Calculation', `Total return ${pct(m.totalReturnPct)} against ${pct(m.benchmarkPct)} for Shana Large 16. Worst fall from a peak ${pct(m.maxDrawdownPct)}. Charges paid ${inr(m.feesPaid, true)}.`);
    add('Calculation', `Largest position ${top.symbol} is ${pct((top.value / m.equity) * 100, 0)} of the account. Largest sector ${sector} is ${pct(share * 100, 0)} of invested money. Effective holdings ${effectiveHoldings(weights).toFixed(1)}.`);
    if (m.days >= 5) add('Estimate', `Annualised volatility is about ${pct(m.volatilityPct)}, from only ${m.days} simulated sessions. Short samples are unreliable.`);
    const beta = m.rows.reduce((a, r) => a + BY_SYMBOL.get(r.symbol)!.beta * r.value, 0) / m.equity;
    add('Hypothetical', `If the simulated market fell 20% and these holdings moved by their usual sensitivity (${beta.toFixed(2)}), the account would lose roughly ${inr(Math.max(0, beta * 0.2 * m.equity))}. Real falls can be worse.`);
    if (top.value / m.equity > 0.25 && BY_SYMBOL.get(top.symbol)!.kind === 'stock') add('Consider', `${top.symbol} is more than a quarter of everything. Ask what happens if it halves.`);
    if (share > 0.4 && sector !== 'Index') add('Consider', `${sector} dominates. Another sector or an index ETF would reduce shared risk.`);
    if (sim.state.cash / m.equity < 0.05) add('Consider', 'Almost no cash reserve: you could be forced to sell to act on anything.');
    if (m.days > 0 && sim.state.trades.length / m.days > 2) add('Consider', 'You trade often. Every order pays spread and charges.');
    for (const r of m.rows.filter((x) => x.pnlPct < -10)) add('Consider', `${r.symbol} is down ${pct(-r.pnlPct)}. Decide from your reasons for owning it, not from the wish to get back to your purchase price.`);
  }
  return { insights: out, source: SOURCE, asOf: timeLabel(sim.now) };
}
