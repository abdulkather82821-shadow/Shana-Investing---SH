import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { Logo } from '../components/Layout.js';
import { Notice, TextField } from '../components/ui.js';
import { useApp } from '../state/AppContext.js';

export default function Auth({ mode }: { mode: 'signin' | 'signup' }) {
  const { signIn, signUp, startDemo, data, backendKind } = useApp();
  const navigate = useNavigate();
  const from = (useLocation().state as { from?: string } | null)?.from ?? '/app';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [busy, setBusy] = useState(false);
  const up = mode === 'signup';
  const secret = backendKind === 'device' ? 'Passphrase' : 'Password';

  if (data && !data.isDemo) return <Navigate to={from} replace />;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError('');
    if (up && password !== confirm) return setError(`${secret}s do not match.`);
    setBusy(true);
    try {
      if (up) {
        if ((await signUp(email, password, name)) === 'confirm-email') setInfo('Check your email to confirm your account, then sign in.');
        else navigate('/onboarding');
      } else {
        await signIn(email, password);
        navigate(from);
      }
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid min-h-screen place-items-center bg-navy-900 px-4 py-10">
      <div className="w-full max-w-md rounded-2xl bg-white p-7 shadow-xl">
        <Link to="/"><Logo /></Link>
        <h1 className="mt-6 text-2xl font-extrabold">{up ? 'Create your account' : 'Welcome back'}</h1>
        {backendKind === 'device' && (
          <div className="mt-3">
            <Notice tone="gold">
              <strong>Private device vault:</strong> your data is encrypted in this browser with your passphrase. It is not sent to any server, and <strong>cannot be recovered</strong> if you forget it or clear browser data.
            </Notice>
          </div>
        )}
        <form onSubmit={submit} className="mt-5 space-y-4">
          {up && <TextField label="Your name" value={name} onChange={setName} required autoComplete="name" />}
          <TextField label="Email" type="email" value={email} onChange={setEmail} required autoComplete="username" />
          <TextField label={secret} type="password" value={password} onChange={setPassword} required autoComplete={up ? 'new-password' : 'current-password'} hint={up ? 'At least 10 characters with a letter and a number.' : undefined} />
          {up && <TextField label={`Confirm ${secret.toLowerCase()}`} type="password" value={confirm} onChange={setConfirm} required autoComplete="new-password" />}
          {error && <div role="alert"><Notice tone="bad">{error}</Notice></div>}
          {info && <Notice tone="good">{info}</Notice>}
          <button className="btn btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : up ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="mt-4 text-center text-sm text-slate-600">
          {up ? <>Already have an account? <Link className="link" to="/signin">Sign in</Link></> : <>New here? <Link className="link" to="/signup">Create an account</Link></>}
        </p>
        <button className="btn btn-secondary mt-3 w-full" onClick={() => { startDemo(); navigate('/app'); }}>Explore the demo</button>
      </div>
    </div>
  );
}
