import { useEffect, useId, useState, type ReactNode } from 'react';

export function Card({ title, action, children, className = '' }: { title?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm ${className}`}>
      {(title || action) && (
        <header className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold">{title}</h2>
          {action}
        </header>
      )}
      {children}
    </section>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-extrabold sm:text-3xl">{title}</h1>
        {subtitle && <p className="mt-1 max-w-2xl text-sm text-slate-600">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function NumberField({ label, value, onChange, prefix, suffix, hint, min = 0, max, step = 'any' }: { label: string; value: number; onChange: (v: number) => void; prefix?: string; suffix?: string; hint?: string; min?: number; max?: number; step?: number | 'any' }) {
  const id = useId();
  const [text, setText] = useState(String(value));
  useEffect(() => {
    if (Number(text) !== value) setText(String(value));
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <div className="relative">
        {prefix && <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">{prefix}</span>}
        <input
          id={id}
          className={`input ${prefix ? 'pl-7' : ''} ${suffix ? 'pr-16' : ''}`}
          type="number"
          inputMode="decimal"
          min={min}
          max={max}
          step={step}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            const n = Number(e.target.value);
            if (Number.isFinite(n)) onChange(Math.min(max ?? Infinity, Math.max(min, n)));
          }}
          onBlur={() => setText(String(value))}
        />
        {suffix && <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm text-slate-500">{suffix}</span>}
      </div>
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function TextField({ label, value, onChange, type = 'text', placeholder, hint, required, autoComplete }: { label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string; hint?: string; required?: boolean; autoComplete?: string }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <input id={id} className="input" type={type} value={value} placeholder={placeholder} required={required} autoComplete={autoComplete} onChange={(e) => onChange(e.target.value)} />
      {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}

export function SelectField<T extends string>({ label, value, onChange, options }: { label: string; value: T; onChange: (v: T) => void; options: { value: T; label: string }[] }) {
  const id = useId();
  return (
    <div>
      <label className="label" htmlFor={id}>{label}</label>
      <select id={id} className="input" value={value} onChange={(e) => onChange(e.target.value as T)}>
        {options.map((o) => (
          <option key={o.value} value={o.value}>{o.label}</option>
        ))}
      </select>
    </div>
  );
}

export function Check({ checked, onChange, children }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-start gap-3 text-sm text-slate-700">
      <input type="checkbox" className="mt-0.5 size-4 shrink-0 accent-emerald-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span>{children}</span>
    </label>
  );
}

export function Stat({ label, value, sub, tone = 'default' }: { label: string; value: ReactNode; sub?: ReactNode; tone?: 'default' | 'good' | 'warn' | 'bad' }) {
  const color = { default: 'text-navy-900', good: 'text-emerald-dark', warn: 'text-amber-700', bad: 'text-red-700' }[tone];
  return (
    <div className="min-w-0">
      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 truncate font-display text-2xl font-extrabold ${color}`}>{value}</p>
      {sub && <p className="mt-0.5 text-xs text-slate-500">{sub}</p>}
    </div>
  );
}

export function Progress({ value, label }: { value: number; label: string }) {
  const v = Math.max(0, Math.min(100, value));
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-slate-100">
      <div className="h-full rounded-full bg-gradient-to-r from-emerald-brand to-emerald-light transition-all" style={{ width: `${v}%` }} />
    </div>
  );
}

const TONES = {
  info: 'border-sky-200 bg-sky-50 text-sky-900',
  warn: 'border-amber-200 bg-amber-50 text-amber-900',
  bad: 'border-red-200 bg-red-50 text-red-900',
  good: 'border-emerald-200 bg-emerald-50 text-emerald-900',
  gold: 'border-gold/40 bg-gold-light/30 text-navy-900',
};
export function Notice({ tone = 'info', children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <div className={`rounded-xl border px-4 py-3 text-sm ${TONES[tone]}`}>{children}</div>;
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center">
      <p className="font-semibold">{title}</p>
      {children && <div className="mt-2 text-sm text-slate-600">{children}</div>}
    </div>
  );
}

const PALETTE = ['#0f8a62', '#1f3a63', '#c9a864', '#34c59a', '#5b7db1', '#8a6d2f', '#9ca3af', '#b45309', '#7c3aed', '#be123c'];
export function Donut({ items, center }: { items: { label: string; value: number }[]; center?: ReactNode }) {
  const total = items.reduce((s, i) => s + i.value, 0);
  let offset = 25;
  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row">
      <div className="relative size-40 shrink-0">
        <svg viewBox="0 0 42 42" className="size-40" role="img" aria-label={items.map((i) => `${i.label} ${((i.value / total) * 100).toFixed(0)}%`).join(', ')}>
          <circle cx="21" cy="21" r="15.915" fill="none" stroke="#eef0f3" strokeWidth="5" />
          {total > 0 &&
            items.map((it, i) => {
              const p = (it.value / total) * 100;
              const el = <circle key={it.label} cx="21" cy="21" r="15.915" fill="none" stroke={PALETTE[i % PALETTE.length]} strokeWidth="5" strokeDasharray={`${p} ${100 - p}`} strokeDashoffset={offset} />;
              offset -= p;
              return el;
            })}
        </svg>
        {center && <div className="absolute inset-0 grid place-items-center text-center text-xs text-slate-500">{center}</div>}
      </div>
      <ul className="w-full space-y-1.5 text-sm">
        {items.map((it, i) => (
          <li key={it.label} className="flex items-center justify-between gap-3">
            <span className="flex min-w-0 items-center gap-2">
              <span className="size-2.5 shrink-0 rounded-full" style={{ background: PALETTE[i % PALETTE.length] }} />
              <span className="truncate">{it.label}</span>
            </span>
            <span className="font-semibold tabular-nums">{total ? ((it.value / total) * 100).toFixed(0) : 0}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Stacked yearly bars: a base series plus the remainder up to total. */
export function YearBars({ rows, baseLabel, extraLabel, format }: { rows: { label: string; base: number; total: number }[]; baseLabel: string; extraLabel: string; format: (v: number) => string }) {
  const max = Math.max(...rows.map((r) => Math.max(r.total, r.base)), 1);
  return (
    <div>
      <div className="flex h-44 items-end gap-1" role="img" aria-label={`${baseLabel} and ${extraLabel} by year`}>
        {rows.map((r) => (
          <div key={r.label} className="flex h-full flex-1 flex-col justify-end" title={`Year ${r.label}: ${baseLabel} ${format(r.base)}, total ${format(r.total)}`}>
            <div className="rounded-t bg-gold" style={{ height: `${(Math.max(0, r.total - r.base) / max) * 100}%` }} />
            <div className="bg-navy-700" style={{ height: `${(r.base / max) * 100}%` }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex justify-between text-xs text-slate-500">
        <span>Year {rows[0]?.label}</span>
        <span className="flex gap-3">
          <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-navy-700" />{baseLabel}</span>
          <span className="flex items-center gap-1"><i className="size-2 rounded-sm bg-gold" />{extraLabel}</span>
        </span>
        <span>Year {rows[rows.length - 1]?.label}</span>
      </div>
    </div>
  );
}
