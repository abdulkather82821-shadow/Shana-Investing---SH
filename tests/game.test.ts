import { describe, expect, it } from 'vitest';
import { effectiveHoldings, levelFor, maxDrawdownPct, metrics, MISSIONS, periodKey } from '../src/game/analytics.js';
import { encodeResult, verifyResult } from '../src/game/challenge.js';
import { cancelOrder, DEFAULT_CHARGES, feesFor, newRun, placeOrder, simulate, START_CASH, stepRun, toClose, toOpen, valuation, type OrderInput, type Run } from '../src/game/engine.js';
import { advance, createMarket, fromT, simulatedProvider, toT, tradingDay, CLOSED } from '../src/game/market.js';

let n = 0;
const order = (o: Partial<OrderInput>): OrderInput => ({ id: `o${n++}`, symbol: 'NILGIRI', side: 'buy', type: 'market', qty: 5, ...o });
const open = (seed = 'test', scenario = 'career') => toOpen(newRun(seed, scenario));
const market = createMarket('test', 'career');
const put = (run: Run, o: OrderInput, m = market) => {
  const r = placeOrder(run, m, o);
  if ('error' in r) throw new Error(r.error);
  return r.run;
};
const refused = (run: Run, o: OrderInput, connected = true) => {
  const r = placeOrder(run, market, o, connected);
  return 'error' in r ? r.error : null;
};
const buy = (qty = 5) => stepRun(put(open(), order({ qty })), 1);

describe('market', () => {
  it('is deterministic for a seed and differs between seeds', () => {
    const t = { d: 3, m: 100 };
    expect(createMarket('test', 'career').mid('NILGIRI', t)).toBe(market.mid('NILGIRI', t));
    expect(createMarket('other', 'career').mid('NILGIRI', t)).not.toBe(market.mid('NILGIRI', t));
  });
  it('the session path ends at the daily close and bars never look ahead', () => {
    const p = market.path('NILGIRI', 2);
    expect(p).toHaveLength(375);
    expect(p[374]).toBeCloseTo(market.closeOf('NILGIRI', 2), 1);
    const [bar] = market.bars('NILGIRI', { d: 2, m: 10 }, 1);
    expect(bar.close).toBe(p[10]);
    expect(bar.high).toBe(Math.max(...p.slice(0, 11)));
  });
  it('skips weekends and holidays and has a short Muhurat session', () => {
    const days = Array.from({ length: 260 }, (_, i) => tradingDay(i));
    expect(days.some((d) => d.date.endsWith('-01-26') || d.date.endsWith('-08-15'))).toBe(false);
    for (const d of days.filter((x) => !x.muhurat)) expect([0, 6]).not.toContain(new Date(d.date + 'T00:00:00Z').getUTCDay());
    expect(days.find((d) => d.muhurat)).toMatchObject({ date: '2031-11-14', length: 60 });
  });
  it('moves pre-open → open → closed → next day', () => {
    expect(advance({ d: 0, m: -1 }, 1)).toEqual({ d: 0, m: 0 });
    expect(advance({ d: 0, m: 374 }, 1)).toEqual({ d: 0, m: CLOSED });
    expect(advance({ d: 0, m: CLOSED }, 1)).toEqual({ d: 1, m: -1 });
    expect(fromT(toT({ d: 7, m: 42 }))).toEqual({ d: 7, m: 42 });
  });
  it('flags a disconnected feed as stale and freezes it', () => {
    const p = simulatedProvider(market, { d: 0, m: 5 });
    const q = p.quote('NILGIRI', { d: 0, m: 200 });
    expect(q.freshness).toBe('STALE');
    expect(q.ltp).toBe(market.mid('NILGIRI', { d: 0, m: 5 }));
    expect(p.status().ok).toBe(false);
  });
  it('a crash scenario actually falls', () => {
    const c = createMarket('test', 'crash');
    const at = (d: number) => c.indexValue('B24', { d, m: CLOSED }).value;
    expect(at(15) / at(4)).toBeLessThan(0.85);
  });
});

describe('orders', () => {
  it('fills a market order on the next minute, above mid, and balances the ledger', () => {
    const run = buy();
    const { state } = simulate(run, market);
    const [trade] = state.trades;
    expect(trade.t).toBe(toT({ d: 0, m: 1 }));
    expect(trade.price).toBeGreaterThan(market.mid('NILGIRI', { d: 0, m: 1 }));
    expect(state.cash).toBeCloseTo(START_CASH - trade.price * 5 - trade.fees.total, 2);
    expect(state.ledger.reduce((a, l) => a + l.amount, 0)).toBeCloseTo(state.cash, 2);
    expect(state.holdings.get('NILGIRI')).toMatchObject({ qty: 5 });
  });
  it('reconciles after a sale: cash = opening + realised P&L when flat', () => {
    const run = stepRun(put(stepRun(buy(), 30), order({ side: 'sell' })), 1);
    const { state } = simulate(run, market);
    expect(state.holdings.size).toBe(0);
    expect(state.cash).toBeCloseTo(START_CASH + state.trades[1].realised, 1);
  });
  it('rejects overspending, short selling, closed market, bad quantity, duplicates and a dead feed', () => {
    expect(refused(open(), order({ qty: 1000 }))).toMatch(/Not enough/);
    expect(refused(open(), order({ side: 'sell' }))).toMatch(/at most 0/);
    expect(refused(newRun('test', 'career'), order({}))).toMatch(/closed/);
    expect(refused(toClose(open()), order({}))).toMatch(/closed/);
    expect(refused(open(), order({ qty: 1.5 }))).toMatch(/whole/);
    expect(refused(open(), order({}), false)).toMatch(/disconnected/);
    const o = order({ type: 'limit', limit: 1 });
    const run = put(open(), o);
    expect(refused(run, o)).toMatch(/already submitted/);
    expect(refused(run, { ...o, id: 'x' })).toMatch(/identical/);
  });
  it('reserves cash for pending buys so two orders cannot spend it twice', () => {
    const price = market.mid('NILGIRI', { d: 0, m: 0 });
    const qty = Math.floor(60_000 / price);
    const run = put(open(), order({ type: 'limit', limit: price * 0.999, qty }));
    expect(refused(run, order({ type: 'limit', limit: price * 0.998, qty }))).toMatch(/Not enough/);
  });
  it('limit orders fill at the limit or better, otherwise expire at the close', () => {
    const never = toClose(put(open(), order({ type: 'limit', limit: 1 })));
    expect(simulate(never, market).state.orders[0].status).toBe('expired');
    const path = market.path('NILGIRI', 0);
    const low = Math.min(...path);
    if (low < path[0] * 0.999) {
      const limit = Math.round(((low + path[0]) / 2) * 100) / 100;
      const { state } = simulate(toClose(put(open(), order({ type: 'limit', limit }))), market);
      expect(state.trades[0].price).toBeLessThanOrEqual(limit);
    }
  });
  it('stop-loss waits for its trigger', () => {
    let run = buy();
    const ltp = market.mid('NILGIRI', fromT(run.now));
    expect(refused(run, order({ side: 'sell', type: 'stop', trigger: ltp + 1 }))).toMatch(/below/);
    run = put(run, order({ side: 'sell', type: 'stop', trigger: Math.round(ltp * 0.995 * 100) / 100 }));
    expect(simulate(run, market).state.orders[1].status).toBe('pending');
    for (let day = 0; day < 1; day++) run = toClose(run);
    const stop = simulate(run, market).state.orders[1];
    const hit = market.path('NILGIRI', 0).slice(2).some((p) => p <= stop.trigger!);
    expect(stop.status).toBe(hit ? 'filled' : 'expired');
  });
  it('cancels pending orders and releases them', () => {
    const run = cancelOrder(put(open(), order({ type: 'limit', limit: 1 })), market, `o${n - 1}`);
    const s = simulate(run, market);
    expect(s.invalid).toBeNull();
    expect(s.state.orders[0].status).toBe('cancelled');
  });
  it('fund orders fill at the closing NAV', () => {
    const run = put(open(), order({ symbol: 'INDEXFUND', qty: 100 }));
    expect(simulate(stepRun(run, 50), market).state.trades).toHaveLength(0);
    const { state } = simulate(toClose(run), market);
    expect(state.trades[0].price).toBe(market.mid('INDEXFUND', { d: 0, m: CLOSED }));
  });
  it('gives the same result whether time passes in steps or jumps', () => {
    let a = put(open(), order({ type: 'limit', limit: Math.round(market.mid('NILGIRI', { d: 0, m: 0 }) * 0.997) }));
    let b = a;
    a = toClose(toClose(a));
    for (let i = 0; i < 800; i++) if (b.now < a.now) b = stepRun(b, 1);
    expect(simulate({ ...b, now: a.now }, market).state).toEqual(simulate(a, market).state);
  });
  it('charges follow the configured schedule', () => {
    const f = feesFor(DEFAULT_CHARGES, 'NILGIRI', 'buy', 100_000);
    expect(f).toMatchObject({ brokerage: 20, stt: 100, exchange: 3.07, sebi: 0.1, stamp: 15, gst: 4.17 });
    expect(f.total).toBeCloseTo(142.34, 2);
    expect(feesFor(DEFAULT_CHARGES, 'NILGIRI', 'sell', 100_000).stamp).toBe(0);
    expect(feesFor(DEFAULT_CHARGES, 'TBILL91', 'sell', 100_000).total).toBe(0);
  });
  it('detects a tampered run', () => {
    const run = buy();
    const bad: Run = { ...run, actions: [{ t: run.actions[0].t, kind: 'place', order: order({ qty: 5000 }) }] };
    expect(simulate(bad, market).invalid).toMatch(/Not enough/);
  });
});

describe('analytics and competition', () => {
  const held = () => {
    let run = put(open(), order({}));
    run = put(run, order({ symbol: 'VAIGAI', qty: 3 }));
    for (let i = 0; i < 25; i++) run = toClose(run);
    return run;
  };
  it('computes day P&L from the previous close and drawdown from the peak', () => {
    const run = toClose(buy());
    const first = valuation(market, simulate(run, market));
    expect(first.dayPnl).toBeCloseTo(first.equity - START_CASH, 6);
    const second = valuation(market, simulate(toClose(run), market));
    expect(second.dayPnl).toBeCloseTo(second.equity - first.equity, 6);
    expect(maxDrawdownPct([100, 120, 90, 130])).toBe(25);
  });
  it('rewards spread, not one big position', () => {
    expect(effectiveHoldings([{ symbol: 'NILGIRI', value: 100 }])).toBe(1);
    expect(effectiveHoldings([{ symbol: 'INDEXFUND', value: 100 }])).toBe(16);
  });
  it('verifies a result code by replaying it and ignores custom charges', () => {
    const run = held();
    const cheap = { ...run, charges: { ...DEFAULT_CHARGES, sttPct: 0, brokeragePct: 0 } };
    const result = verifyResult(encodeResult({ run: cheap, name: 'Asha', quiz: {} }));
    expect(result.score.ranked).toBe(true);
    expect(result.metrics.equity).toBeCloseTo(metrics(market, simulate(run, market)).equity, 2);
    expect(() => verifyResult('nonsense')).toThrow();
    const forged = { ...run, actions: [{ t: 0, kind: 'place' as const, order: order({}) }] };
    expect(() => verifyResult(encodeResult({ run: forged, name: 'x', quiz: {} }))).toThrow(/closed/);
  });
  it('an idle account earns no return or consistency points', () => {
    let run = open();
    for (let i = 0; i < 22; i++) run = toClose(run);
    const parts = verifyResult(encodeResult({ run, name: 'idle', quiz: {} })).score.parts;
    expect(parts.slice(0, 3).map((p) => p.value)).toEqual([0, 0, 0]);
  });
  it('levels need both XP and learning; periodic missions are once per period', () => {
    expect(levelFor(10_000, 0).number).toBe(1);
    expect(levelFor(10_000, 10).number).toBe(8);
    const weekly = MISSIONS.find((m) => m.cadence === 'weekly')!;
    expect(periodKey(weekly, 4)).toBe(periodKey(weekly, 0));
    expect(periodKey(weekly, 5)).not.toBe(periodKey(weekly, 0));
  });
});
