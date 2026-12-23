import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useApp } from '../state/AppContext.js';
import { uid } from '../lib/format.js';
import { cancelOrder, newRun, placeOrder, simulate, stepRun, toClose, toOpen, type Charges, type OrderInput, type Run, type Simulation } from './engine.js';
import { CLOSED, createMarket, fromT, simulatedProvider, type Market, type MarketDataProvider, type Time } from './market.js';
import { emptyGame, type GameData } from './state.js';

interface Ctx {
  game: GameData;
  run: Run;
  market: Market;
  sim: Simulation;
  provider: MarketDataProvider;
  connected: boolean;
  setConnected(v: boolean): void;
  playing: boolean;
  speed: number;
  setSpeed(n: number): void;
  play(): void;
  pause(): void;
  step(minutes: number): void;
  close(): void;
  open(): void;
  place(order: Omit<OrderInput, 'id'>, id: string): string | null;
  cancel(id: string): void;
  switchTo(scenarioId: string): void;
  restart(scenarioId: string, charges?: Charges): void;
  playSeed(run: Run): void;
  setGame(fn: (g: GameData) => GameData): void;
}
const GameCtx = createContext<Ctx | null>(null);
export const useGame = () => useContext(GameCtx)!;

const randomSeed = () => uid().slice(0, 8);

export function GameProvider({ children }: { children: ReactNode }) {
  const { data, update } = useApp();
  const [fallbackSeed] = useState(randomSeed);
  const game = data?.game ?? emptyGame();
  const stored = game.runs[game.activeId] ?? newRun(fallbackSeed, game.activeId);

  // The clock runs in memory and is saved every few ticks, on pause and on every action.
  const [run, setRun] = useState<Run>(stored);
  const runRef = useRef(run);
  runRef.current = run;
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [offlineSince, setOfflineSince] = useState<Time | null>(null);

  const setGame = (fn: (g: GameData) => GameData) => update((d) => ({ ...d, game: fn(d.game ?? emptyGame()) }));
  const save = (next: Run) => {
    runRef.current = next;
    setRun(next);
    setGame((g) => ({ ...g, runs: { ...g.runs, [next.scenario]: next } }));
  };
  const saveRef = useRef(save);
  saveRef.current = save;

  useEffect(() => {
    if (!playing) return;
    let ticks = 0;
    const timer = setInterval(() => {
      const next = stepRun(runRef.current, 1);
      const closed = fromT(next.now).m === CLOSED;
      if (closed) setPlaying(false);
      if (closed || ++ticks % 5 === 0) saveRef.current(next);
      else {
        runRef.current = next;
        setRun(next);
      }
    }, 1000 / speed);
    return () => clearInterval(timer);
  }, [playing, speed]);

  // Save the clock when the player leaves the signed-in area.
  useEffect(() => () => saveRef.current(runRef.current), []);

  const market = useMemo(() => createMarket(run.seed, run.scenario), [run.seed, run.scenario]);
  const sim = useMemo(() => simulate(run, market), [run, market]);
  const provider = useMemo(() => simulatedProvider(market, offlineSince), [market, offlineSince]);

  const switchRun = (next: Run) => {
    setPlaying(false);
    const leaving = runRef.current;
    runRef.current = next;
    setRun(next);
    setGame((g) => ({ ...g, activeId: next.scenario, runs: { ...g.runs, [leaving.scenario]: leaving, [next.scenario]: next } }));
  };

  const value: Ctx = {
    game, run, market, sim, provider,
    connected: !offlineSince,
    setConnected: (v) => setOfflineSince(v ? null : fromT(runRef.current.now)),
    playing, speed, setSpeed,
    play: () => setPlaying(true),
    pause: () => {
      setPlaying(false);
      save(runRef.current);
    },
    step: (n) => save(stepRun(runRef.current, n)),
    close: () => {
      setPlaying(false);
      save(toClose(runRef.current));
    },
    open: () => save(toOpen(runRef.current)),
    place(order, id) {
      const result = placeOrder(runRef.current, market, { ...order, id }, !offlineSince);
      if ('error' in result) return result.error;
      // While paused, move one minute so a market order can fill.
      save(!playing && order.type === 'market' ? stepRun(result.run, 1) : result.run);
      return null;
    },
    cancel: (id) => save(cancelOrder(runRef.current, market, id)),
    switchTo: (id) => switchRun(id === runRef.current.scenario ? runRef.current : (game.runs[id] ?? newRun(randomSeed(), id))),
    restart: (id, charges) => switchRun(newRun(randomSeed(), id, charges)),
    playSeed: switchRun,
    setGame,
  };

  return <GameCtx.Provider value={value}>{children}</GameCtx.Provider>;
}
