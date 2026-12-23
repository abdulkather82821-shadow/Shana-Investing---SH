import { LEVELS } from '../../game/analytics.js';
import { GameShell, Panel, useMissions } from './shared.js';

export default function Missions() {
  const { list, xp, level, ctx } = useMissions();
  return (
    <GameShell title="Missions and levels">
      <Panel title={`Level ${level.number} of ${LEVELS.length}: ${level.name}`} className="mb-3">
        <p className="text-sm">{xp} XP · {ctx.lessons.length} lessons passed</p>
        {level.next && <p className="mt-1 text-xs text-slate-400">Next: {level.next.name} needs {level.next.xp} XP and {level.next.lessons} lessons. XP comes from learning and discipline, never from trade count.</p>}
        <ol className="mt-3 grid gap-1 text-xs sm:grid-cols-4">
          {LEVELS.map((l, i) => <li key={l.name} className={`rounded border px-2 py-1 ${i < level.number ? 'border-gold text-gold-light' : 'border-white/10 text-slate-500'}`}>{i + 1}. {l.name}</li>)}
        </ol>
      </Panel>
      {(['daily', 'weekly', 'monthly', 'once'] as const).map((c) => (
        <Panel key={c} title={c === 'once' ? 'Milestones and lessons' : `${c} missions`} className="mb-3">
          {c !== 'once' && <p className="mb-2 text-xs text-slate-400">Measured in simulated sessions: a day is 1, a week 5, a month 21.</p>}
          <ul className="grid gap-2 md:grid-cols-2">
            {list.filter((m) => m.cadence === c).map((m) => (
              <li key={m.id} className={`rounded-lg border p-3 ${m.claimed ? 'border-up/50 bg-up/5' : 'border-white/10'}`}>
                <p className="flex justify-between gap-2 font-semibold text-white"><span>{m.claimed ? '✓ ' : ''}{m.title}</span><span className="text-gold">+{m.xp} XP</span></p>
                <p className="text-sm">{m.objective}</p>
                <p className="mt-1 text-xs text-slate-400">{m.difficulty} · {m.claimed ? 'Completed' : 'In progress'} · {m.how}</p>
                <p className="mt-1 text-xs text-slate-400">Why: {m.why}</p>
              </li>
            ))}
          </ul>
        </Panel>
      ))}
    </GameShell>
  );
}
