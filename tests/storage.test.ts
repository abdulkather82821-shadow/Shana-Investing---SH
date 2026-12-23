import { describe, expect, it } from 'vitest';
import { localBackend } from '../src/lib/storage/local.js';

const memory = () => {
  const m = new Map<string, string>();
  return { m, getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
};
const ITER = 1000; // fast for tests; production uses 600,000

describe('device vault authentication', () => {
  it('encrypts at rest, signs in only with the right passphrase', async () => {
    const store = memory();
    const b = localBackend(store, ITER);
    const s = await b.signUp('a@example.com', 'correct-horse-1', 'Asha');
    if (s === 'confirm-email') throw new Error();
    await s.save({ ...s.data, lessonsDone: ['emergency'], displayName: 'Asha SECRET' });
    const raw = [...store.m.values()][0];
    expect(raw).not.toMatch(/SECRET|emergency|example\.com/);
    expect([...store.m.keys()][0]).not.toContain('example');
    await expect(b.signIn('a@example.com', 'wrong-horse-1')).rejects.toThrow(/incorrect/);
    await expect(b.signIn('nobody@example.com', 'correct-horse-1')).rejects.toThrow(/incorrect/);
    expect((await b.signIn('A@Example.com ', 'correct-horse-1')).data.lessonsDone).toEqual(['emergency']);
  });
  it('rejects weak passwords, duplicates and tampering', async () => {
    const store = memory();
    const b = localBackend(store, ITER);
    await expect(b.signUp('a@example.com', 'short1', 'A')).rejects.toThrow(/10/);
    await b.signUp('a@example.com', 'long-enough-1', 'A');
    await expect(b.signUp('a@example.com', 'long-enough-2', 'A')).rejects.toThrow(/already/);
    const [k, v] = [...store.m.entries()][0];
    const sealed = JSON.parse(v);
    sealed.data = sealed.data.slice(0, -4) + (sealed.data.endsWith('AAA=') ? 'BBB=' : 'AAA=');
    store.m.set(k, JSON.stringify(sealed));
    await expect(b.signIn('a@example.com', 'long-enough-1')).rejects.toThrow();
  });
  it('changes passphrase and deletes the account', async () => {
    const store = memory();
    const b = localBackend(store, ITER);
    const s = await b.signUp('a@example.com', 'first-passphrase-1', 'A');
    if (s === 'confirm-email') throw new Error();
    await expect(s.changePassword('nope-nope-1', 'second-passphrase-2')).rejects.toThrow(/incorrect/);
    await s.changePassword('first-passphrase-1', 'second-passphrase-2');
    await expect(b.signIn('a@example.com', 'first-passphrase-1')).rejects.toThrow();
    const again = await b.signIn('a@example.com', 'second-passphrase-2');
    void again.save({ ...again.data, displayName: 'pending write' });
    await again.deleteAccount();
    expect(store.m.size).toBe(0);
  });
});
