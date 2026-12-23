import type { Consent, UserData } from '../types.js';

export interface Session {
  email: string;
  data: UserData;
  save(data: UserData): Promise<void>;
  recordConsent(c: Consent): Promise<void>;
  changePassword(current: string, next: string): Promise<void>;
  deleteAccount(): Promise<void>;
  signOut(): Promise<void>;
  accessToken?: () => Promise<string | null>;
}

export interface AuthBackend {
  kind: 'device' | 'cloud';
  signUp(email: string, password: string, name: string): Promise<Session | 'confirm-email'>;
  signIn(email: string, password: string): Promise<Session>;
  restore?(): Promise<Session | null>;
}

export function validateCredentials(email: string, password: string) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return 'Enter a valid email address.';
  if (password.length < 10) return 'Use at least 10 characters.';
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) return 'Include at least one letter and one number.';
  return null;
}
