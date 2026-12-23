/**
 * Friendly competition without a server: a result code carries the settings and every action,
 * and the receiver's app replays it. A claimed score is never trusted.
 * Limitation: replay proves trades were legal, not that they were made live. A player who knows
 * the seed can practise or edit timings with hindsight; real ranking needs a server-side ledger.
 */
import { LESSONS } from '../data/lessons.js';
import { goalResult, metrics, MISSIONS, score } from './analytics.js';
import { DEFAULT_CHARGES, simulate, type Run } from './engine.js';
import { createMarket, ENGINE_VERSION, scenarioById, toT } from './market.js';

export interface ResultPayload {
  run: Run;
  name: string;
  quiz: Record<string, number>; // lessonId -> chosen option
}

const MAX_CODE = 60_000;

export function encodeResult(p: ResultPayload) {
  const bytes = new TextEncoder().encode(JSON.stringify(p));
  return 'SHANA1.' + btoa(String.fromCharCode(...bytes));
}

export function verifyResult(code: string) {
  const text = code.trim();
  if (!text.startsWith('SHANA1.') || text.length > MAX_CODE) throw new Error('This is not a Shana result code.');
  let p: ResultPayload;
  try {
    p = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text.slice(7)), (c) => c.charCodeAt(0))));
  } catch {
    throw new Error('The code is damaged or incomplete.');
  }
  const run = p?.run;
  if (!run || !Array.isArray(run.actions) || run.actions.length > 500 || typeof run.seed !== 'string' || run.seed.length > 40) throw new Error('The code is damaged or incomplete.');
  if (run.v !== ENGINE_VERSION) throw new Error('This code came from a different game version.');
  if (scenarioById(run.scenario).id !== run.scenario) throw new Error('Unknown scenario.');
  if (!Number.isInteger(run.now) || run.now < 0 || run.now > toT({ d: 260, m: 0 })) throw new Error('Runs longer than 260 sessions cannot be ranked.');
  // Everyone competes under the same charges, whatever the code says.
  const fair: Run = { ...run, charges: DEFAULT_CHARGES };
  const market = createMarket(fair.seed, fair.scenario);
  const sim = simulate(fair, market);
  if (sim.invalid) throw new Error(`Replay failed: ${sim.invalid}`);
  return { name: String(p.name ?? 'Player').slice(0, 30), ...evaluate(market, sim, p.quiz ?? {}), seed: run.seed, scenario: run.scenario };
}

export function evaluate(market: ReturnType<typeof createMarket>, sim: ReturnType<typeof simulate>, quiz: Record<string, number>) {
  const m = metrics(market, sim);
  const knowledge = LESSONS.filter((l) => quiz[l.id] === l.quiz.answer).length / LESSONS.length;
  // Only missions that can be re-checked from the run itself.
  const checkable = MISSIONS.filter((x) => !x.id.startsWith('learn-') && x.id !== 'watch');
  const done = checkable.filter((x) => x.done({ sim, lessons: [], watch: 0 })).length;
  return { metrics: m, score: score(m, knowledge, done, checkable.length), goal: goalResult(market.scenario.id, m, sim) };
}
