import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';

/** Runs the real migration in Postgres with a minimal stand-in for Supabase's auth schema and roles. */
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
let db: PGlite;

async function as(role: 'anon' | 'authenticated', user: string | null, sql: string) {
  await db.exec(`set role ${role}; select set_config('request.jwt.claim.sub', '${user ?? ''}', false);`);
  try {
    return await db.query<Record<string, unknown>>(sql);
  } finally {
    await db.exec('reset role;');
  }
}

beforeAll(async () => {
  db = new PGlite();
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create table auth.users (id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
    grant usage on schema auth to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
    grant usage on schema public to anon, authenticated;
  `);
  await db.exec(readFileSync('supabase/migrations/0001_init.sql', 'utf8'));
  await db.exec(`insert into auth.users values ('${A}'), ('${B}');`);
  await as('authenticated', A, `insert into user_documents (user_id, data) values ('${A}', '{"secret":"A"}')`);
  await as('authenticated', A, `insert into consent_log (user_id, purpose, granted, notice_version) values ('${A}', 'core', true, 'v1')`);
});

describe('row level security', () => {
  it('a user sees only their own rows', async () => {
    expect((await as('authenticated', A, 'select * from user_documents')).rows).toHaveLength(1);
    expect((await as('authenticated', B, 'select * from user_documents')).rows).toHaveLength(0);
    expect((await as('authenticated', B, 'select * from consent_log')).rows).toHaveLength(0);
  });
  it('cannot write as, or over, another user', async () => {
    await expect(as('authenticated', B, `insert into user_documents (user_id, data) values ('${A}', '{}')`)).rejects.toThrow();
    await as('authenticated', B, `update user_documents set data = '{"secret":"hacked"}'`);
    await as('authenticated', B, `delete from user_documents`);
    expect((await as('authenticated', A, 'select data from user_documents')).rows[0].data).toEqual({ secret: 'A' });
  });
  it('anonymous visitors have no access', async () => {
    await expect(as('anon', null, 'select * from user_documents')).rejects.toThrow(/permission denied/);
    await expect(as('anon', null, 'select public.delete_my_account()')).rejects.toThrow(/permission denied/);
  });
  it('consent history cannot be rewritten', async () => {
    await expect(as('authenticated', A, 'update consent_log set granted = false')).rejects.toThrow(/permission denied/);
    await expect(as('authenticated', A, 'delete from consent_log')).rejects.toThrow(/permission denied/);
  });
  it('rejects non-object documents', async () => {
    await expect(as('authenticated', A, `update user_documents set data = '[1]'`)).rejects.toThrow(/data_is_object/);
  });
  it('account deletion erases only the caller', async () => {
    await as('authenticated', B, `insert into user_documents (user_id, data) values ('${B}', '{}')`);
    await as('authenticated', A, 'select public.delete_my_account()');
    expect((await db.query('select user_id from user_documents')).rows).toEqual([{ user_id: B }]);
    expect((await db.query('select * from consent_log')).rows).toHaveLength(0);
  });
});
