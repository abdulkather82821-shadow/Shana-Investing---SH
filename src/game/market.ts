/**
 * The simulated market. Every company, index, fund and price here is INVENTED.
 * Prices are a deterministic function of (seed, scenario, symbol, simulated time), so a game
 * can be replayed and verified exactly. No exchange data is used.
 */

export const SOURCE = 'Shana simulated market';
/** Bump when price generation or matching changes: old challenge codes must then be rejected. */
export const ENGINE_VERSION = 1;

export type Kind = 'stock' | 'etf' | 'fund' | 'gsec' | 'tbill';
export interface Instrument {
  symbol: string;
  name: string;
  kind: Kind;
  sector: string;
  base: number;
  beta: number;
  vol: number; // idiosyncratic daily volatility
  drift: number; // daily
  adv: number; // average daily volume, units
  /** Invented fundamentals, for the comparison and valuation exercises. */
  eps?: number;
  bvps?: number;
  debtToEquity?: number;
  growthPct?: number;
}

const stock = (symbol: string, name: string, sector: string, base: number, beta: number, vol: number, eps: number, bvps: number, debtToEquity: number, growthPct: number): Instrument => ({
  symbol, name, sector, base, beta, vol, eps, bvps, debtToEquity, growthPct, kind: 'stock', drift: 0.0001, adv: Math.round(4e8 / base),
});
const other = (symbol: string, name: string, kind: Kind, sector: string, base: number, beta: number, vol: number, drift: number): Instrument => ({
  symbol, name, kind, sector, base, beta, vol, drift, adv: Math.round(8e8 / base),
});

export const INSTRUMENTS: Instrument[] = [
  stock('NILGIRI', 'Nilgiri Bank', 'Banking', 1420, 1.15, 0.010, 82, 540, 0, 13),
  stock('KAVERI', 'Kaveri Finance Bank', 'Banking', 612, 1.3, 0.013, 41, 280, 0, 16),
  stock('SAHYA', 'Sahyadri Credit', 'Banking', 2850, 1.25, 0.012, 118, 760, 0, 19),
  stock('DECCBK', 'Deccan Union Bank', 'Banking', 148, 1.4, 0.017, 16, 132, 0, 8),
  stock('VAIGAI', 'Vaigai Software', 'Technology', 3380, 0.85, 0.011, 131, 420, 0.05, 11),
  stock('CLOUDN', 'Cloudnine Systems', 'Technology', 1210, 0.95, 0.014, 46, 190, 0.1, 17),
  stock('PALAR', 'Palar Digital', 'Technology', 455, 1.1, 0.019, 9, 76, 0.2, 28),
  stock('YERCAUD', 'Yercaud Pharma', 'Healthcare', 1680, 0.6, 0.012, 64, 390, 0.15, 12),
  stock('AROGYA', 'Arogya Hospitals', 'Healthcare', 5120, 0.7, 0.014, 96, 610, 0.45, 18),
  stock('MEDIQ', 'Mediq Labs', 'Healthcare', 930, 0.65, 0.017, 28, 210, 0.1, 9),
  stock('MARINA', 'Marina Foods', 'Consumer', 2240, 0.55, 0.009, 44, 170, 0.05, 8),
  stock('THARAGA', 'Tharaga Retail', 'Consumer', 3960, 0.9, 0.015, 38, 300, 0.6, 24),
  stock('KOLLI', 'Kolli Home Care', 'Consumer', 520, 0.6, 0.010, 13, 62, 0.1, 7),
  stock('METTUR', 'Mettur Steel', 'Materials', 168, 1.35, 0.018, 11, 104, 0.9, 6),
  stock('SHEVA', 'Shevaroy Cement', 'Materials', 7450, 1.05, 0.012, 240, 2100, 0.3, 10),
  stock('AMBAR', 'Ambar Chemicals', 'Materials', 1890, 1.0, 0.016, 52, 410, 0.35, 14),
  stock('SURYA', 'Surya Grid Power', 'Energy', 334, 0.9, 0.014, 21, 145, 1.4, 10),
  stock('BAYOIL', 'Bay Oil & Gas', 'Energy', 1275, 1.0, 0.012, 98, 690, 0.5, 6),
  stock('WINDM', 'Muppandal Renewables', 'Energy', 96, 1.2, 0.024, 2.1, 24, 2.1, 35),
  stock('SALEMM', 'Salem Motors', 'Automobile', 9800, 1.1, 0.013, 410, 2600, 0.1, 12),
  stock('PEDAL', 'Pedal & Piston', 'Automobile', 2410, 1.0, 0.014, 101, 620, 0.2, 13),
  stock('EVOLT', 'Evolt Mobility', 'Automobile', 212, 1.45, 0.028, -4, 31, 1.1, 45),
  stock('TOWERS', 'Coral Telecom', 'Telecom & Infra', 1145, 0.75, 0.012, 24, 165, 1.6, 15),
  stock('BRIDGE', 'Pamban Infrastructure', 'Telecom & Infra', 3520, 1.2, 0.015, 128, 900, 1.2, 14),
  other('LARGEETF', 'Large 16 Index ETF', 'etf', 'Index', 100, 1.0, 0.001, 0.0001),
  other('BANKETF', 'Bank Index ETF', 'etf', 'Banking', 100, 1.25, 0.004, 0.0001),
  other('GOLDETF', 'Gold ETF', 'etf', 'Gold', 62, -0.15, 0.008, 0.0002),
  other('LIQUIDETF', 'Liquid ETF', 'etf', 'Cash-like', 1000, 0, 0.00002, 0.00024),
  other('INDEXFUND', 'Broad Market Index Fund (NAV)', 'fund', 'Index', 48, 0.98, 0.0008, 0.0001),
  other('BALFUND', 'Balanced Advantage Fund (NAV)', 'fund', 'Hybrid', 36, 0.5, 0.002, 0.0002),
  other('GSEC2041', 'Government Security 2041', 'gsec', 'Government', 101, -0.05, 0.002, 0.00025),
  other('TBILL91', '91-day Treasury Bill', 'tbill', 'Government', 98.4, 0, 0, 0.00025),
];
export const BY_SYMBOL = new Map(INSTRUMENTS.map((i) => [i.symbol, i]));

const STOCKS = INSTRUMENTS.filter((i) => i.kind === 'stock');
export const INDICES = [
  { id: 'L16', name: 'Shana Large 16', base: 20000, members: [0, 1, 2, 4, 5, 7, 8, 10, 11, 14, 17, 19, 20, 22, 23, 16].map((i) => STOCKS[i].symbol) },
  { id: 'N8', name: 'Shana Next 8', base: 12000, members: [3, 6, 9, 12, 13, 15, 18, 21].map((i) => STOCKS[i].symbol) },
  { id: 'BANK', name: 'Shana Bank', base: 45000, members: [0, 1, 2, 3].map((i) => STOCKS[i].symbol) },
  { id: 'B24', name: 'Shana Broad 24', base: 16000, members: STOCKS.map((i) => i.symbol) },
];

// ───────────────────────── Scenarios ─────────────────────────

export interface Shock {
  from: number; // trading day index
  to: number;
  market?: number; // extra daily market return
  volScale?: number;
  sectors?: Record<string, number>; // extra daily return
  spreadBps?: number; // overrides the normal half-spread
}
export interface Scenario {
  id: string;
  name: string;
  mode: 'career' | 'crisis' | 'challenge';
  brief: string;
  lesson?: string;
  days?: number; // length of a challenge or crisis
  shocks: Shock[];
  goal?: { returnPct: number; maxDrawdownPct: number; minSectors: number };
}

export const SCENARIOS: Scenario[] = [
  { id: 'career', name: 'Career market', mode: 'career', brief: 'Your main account. An ordinary invented market with good and bad days.', shocks: [] },
  { id: 'crash', name: 'Sudden market crash', mode: 'crisis', days: 40, brief: 'Hypothetical: after a calm week, a panic takes about a quarter off share prices, followed by a partial rebound.', lesson: 'Diversifying across asset types and keeping cash matters more than predicting the day of a fall.', shocks: [{ from: 5, to: 15, market: -0.027, volScale: 2.2 }, { from: 16, to: 30, market: 0.006, volScale: 1.5 }] },
  { id: 'rates', name: 'Surprise rate rise', mode: 'crisis', days: 40, brief: 'Hypothetical: interest rates jump. Lenders, debt-heavy companies and long-dated bonds fall.', lesson: 'Long bonds are safe from default but not from price falls. Debt-heavy companies suffer when rates rise.', shocks: [{ from: 6, to: 18, market: -0.006, volScale: 1.4, sectors: { Banking: -0.01, 'Telecom & Infra': -0.011, Energy: -0.008, Government: -0.004 } }] },
  { id: 'sector', name: 'Technology shock', mode: 'crisis', days: 40, brief: 'Hypothetical: global clients cancel technology contracts and that one sector slides for weeks.', lesson: 'A portfolio concentrated in one sector can fall hard while the wider market barely moves.', shocks: [{ from: 4, to: 24, sectors: { Technology: -0.02 }, volScale: 1.2 }] },
  { id: 'liquidity', name: 'Liquidity freeze', mode: 'crisis', days: 30, brief: 'Hypothetical: buyers disappear. Bid-ask spreads widen sharply and selling becomes expensive.', lesson: 'The price on screen is not the price you get when everyone is selling. Limit orders protect you.', shocks: [{ from: 5, to: 20, market: -0.009, volScale: 1.8, spreadBps: 90 }] },
  { id: 'steady', name: '60-day steady builder', mode: 'challenge', days: 60, brief: 'Grow the account at least 3% without ever falling more than 8% from a peak, using 4 or more sectors.', goal: { returnPct: 3, maxDrawdownPct: 8, minSectors: 4 }, shocks: [] },
  { id: 'storm', name: '40-day storm survival', mode: 'challenge', days: 40, brief: 'A rough market. Finish above -5%, with drawdown under 10%, holding 3 or more sectors.', goal: { returnPct: -5, maxDrawdownPct: 10, minSectors: 3 }, shocks: [{ from: 8, to: 20, market: -0.012, volScale: 1.8 }] },
];
export const scenarioById = (id: string) => SCENARIOS.find((s) => s.id === id) ?? SCENARIOS[0];

// ───────────────────────── Calendar and sessions ─────────────────────────

export const SESSION_MINUTES = 375; // 09:15 – 15:30 IST
export const PRE_OPEN = -1;
export const CLOSED = SESSION_MINUTES;

/** Simulated holiday calendar (month-day). Edit here; it is the only place holidays are defined. */
export const HOLIDAYS: Record<string, string> = {
  '01-26': 'Republic Day',
  '04-14': 'Ambedkar Jayanti',
  '05-01': 'Maharashtra Day',
  '08-15': 'Independence Day',
  '10-02': 'Gandhi Jayanti',
  '12-25': 'Christmas',
};
/** Festival evenings with a one-hour special session instead of the normal one. */
export const MUHURAT: Record<string, string> = { '2031-11-14': 'Muhurat trading', '2032-11-02': 'Muhurat trading' };
/** A deliberately future date so nothing here can be mistaken for real history. */
const START_DATE = '2031-01-06';

export interface TradingDay {
  date: string;
  muhurat: boolean;
  open: number; // minutes after midnight IST
  length: number;
  skipped: string[]; // weekday holidays skipped since the previous session
}
const calendar: TradingDay[] = [];
export function tradingDay(d: number): TradingDay {
  while (calendar.length <= d) {
    const cursor = new Date((calendar.length ? calendar[calendar.length - 1].date : START_DATE) + 'T00:00:00Z');
    if (calendar.length) cursor.setUTCDate(cursor.getUTCDate() + 1);
    const skipped: string[] = [];
    for (;;) {
      const date = cursor.toISOString().slice(0, 10);
      const muhurat = date in MUHURAT;
      const holiday = HOLIDAYS[date.slice(5)];
      const weekend = cursor.getUTCDay() === 0 || cursor.getUTCDay() === 6;
      if (muhurat || (!weekend && !holiday)) {
        calendar.push(muhurat ? { date, muhurat, open: 18 * 60, length: 60, skipped } : { date, muhurat, open: 9 * 60 + 15, length: SESSION_MINUTES, skipped });
        break;
      }
      if (holiday && !weekend) skipped.push(`${date} ${holiday}`);
      cursor.setUTCDate(cursor.getUTCDate() + 1);
    }
  }
  return calendar[d];
}

export interface Time {
  d: number; // trading day index
  m: number; // PRE_OPEN, 0..length-1 while open, CLOSED after the close
}
export const START: Time = { d: 0, m: PRE_OPEN };
export const toT = ({ d, m }: Time) => d * 400 + m + 1;
export const fromT = (t: number): Time => ({ d: Math.floor(t / 400), m: (t % 400) - 1 });
export const isOpen = (t: Time) => t.m >= 0 && t.m < tradingDay(t.d).length;
export const phaseLabel = (t: Time) => (t.m === PRE_OPEN ? 'Pre-open' : isOpen(t) ? (tradingDay(t.d).muhurat ? 'Muhurat session' : 'Market open') : 'Market closed');

export function timeLabel(t: Time) {
  const day = tradingDay(t.d);
  const mins = day.open + (t.m === PRE_OPEN ? -15 : Math.min(t.m, day.length));
  return `${day.date} ${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')} IST (simulated)`;
}

/** Advance the clock by session minutes, passing through pre-open and close. */
export function advance(t: Time, minutes: number): Time {
  let { d, m } = t;
  for (let i = 0; i < minutes; i++) {
    if (m === CLOSED) {
      d++;
      m = PRE_OPEN;
    } else {
      m++;
      if (m >= tradingDay(d).length) m = CLOSED;
    }
  }
  return { d, m };
}

// ───────────────────────── Price generation ─────────────────────────

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
function rng(key: string) {
  let a = hash(key);
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let x = Math.imul(a ^ (a >>> 15), 1 | a);
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
  };
}
const normal = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

export const HISTORY_DAYS = 120; // generated before day 0 so charts have context

export interface Bar {
  d: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export function createMarket(seed: string, scenarioId: string) {
  const scenario = scenarioById(scenarioId);
  const key = `${seed}|${scenario.id}`;
  const shockAt = (d: number) => scenario.shocks.filter((s) => d >= s.from && d <= s.to);
  const closes = new Map<string, number[]>(); // index 0 = day -HISTORY_DAYS
  const paths = new Map<string, number[]>();

  function dayReturn(i: Instrument, d: number) {
    const shocks = shockAt(d);
    const scale = Math.max(1, ...shocks.map((s) => s.volScale ?? 1));
    const market = normal(rng(`${key}|mkt|${d}`)) * 0.008 * scale + 0.0003 + shocks.reduce((a, s) => a + (s.market ?? 0), 0);
    const sector = normal(rng(`${key}|sec|${i.sector}|${d}`)) * (i.kind === 'stock' ? 0.006 : 0.001) + shocks.reduce((a, s) => a + (s.sectors?.[i.sector] ?? 0), 0);
    const own = normal(rng(`${key}|own|${i.symbol}|${d}`)) * i.vol * scale;
    if (i.kind === 'tbill') return i.drift;
    const sectorWeight = i.kind === 'gsec' || i.sector === 'Banking' || i.kind === 'stock' ? 1 : 0;
    return Math.max(-0.18, Math.min(0.18, i.drift + i.beta * market + sectorWeight * sector + own));
  }

  function closeOf(symbol: string, d: number): number {
    const i = BY_SYMBOL.get(symbol)!;
    let list = closes.get(symbol);
    if (!list) closes.set(symbol, (list = [i.base]));
    while (list.length <= d + HISTORY_DAYS) {
      const day = list.length - HISTORY_DAYS;
      list.push(Math.max(1, list[list.length - 1] * (1 + dayReturn(i, day))));
    }
    return list[Math.max(0, d + HISTORY_DAYS)];
  }

  /** Minute-by-minute mid prices for one session: an opening gap, then a random walk ending at the close. */
  function path(symbol: string, d: number): number[] {
    const id = `${symbol}|${d}`;
    let p = paths.get(id);
    if (p) return p;
    const i = BY_SYMBOL.get(symbol)!;
    const length = tradingDay(Math.max(0, d)).length;
    const prev = closeOf(symbol, d - 1);
    const close = closeOf(symbol, d);
    const r = rng(`${key}|path|${id}`);
    const total = Math.log(close / prev);
    const calm = i.kind === 'tbill' || i.symbol === 'LIQUIDETF' ? 0 : 1;
    const gap = calm * (total * 0.25 + normal(r) * i.vol * 0.15);
    const walk = [0];
    for (let m = 1; m < length; m++) walk.push(walk[m - 1] + calm * normal(r) * (i.vol + 0.004) * 0.05);
    const end = walk[length - 1];
    p = walk.map((w, m) => {
      const f = m / (length - 1);
      return Math.round(prev * Math.exp(gap + (total - gap) * f + w - end * f) * 100) / 100;
    });
    if (paths.size > 6000) paths.clear();
    paths.set(id, p);
    return p;
  }

  /** Last traded mid at a time. Never looks past `t`. */
  function mid(symbol: string, t: Time): number {
    const i = BY_SYMBOL.get(symbol)!;
    const round = (v: number) => Math.round(v * 100) / 100;
    // Fund NAVs publish once a day, after the close.
    if (i.kind === 'fund') return round(closeOf(symbol, t.m === CLOSED ? t.d : t.d - 1));
    if (t.m === PRE_OPEN) return round(closeOf(symbol, t.d - 1));
    const p = path(symbol, t.d);
    return p[Math.min(t.m, p.length - 1)];
  }

  const halfSpreadBps = (symbol: string, d: number) => {
    const i = BY_SYMBOL.get(symbol)!;
    const stressed = Math.max(0, ...shockAt(d).map((s) => s.spreadBps ?? 0));
    if (i.kind === 'fund') return 0;
    return stressed && i.kind !== 'tbill' ? stressed : i.kind === 'stock' ? 5 : 2;
  };

  /** Completed daily bars plus, if the session has started, today's partial bar. */
  function bars(symbol: string, t: Time, count: number): Bar[] {
    const out: Bar[] = [];
    const last = t.m === PRE_OPEN ? t.d - 1 : t.d;
    const adv = BY_SYMBOL.get(symbol)!.adv;
    for (let d = Math.max(-HISTORY_DAYS + 1, last - count + 1); d <= last; d++) {
      const prices = path(symbol, d).slice(0, d === t.d && t.m !== CLOSED ? t.m + 1 : undefined);
      const done = prices.length / path(symbol, d).length;
      out.push({ d, open: prices[0], high: Math.max(...prices), low: Math.min(...prices), close: prices[prices.length - 1], volume: Math.round(adv * (0.6 + rng(`${key}|vol|${symbol}|${d}`)() * 0.9) * done) });
    }
    return out;
  }

  function indexValue(indexId: string, t: Time) {
    const ix = INDICES.find((x) => x.id === indexId)!;
    const at = (f: (s: string) => number) => ix.members.reduce((a, s) => a + f(s) / BY_SYMBOL.get(s)!.base, 0) / ix.members.length;
    const value = ix.base * at((s) => mid(s, t));
    const prev = ix.base * at((s) => closeOf(s, (t.m === PRE_OPEN ? t.d - 1 : t.d) - 1));
    return { id: ix.id, name: ix.name, value, changePct: (value / prev - 1) * 100 };
  }

  return { scenario, seed, mid, closeOf, path, bars, halfSpreadBps, indexValue };
}
export type Market = ReturnType<typeof createMarket>;

// ───────────────────────── Provider adapter ─────────────────────────

export interface Quote {
  symbol: string;
  name: string;
  ltp: number;
  bid: number;
  ask: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  change: number;
  changePct: number;
  volume: number;
  asOf: Time;
  source: string;
  freshness: 'SIMULATED' | 'SIMULATED · CLOSED' | 'STALE';
}

export interface MarketDataProvider {
  id: string;
  kind: 'simulated' | 'live';
  status(): { ok: boolean; detail: string };
  quote(symbol: string, now: Time): Quote;
}

/** `offlineSince` is the connection-loss drill: quotes freeze at that time and are flagged stale. */
export function simulatedProvider(market: Market, offlineSince: Time | null = null): MarketDataProvider {
  return {
    id: 'shana-sim',
    kind: 'simulated',
    status: () => (offlineSince ? { ok: false, detail: `Disconnected. Last valid update ${timeLabel(offlineSince)}.` } : { ok: true, detail: 'Simulator running in your browser.' }),
    quote(symbol, now) {
      const t = offlineSince ?? now;
      const i = BY_SYMBOL.get(symbol)!;
      const ltp = market.mid(symbol, t);
      const live = i.kind !== 'fund';
      const bar = market.bars(symbol, live ? t : { d: t.m === CLOSED ? t.d : t.d - 1, m: CLOSED }, 1)[0];
      const prevDay = bar.d - 1;
      const prevClose = Math.round(market.closeOf(symbol, prevDay) * 100) / 100;
      const spread = market.halfSpreadBps(symbol, t.d) / 10_000;
      return {
        symbol, name: i.name, ltp,
        bid: Math.round(ltp * (1 - spread) * 100) / 100,
        ask: Math.round(ltp * (1 + spread) * 100) / 100,
        open: bar.open, high: bar.high, low: bar.low, prevClose,
        change: ltp - prevClose,
        changePct: (ltp / prevClose - 1) * 100,
        volume: bar.volume,
        asOf: t,
        source: SOURCE,
        freshness: offlineSince ? 'STALE' : isOpen(t) ? 'SIMULATED' : 'SIMULATED · CLOSED',
      };
    },
  };
}

/** Live exchange data is deliberately unavailable. See docs/MARKET_DATA_PROVIDER_REPORT.md. */
export const LIVE_BLOCKERS = [
  'SEBI allows market data for education only with a 30-day lag, no monetary incentive and a legal agreement (circular of 8 May 2026).',
  'NSE’s data policy (clause 7.4) says its market data shall not be provided to virtual trading, simulation or gaming apps.',
  'No written permission from SEBI or an exchange is on file, so no live provider is configured.',
];
