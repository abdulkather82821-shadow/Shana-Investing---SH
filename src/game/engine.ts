/**
 * Virtual trading engine. A run is only its settings plus the player's actions; cash ledger,
 * holdings, orders and trades are all derived by replaying them against the simulated market.
 * Nothing here can reach a broker or an exchange.
 */
import { advance, BY_SYMBOL, CLOSED, createMarket, ENGINE_VERSION, fromT, isOpen, START, toT, type Market, type Time } from './market.js';

export const START_CASH = 100_000;

export interface Charges {
  brokeragePct: number;
  brokerageMax: number; // ₹ per order
  sttPct: number; // shares, both sides
  sttEtfSellPct: number;
  exchangePct: number;
  sebiPct: number;
  stampBuyPct: number;
  gstPct: number; // on brokerage + exchange + SEBI
}
/** Illustrative defaults commonly published for NSE delivery trades; editable, not tax advice. */
export const DEFAULT_CHARGES: Charges = { brokeragePct: 0.1, brokerageMax: 20, sttPct: 0.1, sttEtfSellPct: 0.001, exchangePct: 0.00307, sebiPct: 0.0001, stampBuyPct: 0.015, gstPct: 18 };

export type Side = 'buy' | 'sell';
export type OrderType = 'market' | 'limit' | 'stop' | 'stop-limit';
export interface OrderInput {
  id: string;
  symbol: string;
  side: Side;
  type: OrderType;
  qty: number;
  limit?: number;
  trigger?: number;
}
export type Action = { t: number; kind: 'place'; order: OrderInput } | { t: number; kind: 'cancel'; id: string };

export interface Run {
  v: number;
  seed: string;
  scenario: string;
  charges: Charges;
  now: number; // toT(time)
  actions: Action[];
}

export const newRun = (seed: string, scenario: string, charges: Charges = DEFAULT_CHARGES): Run => ({ v: ENGINE_VERSION, seed, scenario, charges, now: toT(START), actions: [] });

export interface Order extends OrderInput {
  placedAt: number;
  status: 'pending' | 'filled' | 'cancelled' | 'expired' | 'rejected';
  triggered?: boolean;
  note?: string;
}
export interface Fees {
  brokerage: number;
  stt: number;
  exchange: number;
  sebi: number;
  stamp: number;
  gst: number;
  total: number;
}
export interface Trade {
  orderId: string;
  t: number;
  symbol: string;
  side: Side;
  qty: number;
  price: number;
  fees: Fees;
  realised: number; // on sells, after all charges
}
export interface LedgerEntry {
  t: number;
  text: string;
  amount: number;
  balance: number;
}
export interface Holding {
  symbol: string;
  qty: number;
  cost: number; // total, including buy charges
}
export interface Snapshot {
  d: number;
  equity: number;
  invested: number; // market value of holdings
  weights: { symbol: string; value: number }[];
}
export interface State {
  cash: number;
  orders: Order[];
  trades: Trade[];
  ledger: LedgerEntry[];
  holdings: Map<string, Holding>;
  snapshots: Snapshot[]; // one per completed session
}

const p2 = (v: number) => Math.round(v * 100) / 100;

export function feesFor(c: Charges, symbol: string, side: Side, value: number): Fees {
  const kind = BY_SYMBOL.get(symbol)!.kind;
  const exchangeTraded = kind === 'stock' || kind === 'etf';
  const brokerage = exchangeTraded ? p2(Math.min(c.brokerageMax, (value * c.brokeragePct) / 100)) : 0;
  const stt = p2((value * (kind === 'stock' ? c.sttPct : kind === 'etf' && side === 'sell' ? c.sttEtfSellPct : 0)) / 100);
  const exchange = exchangeTraded ? p2((value * c.exchangePct) / 100) : 0;
  const sebi = exchangeTraded ? p2((value * c.sebiPct) / 100) : 0;
  const stamp = side === 'buy' ? p2((value * c.stampBuyPct) / 100) : 0;
  const gst = p2(((brokerage + exchange + sebi) * c.gstPct) / 100);
  return { brokerage, stt, exchange, sebi, stamp, gst, total: p2(brokerage + stt + exchange + sebi + stamp + gst) };
}

/**
 * Execution model: buys pay the ask and sells receive the bid. Market and stop orders also pay
 * slippage that grows with order size (0.1% of price per ₹1 crore, capped at 0.5%).
 */
export function marketPrice(market: Market, symbol: string, side: Side, qty: number, at: Time) {
  const mid = market.mid(symbol, at);
  const bps = market.halfSpreadBps(symbol, at.d) + (BY_SYMBOL.get(symbol)!.kind === 'fund' ? 0 : Math.min(50, (10 * qty * mid) / 1e7));
  return p2(mid * (1 + ((side === 'buy' ? 1 : -1) * bps) / 10_000));
}

/** Cash set aside for a pending buy, with a 2% buffer when the price is not fixed. */
function reservation(market: Market, charges: Charges, o: OrderInput, at: Time) {
  const price = o.type === 'limit' || o.type === 'stop-limit' ? o.limit! : (o.type === 'stop' ? o.trigger! : market.mid(o.symbol, at)) * 1.02;
  return price * o.qty + feesFor(charges, o.symbol, 'buy', price * o.qty).total;
}

export function availability(market: Market, charges: Charges, s: State, at: Time) {
  const pending = s.orders.filter((o) => o.status === 'pending');
  const reservedCash = pending.filter((o) => o.side === 'buy').reduce((a, o) => a + reservation(market, charges, o, at), 0);
  return {
    cash: s.cash - reservedCash,
    qty: (symbol: string) => (s.holdings.get(symbol)?.qty ?? 0) - pending.filter((o) => o.side === 'sell' && o.symbol === symbol).reduce((a, o) => a + o.qty, 0),
  };
}

/** Returns a reason when the order must not be accepted. Used both when playing and when verifying. */
export function validateOrder(market: Market, charges: Charges, s: State, at: Time, o: OrderInput): string | null {
  const inst = BY_SYMBOL.get(o.symbol);
  if (!inst) return 'Unknown instrument.';
  if (!isOpen(at)) return 'The simulated market is closed. Orders are accepted only during the session.';
  if (!Number.isInteger(o.qty) || o.qty < 1 || o.qty > 1_000_000) return 'Quantity must be a whole number of at least 1.';
  if (!['buy', 'sell'].includes(o.side) || !['market', 'limit', 'stop', 'stop-limit'].includes(o.type)) return 'Unsupported order.';
  if (inst.kind === 'fund' && o.type !== 'market') return 'Fund orders are market orders, filled at that day’s closing NAV.';
  const price = (v?: number) => v != null && Number.isFinite(v) && v > 0 && v < 1e7;
  if ((o.type === 'limit' || o.type === 'stop-limit') && !price(o.limit)) return 'Enter a limit price.';
  if ((o.type === 'stop' || o.type === 'stop-limit') && !price(o.trigger)) return 'Enter a trigger price.';
  if (o.type === 'stop' || o.type === 'stop-limit') {
    const ltp = market.mid(o.symbol, at);
    if (o.side === 'sell' && o.trigger! >= ltp) return 'A sell stop trigger must be below the current price.';
    if (o.side === 'buy' && o.trigger! <= ltp) return 'A buy stop trigger must be above the current price.';
  }
  if (s.orders.some((x) => x.id === o.id)) return 'This order was already submitted.';
  if (s.orders.some((x) => x.status === 'pending' && x.symbol === o.symbol && x.side === o.side && x.type === o.type && x.qty === o.qty && x.limit === o.limit && x.trigger === o.trigger)) return 'An identical order is already pending.';
  const free = availability(market, charges, s, at);
  if (o.side === 'sell' && o.qty > free.qty(o.symbol)) return `You can sell at most ${Math.max(0, free.qty(o.symbol))} (short selling is not allowed).`;
  if (o.side === 'buy' && reservation(market, charges, o, at) > free.cash + 1e-6) return 'Not enough available virtual cash for this order including charges.';
  return null;
}

function fill(run: Run, s: State, o: Order, t: number, price: number) {
  const value = p2(price * o.qty);
  const fees = feesFor(run.charges, o.symbol, o.side, value);
  const held = s.holdings.get(o.symbol) ?? { symbol: o.symbol, qty: 0, cost: 0 };
  if (o.side === 'buy' && value + fees.total > s.cash + 1e-6) {
    o.status = 'rejected';
    o.note = 'Not enough cash at the execution price.';
    return;
  }
  if (o.side === 'sell' && o.qty > held.qty) {
    o.status = 'rejected';
    o.note = 'Holding no longer available.';
    return;
  }
  let realised = 0;
  if (o.side === 'buy') {
    s.holdings.set(o.symbol, { symbol: o.symbol, qty: held.qty + o.qty, cost: p2(held.cost + value + fees.total) });
  } else {
    const costOut = p2((held.cost * o.qty) / held.qty);
    realised = p2(value - fees.total - costOut);
    if (held.qty === o.qty) s.holdings.delete(o.symbol);
    else s.holdings.set(o.symbol, { symbol: o.symbol, qty: held.qty - o.qty, cost: p2(held.cost - costOut) });
  }
  const post = (text: string, amount: number) => {
    s.cash = p2(s.cash + amount);
    s.ledger.push({ t, text, amount, balance: s.cash });
  };
  post(`${o.side === 'buy' ? 'Buy' : 'Sell'} ${o.qty} ${o.symbol} @ ${price.toFixed(2)}`, o.side === 'buy' ? -value : value);
  if (fees.total > 0) post(`Charges on ${o.side} ${o.symbol}`, -fees.total);
  s.trades.push({ orderId: o.id, t, symbol: o.symbol, side: o.side, qty: o.qty, price, fees, realised });
  o.status = 'filled';
}

function match(run: Run, market: Market, s: State, o: Order, at: Time) {
  const t = toT(at);
  if (BY_SYMBOL.get(o.symbol)!.kind === 'fund') {
    if (at.m === CLOSED) fill(run, s, o, t, marketPrice(market, o.symbol, o.side, o.qty, at));
    return;
  }
  if (!isOpen(at)) return;
  const ltp = market.mid(o.symbol, at);
  const touch = marketPrice(market, o.symbol, o.side, o.qty, at);
  if (o.type === 'market') return fill(run, s, o, t, touch);
  const buy = o.side === 'buy';
  if ((o.type === 'stop' || o.type === 'stop-limit') && !o.triggered) {
    if (buy ? ltp < o.trigger! : ltp > o.trigger!) return;
    o.triggered = true;
    if (o.type === 'stop') return fill(run, s, o, t, touch);
  }
  const spread = market.halfSpreadBps(o.symbol, at.d) / 10_000;
  const quote = p2(ltp * (1 + (buy ? spread : -spread)));
  if (buy ? quote <= o.limit! : quote >= o.limit!) fill(run, s, o, t, quote);
}

function snapshot(market: Market, s: State, d: number): Snapshot {
  const weights = [...s.holdings.values()].map((h) => ({ symbol: h.symbol, value: p2(h.qty * market.mid(h.symbol, { d, m: CLOSED })) }));
  const invested = p2(weights.reduce((a, w) => a + w.value, 0));
  return { d, invested, equity: p2(s.cash + invested), weights };
}

export interface Simulation {
  state: State;
  now: Time;
  /** Set when an action would not have been allowed: the run has been altered. */
  invalid: string | null;
}

export function simulate(run: Run, market: Market = createMarket(run.seed, run.scenario)): Simulation {
  const s: State = {
    cash: START_CASH,
    orders: [],
    trades: [],
    ledger: [{ t: 0, text: 'Opening virtual cash', amount: START_CASH, balance: START_CASH }],
    holdings: new Map(),
    snapshots: [],
  };
  let invalid: string | null = null;
  let cursor: Time = START;
  let pending: Order[] = [];

  const step = () => {
    // Skip empty stretches: with no pending orders only the daily close matters.
    if (!pending.length && cursor.m !== CLOSED) cursor = { d: cursor.d, m: CLOSED };
    else cursor = advance(cursor, 1);
    for (const o of pending) if (o.status === 'pending') match(run, market, s, o, cursor);
    if (cursor.m === CLOSED) {
      for (const o of pending)
        if (o.status === 'pending') {
          o.status = 'expired';
          o.note = 'Day order not filled before the close.';
        }
      s.snapshots.push(snapshot(market, s, cursor.d));
    }
    pending = pending.filter((o) => o.status === 'pending');
  };
  const runTo = (t: number) => {
    while (toT(cursor) < t) {
      // Stop short of the close if the target is earlier in this session.
      const target = fromT(t);
      if (!pending.length && cursor.m !== CLOSED && target.d === cursor.d && target.m !== CLOSED) cursor = target;
      else step();
    }
  };

  let last = 0;
  for (const a of run.actions) {
    if (a.t < last || a.t > run.now) {
      invalid = 'Actions are out of order.';
      break;
    }
    last = a.t;
    runTo(a.t);
    if (a.kind === 'cancel') {
      const o = pending.find((x) => x.id === a.id);
      if (!o) invalid = 'Cancellation of an order that was not pending.';
      else {
        o.status = 'cancelled';
        pending = pending.filter((x) => x !== o);
      }
    } else {
      const problem = validateOrder(market, run.charges, s, fromT(a.t), a.order);
      if (problem) invalid = problem;
      else {
        const order: Order = { ...a.order, placedAt: a.t, status: 'pending' };
        s.orders.push(order);
        pending.push(order);
      }
    }
    if (invalid) break;
  }
  if (!invalid) runTo(run.now);
  return { state: s, now: fromT(run.now), invalid };
}

export function placeOrder(run: Run, market: Market, order: OrderInput, connected = true): { run: Run } | { error: string } {
  if (!connected) return { error: 'Price feed disconnected. Trading is disabled until it reconnects.' };
  const { state, now } = simulate(run, market);
  const error = validateOrder(market, run.charges, state, now, order);
  return error ? { error } : { run: { ...run, actions: [...run.actions, { t: run.now, kind: 'place', order }] } };
}

export function cancelOrder(run: Run, market: Market, id: string): Run {
  const { state } = simulate(run, market);
  return state.orders.some((o) => o.id === id && o.status === 'pending') ? { ...run, actions: [...run.actions, { t: run.now, kind: 'cancel', id }] } : run;
}

export const stepRun = (run: Run, minutes: number): Run => ({ ...run, now: toT(advance(fromT(run.now), minutes)) });

/** Jump to the close of the current session (or of the next one if already closed). */
export function toClose(run: Run): Run {
  const t = fromT(run.now);
  return { ...run, now: toT({ d: t.m === CLOSED ? t.d + 1 : t.d, m: CLOSED }) };
}
/** Jump to the start of the next session. */
export function toOpen(run: Run): Run {
  const t = fromT(run.now);
  return { ...run, now: toT({ d: t.m === -1 ? t.d : t.d + 1, m: 0 }) };
}

/** Holdings valued at the current simulated price. */
export function valuation(market: Market, sim: Simulation) {
  const { state, now } = sim;
  const rows = [...state.holdings.values()].map((h) => {
    const price = market.mid(h.symbol, now);
    const value = h.qty * price;
    return { ...h, price, value, avg: h.cost / h.qty, pnl: value - h.cost, pnlPct: (value / h.cost - 1) * 100 };
  });
  const invested = rows.reduce((a, r) => a + r.value, 0);
  const equity = state.cash + invested;
  const prior = state.snapshots.filter((x) => x.d < now.d);
  const previous = prior.length ? prior[prior.length - 1].equity : START_CASH;
  return { rows, invested, equity, dayPnl: equity - previous, totalReturnPct: (equity / START_CASH - 1) * 100 };
}
