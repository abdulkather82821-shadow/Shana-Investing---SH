import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { Check, Notice, PageHeader } from '../components/ui.js';
import { askAi } from '../lib/api.js';
import { profileContext } from '../lib/advisor/context.js';
import { ruleReply } from '../lib/advisor/engine.js';
import { detectFlags } from '../lib/advisor/guardrails.js';
import { uid } from '../lib/format.js';
import { hasConsent, type ChatMessage } from '../lib/types.js';
import { useApp } from '../state/AppContext.js';

const STARTERS = ['I have ₹500 a month. Where do I start?', 'Is a SIP guaranteed?', 'Can I turn ₹5,000 into ₹50,000 in 3 months?', 'Should I take a loan to invest in options?'];

export default function Advisor() {
  const { data, update, ai, session, setConsent } = useApp();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const end = useRef<HTMLDivElement>(null);
  const aiConsent = hasConsent(data!, 'ai');
  const canUseAi = ai.enabled && aiConsent && (!ai.needsSignIn || !!session?.accessToken);

  useEffect(() => {
    if (data!.chat.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [data!.chat.length, busy]); // eslint-disable-line react-hooks/exhaustive-deps

  async function send(q: string) {
    const question = q.trim().slice(0, 1000);
    if (!question || busy) return;
    setText('');
    setBusy(true);
    const history = data!.chat;
    const mine: ChatMessage = { id: uid(), role: 'user', text: question, at: new Date().toISOString() };
    update((d) => ({ ...d, chat: [...d.chat, mine].slice(-100) }));

    const rules = ruleReply(question, data!.profile);
    let reply: ChatMessage = { id: uid(), role: 'assistant', text: rules.text, at: new Date().toISOString(), source: 'rules', flags: rules.flags, links: rules.links };
    if (canUseAi && !rules.final) {
      try {
        const res = await askAi(
          {
            messages: [...history.slice(-8).map((m) => ({ role: m.role, content: m.text.slice(0, 4000) })), { role: 'user', content: question }],
            context: data!.profile ? profileContext(data!.profile) : undefined,
            safetyNotes: detectFlags(question).map((f) => f.message).join('\n') || undefined,
          },
          (await session?.accessToken?.()) ?? null,
        );
        const warnings = detectFlags(question).map((f) => `⚠️ ${f.message}`).join('\n');
        reply = { ...reply, source: 'ai', text: [warnings, res.answer].filter(Boolean).join('\n\n') };
      } catch (e) {
        reply.text = `(AI model unavailable: ${(e as Error).message} Showing the built-in guide.)\n\n${reply.text}`;
      }
    }
    update((d) => ({ ...d, chat: [...d.chat, reply].slice(-100) }));
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title="Money guide"
        subtitle="Ask in plain English. Education and decision support — not regulated investment advice."
        action={data!.chat.length > 0 && <button className="btn btn-secondary" onClick={() => update((d) => ({ ...d, chat: [] }))}>Clear chat</button>}
      />
      <div className="mb-3 space-y-2">
        <Notice tone={canUseAi ? 'good' : 'gold'}>
          {canUseAi ? (
            <>AI model on. Your question and a rounded, name-free summary are sent to the configured AI provider. Safety checks run before and after.</>
          ) : ai.enabled ? (
            <>Using the built-in rule-based guide. {ai.needsSignIn && !session?.accessToken ? <>Sign in with a cloud account to use the AI model.</> : <>Allow sharing below to use the AI model.</>}</>
          ) : (
            <>Using the <strong>built-in rule-based guide</strong> (not a generative AI). An AI model can be connected by the site operator.</>
          )}
        </Notice>
        {ai.enabled && !data!.isDemo && (
          <Check checked={aiConsent} onChange={(v) => setConsent('ai', v)}>Share my question and financial summary with the AI provider</Check>
        )}
        {!data!.profile && <p className="text-sm text-slate-600">For better answers, <Link className="link" to="/onboarding">complete your health check</Link>.</p>}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white">
        <div className="max-h-[55vh] min-h-72 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {data!.chat.length === 0 && (
            <div className="py-6 text-center">
              <p className="font-semibold">What would you like to understand?</p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {STARTERS.map((s) => (
                  <button key={s} className="cursor-pointer rounded-full border border-slate-200 px-4 py-2 text-sm hover:border-emerald-brand" onClick={() => send(s)}>{s}</button>
                ))}
              </div>
            </div>
          )}
          {data!.chat.map((m) => (
            <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${m.role === 'user' ? 'bg-navy-900 text-white' : 'bg-slate-100'}`}>
                {m.text}
                {m.links && m.links.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-3">
                    {m.links.map((l) => <a key={l.href + l.label} className="link" href={l.href} target="_blank" rel="noreferrer">{l.label} ↗</a>)}
                  </div>
                )}
                {m.role === 'assistant' && <div className="mt-2 text-[11px] uppercase tracking-wide text-slate-400">{m.source === 'ai' ? 'AI model · verify important facts' : 'Built-in guide'}</div>}
              </div>
            </div>
          ))}
          {busy && <p className="text-sm text-slate-500">Thinking…</p>}
          <div ref={end} />
        </div>
        <form className="flex gap-2 border-t border-slate-100 p-3" onSubmit={(e) => { e.preventDefault(); void send(text); }}>
          <input className="input" aria-label="Your question" value={text} maxLength={1000} onChange={(e) => setText(e.target.value)} placeholder="e.g. Should I repay my loan or start a SIP?" />
          <button className="btn btn-primary" disabled={busy || !text.trim()}>Send</button>
        </form>
      </div>
    </div>
  );
}
