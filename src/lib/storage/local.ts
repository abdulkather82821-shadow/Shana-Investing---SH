import { emptyData, type UserData } from '../types.js';
import { deriveKey, newSalt, open, PBKDF2_ITERATIONS, seal, type Sealed } from './crypto.js';
import { validateCredentials, type AuthBackend, type Session } from './types.js';

type KV = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

const vaultKey = async (email: string) => {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(email.trim().toLowerCase()));
  return 'shana:vault:' + [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
};

/** Device vault: the account exists only in this browser and is unreadable without the passphrase. */
export function localBackend(store: KV, iterations = PBKDF2_ITERATIONS): AuthBackend {
  const makeSession = (email: string, k: string, key: CryptoKey, salt: string, iter: number, data: UserData): Session => {
    let cryptoKey = key;
    let cryptoSalt = salt;
    let latest = data;
    let queue = Promise.resolve();
    let closed = false;
    const write = (d: UserData) => {
      latest = d;
      // Serialised so a slow older write can never overwrite a newer one.
      queue = queue
        .catch(() => {})
        .then(async () => {
          if (closed) return;
          const sealed = await seal(latest, cryptoKey, cryptoSalt, iter);
          if (!closed) store.setItem(k, JSON.stringify(sealed));
        });
      return queue;
    };
    return {
      email,
      data,
      save: write,
      recordConsent: async () => {},
      async changePassword(current, next) {
        const problem = validateCredentials(email, next);
        if (problem) throw new Error(problem);
        await queue;
        const raw = store.getItem(k);
        if (!raw) throw new Error('Account not found');
        const s = JSON.parse(raw) as Sealed;
        try {
          await open(s, await deriveKey(current, s.salt, s.iterations));
        } catch {
          throw new Error('Current passphrase is incorrect.');
        }
        cryptoSalt = newSalt();
        cryptoKey = await deriveKey(next, cryptoSalt, iter);
        await write(latest);
      },
      async deleteAccount() {
        closed = true;
        await queue.catch(() => {});
        store.removeItem(k);
      },
      async signOut() {
        await queue;
        closed = true;
      },
    };
  };

  return {
    kind: 'device',
    async signUp(email, password, name) {
      const problem = validateCredentials(email, password);
      if (problem) throw new Error(problem);
      const k = await vaultKey(email);
      if (store.getItem(k)) throw new Error('An account with this email already exists on this device. Sign in instead.');
      const salt = newSalt();
      const key = await deriveKey(password, salt, iterations);
      const data = emptyData(name.trim());
      store.setItem(k, JSON.stringify(await seal(data, key, salt, iterations)));
      return makeSession(email, k, key, salt, iterations, data);
    },
    async signIn(email, password) {
      const k = await vaultKey(email);
      const raw = store.getItem(k);
      const fail = new Error('Email or passphrase is incorrect (device accounts exist only in the browser where they were created).');
      if (!raw) throw fail;
      try {
        const sealed = JSON.parse(raw) as Sealed;
        const key = await deriveKey(password, sealed.salt, sealed.iterations);
        const data = await open<UserData>(sealed, key);
        return makeSession(email, k, key, sealed.salt, sealed.iterations, data);
      } catch {
        throw fail;
      }
    },
  };
}
