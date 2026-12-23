import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { demoData } from '../data/demo.js';
import { fetchConfig } from '../lib/api.js';
import { today } from '../lib/format.js';
import { localBackend } from '../lib/storage/local.js';
import { supabaseBackend } from '../lib/storage/supabase.js';
import type { AuthBackend, Session } from '../lib/storage/types.js';
import { NOTICE_VERSION, type Consent, type UserData } from '../lib/types.js';

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;
const backend: AuthBackend = url && key ? supabaseBackend(url, key) : localBackend(window.localStorage);

interface Ctx {
  backendKind: 'device' | 'cloud';
  restoring: boolean;
  session: Session | null;
  data: UserData | null;
  saveError: string | null;
  ai: { enabled: boolean; needsSignIn: boolean };
  signUp(email: string, password: string, name: string): Promise<'ok' | 'confirm-email'>;
  signIn(email: string, password: string): Promise<void>;
  startDemo(): void;
  signOut(): Promise<void>;
  update(fn: (d: UserData) => UserData): void;
  setConsent(purpose: Consent['purpose'], granted: boolean): void;
  deleteAccount(): Promise<void>;
}

const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;

function demoSession(): Session {
  return {
    email: 'demo@example.invalid',
    data: demoData(today()),
    save: async () => {},
    recordConsent: async () => {},
    changePassword: async () => {
      throw new Error('Not available in demo mode.');
    },
    deleteAccount: async () => {},
    signOut: async () => {},
  };
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [data, setData] = useState<UserData | null>(null);
  const [restoring, setRestoring] = useState(!!backend.restore);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [ai, setAi] = useState({ enabled: false, needsSignIn: false });
  const sessionRef = useRef<Session | null>(null);
  const dataRef = useRef<UserData | null>(null);

  const adopt = useCallback((s: Session | null) => {
    sessionRef.current = s;
    dataRef.current = s?.data ?? null;
    setSession(s);
    setData(s?.data ?? null);
    setSaveError(null);
  }, []);

  useEffect(() => {
    fetchConfig()
      .then((c) => setAi({ enabled: c.aiEnabled, needsSignIn: c.aiRequiresSignIn }))
      .catch(() => {});
    backend
      .restore?.()
      .then((s) => s && adopt(s))
      .catch((e: Error) => setSaveError(e.message))
      .finally(() => setRestoring(false));
  }, [adopt]);

  const update = useCallback((fn: (d: UserData) => UserData) => {
    if (!dataRef.current || !sessionRef.current) return;
    const next = fn(dataRef.current);
    dataRef.current = next;
    setData(next);
    sessionRef.current
      .save(next)
      .then(() => setSaveError(null))
      .catch((e: Error) => setSaveError(`Could not save: ${e.message}`));
  }, []);

  const value = useMemo<Ctx>(
    () => ({
      backendKind: backend.kind,
      restoring,
      session,
      data,
      saveError,
      ai,
      async signUp(email, password, name) {
        const s = await backend.signUp(email.trim(), password, name);
        if (s === 'confirm-email') return 'confirm-email';
        adopt(s);
        return 'ok';
      },
      async signIn(email, password) {
        adopt(await backend.signIn(email.trim(), password));
      },
      startDemo: () => adopt(demoSession()),
      async signOut() {
        await sessionRef.current?.signOut();
        adopt(null);
      },
      update,
      setConsent(purpose, granted) {
        const consent: Consent = { purpose, granted, at: new Date().toISOString(), noticeVersion: NOTICE_VERSION };
        update((d) => ({ ...d, consents: [...d.consents, consent] }));
        sessionRef.current?.recordConsent(consent).catch((e: Error) => setSaveError(e.message));
      },
      async deleteAccount() {
        await sessionRef.current?.deleteAccount();
        adopt(null);
      },
    }),
    [restoring, session, data, saveError, ai, adopt, update],
  );

  return <AppCtx.Provider value={value}>{children}</AppCtx.Provider>;
}
