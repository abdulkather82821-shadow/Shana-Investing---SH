import { useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { useGame } from '../../game/GameContext.js';
import { availability, feesFor, marketPrice, type OrderType, type Side } from '../../game/engine.js';
import { BY_SYMBOL, INSTRUMENTS, isOpen, SOURCE, timeLabel, fromT } from '../../game/market.js';
import { inr, uid } from '../../lib/format.js';
import { CandleChart, Delta, GameShell, Panel } from './shared.js';

const KINDS = { all: 'All', stock: 'Shares', etf: 'ETFs', fund: 'Funds', gsec: 'G-Sec', tbill: 'T-bills' } as const;

export default function Trade() {
  const g = useGame();
  const [params, setParams] = useSearchParams();
  const symbol = BY_SYMBOL.has(params.get('s') ?? '') ? params.get('s')! : 'NILGIRI';
  const inst = BY_SYMBOL.get(symbol)!;
  const [kind, setKind] = useState<keyof typeof KINDS>('all');
  const [search, setSearch] = useState('');
  const [side, setSide] = useState<Side>('buy');
  const [chosenType, setType] = useState<OrderType>('market');
  const [qty, setQty] = useState('1');
  const [limit, setLimit] = useState('');
  const [trigger, setTrigger] = useState('');
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  // One id per intended order, so a double click cannot submit it twice.
  const [orderId, setOrderId] = useState(uid);
  const lastSubmit = useRef({ key: '', at: 0 });
  const [tab, setTab] = useState<'orders' | 'trades' | 'ledger'>('orders');

  const type: OrderType = inst.kind === 'fund' ? 'market' : chosenType;
  const q = g.provider.quote(symbol, g.sim.now);
  const n = Math.max(0, Math.floor(Number(qty) || 0));
  const price = type === 'limit' || type === 'stop-limit' ? Number(limit) || 0 : type === 'stop' ? Number(trigger) || 0 : marketPrice(g.market, symbol, side, n, g.sim.now);
  const value = price * n;
  const fees = feesFor(g.run.charges, symbol, side, value);
  const free = availability(g.market, g.run.charges, g.sim.state, g.sim.now);
  const open = isOpen(g.sim.now);
  const starred = g.game.watch.includes(symbol);
  const list = INSTRUMENTS.filter((i) => (kind === 'all' || i.kind === kind) && `${i.symbol} ${i.name} ${i.sector}`.toLowerCase().includes(search.toLowerCase()));

  const submit = () => {
    // A filled market order is no longer pending, so also ignore an identical repeat click.
    const key = [symbol, side, type, n, limit, trigger].join('|');
    if (key === lastSubmit.current.key && Date.now() - lastSubmit.current.at < 1500) return;
    lastSubmit.current = { key, at: Date.now() };
    const error = g.place({ symbol, side, type, qty: n, limit: type === 'limit' || type === 'stop-limit' ? Number(limit) : undefined, trigger: type === 'stop' || type === 'stop-limit' ? Number(trigger) : undefined }, orderId);
    setMessage(error ? { ok: false, text: error } : { ok: true, text: `Order submitted: ${side} ${n} ${symbol}. See its status below.` });
    if (!error) setOrderId(uid());
  };

  return (
    <GameShell title="Trade">
      <div className="grid gap-3 lg:grid-cols-[15rem_1fr_18rem]">
        <Panel className="order-3 lg:order-1">
          <input className="field mb-2" placeholder="Search" aria-label="Search instruments" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="field mb-2" aria-label="Instrument type" value={kind} onChange={(e) => setKind(e.target.value as keyof typeof KINDS)}>
            {Object.entries(KINDS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
          <ul className="max-h-80 overflow-y-auto lg:max-h-[34rem]">
            {list.map((i) => {
              const x = g.provider.quote(i.symbol, g.sim.now);
              return (
                <li key={i.symbol}>
                  <button className={`flex w-full cursor-pointer items-center justify-between gap-2 rounded px-2 py-1.5 text-left text-xs ${i.symbol === symbol ? 'bg-white/10' : 'hover:bg-white/5'}`} onClick={() => { setParams({ s: i.symbol }, { replace: true }); setMessage(null); setLimit(''); setTrigger(''); setOrderId(uid()); }}>
                    <span className="min-w-0"><span className="block font-bold text-white">{i.symbol}</span><span className="block truncate text-slate-400">{i.name}</span></span>
                    <span className="text-right"><span className="block tabular-nums">{x.ltp.toFixed(2)}</span><Delta v={x.changePct} /></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Panel>

        <Panel className="order-1 min-w-0 lg:order-2">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-lg font-extrabold text-white">{inst.name}</h2>
              <p className="text-xs text-slate-400">{symbol} · {inst.sector}</p>
            </div>
            <button className="gbtn" aria-pressed={starred} onClick={() => g.setGame((d) => ({ ...d, watch: starred ? d.watch.filter((s) => s !== symbol) : [...d.watch, symbol] }))}>{starred ? '★ Watching' : '☆ Watch'}</button>
          </div>
          <p className="font-display text-3xl font-extrabold tabular-nums text-white">₹{q.ltp.toFixed(2)} <span className="text-base"><Delta v={q.change} suffix="" /> (<Delta v={q.changePct} />)</span></p>
          <dl className="my-3 grid grid-cols-3 gap-2 text-xs sm:grid-cols-6">
            {[['Open', q.open], ['High', q.high], ['Low', q.low], ['Prev close', q.prevClose], ['Bid', q.bid], ['Ask', q.ask]].map(([l, v]) => (
              <div key={l}><dt className="text-slate-400">{l}</dt><dd className="font-semibold tabular-nums">{(v as number).toFixed(2)}</dd></div>
            ))}
          </dl>
          <p className="mb-2 text-[11px] text-slate-400">
            <span className="chip">{q.freshness}</span> Volume {q.volume.toLocaleString('en-IN')} · {SOURCE} · {timeLabel(q.asOf)}
            {inst.kind === 'fund' && ' · NAV publishes after each close'}
          </p>
          <CandleChart symbol={symbol} bars={g.market.bars(symbol, q.asOf, 90)} />
        </Panel>

        <Panel title="Order ticket" className="order-2 lg:order-3">
          <div className="mb-2 grid grid-cols-2 gap-1">
            {(['buy', 'sell'] as const).map((s) => (
              <button key={s} aria-pressed={side === s} className={`gbtn ${side === s ? (s === 'buy' ? 'gbtn-go' : 'gbtn-stop') : ''}`} onClick={() => setSide(s)}>{s === 'buy' ? 'Buy' : 'Sell'}</button>
            ))}
          </div>
          <label className="flabel">Order type
            <select className="field" value={type} disabled={inst.kind === 'fund'} onChange={(e) => setType(e.target.value as OrderType)}>
              <option value="market">Market</option>
              <option value="limit">Limit</option>
              <option value="stop">Stop-loss (market)</option>
              <option value="stop-limit">Stop-limit</option>
            </select>
          </label>
          <label className="flabel">Quantity<input className="field" type="number" min={1} step={1} value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          {(type === 'stop' || type === 'stop-limit') && <label className="flabel">Trigger price<input className="field" type="number" value={trigger} onChange={(e) => setTrigger(e.target.value)} /></label>}
          {(type === 'limit' || type === 'stop-limit') && <label className="flabel">Limit price<input className="field" type="number" value={limit} onChange={(e) => setLimit(e.target.value)} /></label>}
          <dl className="my-3 space-y-1 text-xs">
            <div className="flex justify-between"><dt className="text-slate-400">Estimated value</dt><dd>{inr(value, true)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-400">Estimated charges</dt><dd>{inr(fees.total, true)}</dd></div>
            <div className="flex justify-between text-sm font-bold text-white"><dt>{side === 'buy' ? 'You pay' : 'You receive'}</dt><dd>{inr(side === 'buy' ? value + fees.total : Math.max(0, value - fees.total), true)}</dd></div>
            <div className="flex justify-between"><dt className="text-slate-400">{side === 'buy' ? 'Available cash' : 'Available to sell'}</dt><dd>{side === 'buy' ? inr(free.cash) : free.qty(symbol)}</dd></div>
          </dl>
          <details className="mb-3 text-xs text-slate-400">
            <summary className="cursor-pointer">Charges and execution rules</summary>
            <p className="mt-1">Brokerage {fees.brokerage}, STT {fees.stt}, exchange {fees.exchange}, SEBI {fees.sebi}, stamp {fees.stamp}, GST {fees.gst}.</p>
            <p className="mt-1">Buys pay the ask, sells receive the bid. Market and stop orders add slippage for size. Orders fill from the next simulated minute, last for that day only, and no short selling. A stop is a trigger, not a guaranteed price. Cash is available immediately (real markets settle a day later).</p>
          </details>
          <button className={`gbtn w-full py-2.5 ${side === 'buy' ? 'gbtn-go' : 'gbtn-stop'}`} disabled={!open || !g.connected || n < 1} onClick={submit}>
            {!g.connected ? 'Feed disconnected' : !open ? 'Market closed' : `Place ${side} order`}
          </button>
          {message && <p role="status" className={`mt-2 text-sm ${message.ok ? 'text-up' : 'text-down'}`}>{message.text}</p>}
        </Panel>
      </div>

      <Panel className="mt-3">
        <div className="mb-2 flex gap-1" role="tablist">
          {(['orders', 'trades', 'ledger'] as const).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`gbtn capitalize ${tab === t ? 'gbtn-go' : ''}`} onClick={() => setTab(t)}>{t === 'ledger' ? 'Cash ledger' : t}</button>
          ))}
        </div>
        <div className="max-h-72 overflow-auto">
          {tab === 'orders' && (
            <table className="gtable">
              <thead><tr><th>Placed</th><th>Order</th><th>Status</th><th /></tr></thead>
              <tbody>
                {[...g.sim.state.orders].reverse().map((o) => (
                  <tr key={o.id}>
                    <td>{timeLabel(fromT(o.placedAt)).slice(0, 16)}</td>
                    <td>{o.side} {o.qty} {o.symbol} · {o.type}{o.trigger ? ` · trigger ${o.trigger}` : ''}{o.limit ? ` · limit ${o.limit}` : ''}</td>
                    <td><span className="chip">{o.status}{o.status === 'pending' && o.triggered ? ' · triggered' : ''}</span> {o.note}</td>
                    <td>{o.status === 'pending' && <button className="gbtn" onClick={() => g.cancel(o.id)}>Cancel</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'trades' && (
            <table className="gtable">
              <thead><tr><th>Time</th><th>Trade</th><th>Price</th><th>Charges</th><th>Realised P&L</th></tr></thead>
              <tbody>
                {[...g.sim.state.trades].reverse().map((t) => (
                  <tr key={t.orderId}><td>{timeLabel(fromT(t.t)).slice(0, 16)}</td><td>{t.side} {t.qty} {t.symbol}</td><td>{t.price.toFixed(2)}</td><td>{inr(t.fees.total, true)}</td><td className={t.realised >= 0 ? 'text-up' : 'text-down'}>{t.side === 'sell' ? inr(t.realised, true) : '—'}</td></tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'ledger' && (
            <table className="gtable">
              <thead><tr><th>Time</th><th>Entry</th><th>Amount</th><th>Balance</th></tr></thead>
              <tbody>
                {[...g.sim.state.ledger].reverse().map((l, i) => (
                  <tr key={i}><td>{timeLabel(fromT(l.t)).slice(0, 16)}</td><td>{l.text}</td><td className={l.amount >= 0 ? 'text-up' : 'text-down'}>{inr(l.amount, true)}</td><td>{inr(l.balance, true)}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </Panel>
    </GameShell>
  );
}
