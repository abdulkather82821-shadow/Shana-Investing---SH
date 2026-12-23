import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { Card, Notice, PageHeader, Progress } from '../components/ui.js';
import { LESSONS, type Lesson } from '../data/lessons.js';
import { useApp } from '../state/AppContext.js';

function LessonView({ l, onBack }: { l: Lesson; onBack: () => void }) {
  const { data, update } = useApp();
  const [picked, setPicked] = useState<number | null>(null);
  return (
    <Card>
      <button className="cursor-pointer text-sm link" onClick={onBack}>← All lessons</button>
      <h1 className="mt-3 text-2xl font-extrabold">{l.title}</h1>
      <p className="text-sm text-slate-500">{l.level} · {l.minutes} min</p>
      <div className="mt-4 max-w-2xl space-y-3">{l.body.map((p) => <p key={p}>{p}</p>)}</div>
      <fieldset className="mt-6 rounded-xl bg-slate-50 p-4">
        <legend className="sr-only">Quiz</legend>
        <p className="font-semibold">{l.quiz.q}</p>
        <div className="mt-3 flex flex-col gap-2">
          {l.quiz.options.map((o, i) => (
            <button key={o} className={`cursor-pointer rounded-lg border px-4 py-2 text-left text-sm ${picked === i ? (i === l.quiz.answer ? 'border-emerald-600 bg-emerald-50' : 'border-red-500 bg-red-50') : 'border-slate-200 bg-white'}`}
              onClick={() => {
                setPicked(i);
                if (i === l.quiz.answer && !data!.lessonsDone.includes(l.id)) update((d) => ({ ...d, lessonsDone: [...d.lessonsDone, l.id] }));
              }}>
              {o}
            </button>
          ))}
        </div>
        {picked != null && <div className="mt-3"><Notice tone={picked === l.quiz.answer ? 'good' : 'warn'}>{picked === l.quiz.answer ? 'Correct. ' : 'Not quite — try again. '}{picked === l.quiz.answer && l.quiz.why}</Notice></div>}
      </fieldset>
    </Card>
  );
}

export default function Learn() {
  const { data } = useApp();
  const [params, setParams] = useSearchParams();
  const open = LESSONS.find((l) => l.id === params.get('l'));
  if (open) return <LessonView key={open.id} l={open} onBack={() => setParams({})} />;
  const done = data!.lessonsDone.filter((id) => LESSONS.some((l) => l.id === id)).length;
  return (
    <div>
      <PageHeader title="Learning centre" subtitle="Short lessons in simple English. Answer the quiz to mark a lesson complete." />
      <Card className="mb-4">
        <p className="mb-2 text-sm font-semibold">{done} of {LESSONS.length} complete</p>
        <Progress value={(done / LESSONS.length) * 100} label="Lessons completed" />
      </Card>
      {(['Basics', 'Protection', 'Building'] as const).map((level) => (
        <div key={level} className="mb-6">
          <h2 className="mb-3 text-lg font-bold">{level}</h2>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {LESSONS.filter((l) => l.level === level).map((l) => (
              <button key={l.id} className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 text-left hover:border-emerald-brand" onClick={() => setParams({ l: l.id })}>
                <p className="font-semibold">{l.title}</p>
                <p className="mt-2 text-xs text-slate-500">{l.minutes} min {data!.lessonsDone.includes(l.id) && <span className="ml-2 font-semibold text-emerald-dark">✓ Completed</span>}</p>
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
