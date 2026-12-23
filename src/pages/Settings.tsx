import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { Card, Check, Notice, PageHeader, TextField } from '../components/ui.js';
import { dateTimeIN, today } from '../lib/format.js';
import { hasConsent } from '../lib/types.js';
import { useApp } from '../state/AppContext.js';

export default function Settings() {
  const { data, session, update, setConsent, deleteAccount, backendKind } = useApp();
  const navigate = useNavigate();
  const d = data!;
  const [name, setName] = useState(d.displayName);
  const [cur, setCur] = useState('');
  const [next, setNext] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [msg, setMsg] = useState<{ tone: 'good' | 'bad'; text: string } | null>(null);

  function exportData() {
    const blob = new Blob([JSON.stringify({ exportedAt: new Date().toISOString(), email: session!.email, ...d }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `shana-investing-export-${today()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }

  async function changePw(e: FormEvent) {
    e.preventDefault();
    try {
      await session!.changePassword(cur, next);
      setCur('');
      setNext('');
      setMsg({ tone: 'good', text: 'Updated.' });
    } catch (err) {
      setMsg({ tone: 'bad', text: (err as Error).message });
    }
  }

  return (
    <div>
      <PageHeader title="Profile & settings" />
      {msg && <div className="mb-4"><Notice tone={msg.tone}>{msg.text}</Notice></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Profile">
          <form onSubmit={(e) => { e.preventDefault(); update((x) => ({ ...x, displayName: name.trim() })); setMsg({ tone: 'good', text: 'Saved.' }); }} className="space-y-3">
            <TextField label="Name" value={name} onChange={setName} />
            <p className="text-sm text-slate-600">{session!.email} · {d.isDemo ? 'Demo' : backendKind === 'cloud' ? 'Cloud account' : 'Encrypted device vault'}</p>
            <div className="flex gap-2"><button className="btn btn-primary">Save</button><Link to="/onboarding" className="btn btn-secondary">Edit financial details</Link></div>
          </form>
        </Card>
        <Card title="Consent">
          <div className="space-y-3">
            <p className="text-sm text-slate-600">Core processing is required to use your account. To withdraw it, delete your account.</p>
            <Check checked={hasConsent(d, 'ai')} onChange={(v) => setConsent('ai', v)}>Allow sharing my questions and a rounded financial summary with the AI provider</Check>
            <ul className="text-xs text-slate-500">
              {d.consents.slice(-5).reverse().map((c) => <li key={c.at + c.purpose}>{dateTimeIN(c.at)} — {c.purpose} {c.granted ? 'granted' : 'withdrawn'} (notice {c.noticeVersion})</li>)}
            </ul>
          </div>
        </Card>
        <Card title="Your data">
          <p className="text-sm text-slate-600">Download a copy of everything stored for you (JSON).</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button className="btn btn-secondary" onClick={exportData}>Export my data</button>
            <button className="btn btn-secondary" onClick={() => confirm('Clear all chat messages?') && update((x) => ({ ...x, chat: [] }))}>Clear chat history</button>
          </div>
        </Card>
        {!d.isDemo && (
          <Card title={backendKind === 'device' ? 'Change passphrase' : 'Change password'}>
            <form onSubmit={changePw} className="space-y-3">
              <TextField label="Current" type="password" value={cur} onChange={setCur} autoComplete="current-password" required />
              <TextField label="New" type="password" value={next} onChange={setNext} autoComplete="new-password" required />
              <button className="btn btn-secondary">Update</button>
            </form>
          </Card>
        )}
        {!d.isDemo && (
          <Card title="Delete account" className="border-red-200">
            <p className="text-sm text-slate-600">Permanently erases your account and data{backendKind === 'device' ? ' from this browser' : ''}. Export first if you want a copy.</p>
            <div className="mt-3 flex flex-wrap items-end gap-2">
              <div className="flex-1"><TextField label='Type "DELETE" to confirm' value={confirmText} onChange={setConfirmText} /></div>
              <button className="btn btn-danger" disabled={confirmText !== 'DELETE'} onClick={async () => { try { await deleteAccount(); navigate('/'); } catch (e) { setMsg({ tone: 'bad', text: (e as Error).message }); } }}>Delete everything</button>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
