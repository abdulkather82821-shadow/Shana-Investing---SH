import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { emptyData, type UserData } from '../types.js';
import { validateCredentials, type AuthBackend, type Session } from './types.js';

/** Cloud accounts: Supabase Auth plus Row Level Security (see supabase/migrations). */
export function supabaseBackend(url: string, anonKey: string): AuthBackend {
  const sb: SupabaseClient = createClient(url, anonKey);
  const check = (error: { message: string } | null) => {
    if (error) throw new Error(error.message);
  };

  const makeSession = async (user: User): Promise<Session> => {
    const { data: row, error } = await sb.from('user_documents').select('data').eq('user_id', user.id).maybeSingle();
    check(error);
    const data: UserData = row?.data ? (row.data as UserData) : emptyData((user.user_metadata?.name as string) ?? '');
    return {
      email: user.email ?? '',
      data,
      async save(d) {
        check((await sb.from('user_documents').upsert({ user_id: user.id, data: d })).error);
      },
      async recordConsent(c) {
        check((await sb.from('consent_log').insert({ user_id: user.id, purpose: c.purpose, granted: c.granted, notice_version: c.noticeVersion })).error);
      },
      async changePassword(current, next) {
        const problem = validateCredentials(user.email ?? '', next);
        if (problem) throw new Error(problem);
        check((await sb.auth.signInWithPassword({ email: user.email!, password: current })).error);
        check((await sb.auth.updateUser({ password: next })).error);
      },
      async deleteAccount() {
        check((await sb.rpc('delete_my_account')).error);
        await sb.auth.signOut({ scope: 'local' });
      },
      async signOut() {
        await sb.auth.signOut();
      },
      accessToken: async () => (await sb.auth.getSession()).data.session?.access_token ?? null,
    };
  };

  return {
    kind: 'cloud',
    async signUp(email, password, name) {
      const problem = validateCredentials(email, password);
      if (problem) throw new Error(problem);
      const { data, error } = await sb.auth.signUp({ email, password, options: { data: { name: name.trim() }, emailRedirectTo: location.origin + '/signin' } });
      check(error);
      return data.session && data.user ? makeSession(data.user) : 'confirm-email';
    },
    async signIn(email, password) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      check(error);
      return makeSession(data.user!);
    },
    async restore() {
      const { data } = await sb.auth.getSession();
      return data.session ? makeSession(data.session.user) : null;
    },
  };
}
