import {createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual} from 'node:crypto';

import type {Db} from './db.ts';
import {HttpError} from './http.ts';

const scrypt = (value: string, salt: Buffer, length: number) =>
  new Promise<Buffer>((resolve, reject) =>
    scryptCallback(value, salt, length, (error, key) => (error ? reject(error) : resolve(key))),
  );

export async function hashPassword(value: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await scrypt(value, salt, 64);
  return `scrypt$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPassword(value: string, stored: string): Promise<boolean> {
  const [kind, salt, key] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !key) return false;
  const expected = Buffer.from(key, 'base64');
  const actual = await scrypt(value, Buffer.from(salt, 'base64'), expected.length);
  return timingSafeEqual(expected, actual);
}

/** Checked when the user does not exist, so a wrong username takes as long as a wrong password. */
let dummyHash: Promise<string> | null = null;
export async function verifyOrWaste(value: string, stored: string | undefined): Promise<boolean> {
  if (stored) return verifyPassword(value, stored);
  dummyHash ??= hashPassword('not-a-real-password');
  await verifyPassword(value, await dummyHash);
  return false;
}

/** A readable random password for new accounts (no 0/O/1/l). */
export function generatePassword(length = 12): string {
  const alphabet = 'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from(randomBytes(length), byte => alphabet[byte % alphabet.length]).join('');
}

export type SessionKind = 'admin' | 'owner';
const hashToken = (token: string) => createHash('sha256').update(token).digest('hex');

/** Only the token's hash is stored, so a copy of the database cannot be used to sign in. */
export async function createSession(db: Db, kind: SessionKind, userId: number, lifetimeMs: number): Promise<string> {
  const token = randomBytes(32).toString('base64url');
  await db.run('DELETE FROM sessions WHERE expires_at < ?', [Date.now()]);
  await db.run('INSERT INTO sessions (token_hash, kind, user_id, expires_at) VALUES (?, ?, ?, ?)', [
    hashToken(token), kind, userId, Date.now() + lifetimeMs,
  ]);
  return token;
}

export async function findSession(db: Db, kind: SessionKind, token: string | null): Promise<number | null> {
  if (!token) return null;
  const row = await db.get<{user_id: number; expires_at: number}>(
    'SELECT user_id, expires_at FROM sessions WHERE token_hash = ? AND kind = ?',
    [hashToken(token), kind],
  );
  if (!row || Number(row.expires_at) < Date.now()) return null;
  return row.user_id;
}

export async function deleteSession(db: Db, token: string | null): Promise<void> {
  if (token) await db.run('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
}

/** Signs a user out everywhere (password changed, account disabled or deleted). */
export async function deleteUserSessions(db: Db, kind: SessionKind, userId: number): Promise<void> {
  await db.run('DELETE FROM sessions WHERE kind = ? AND user_id = ?', [kind, userId]);
}

const MAX_FAILURES = 5;
const LOCK_MS = 60_000;
const failures = new Map<string, {count: number; until: number}>();

/** After 5 wrong passwords for the same name from the same address, wait a minute. */
export const loginLimiter = {
  check(key: string): void {
    const entry = failures.get(key);
    if (entry && entry.until > Date.now()) {
      throw new HttpError(429, 'tooManyAttempts', 'Too many wrong attempts. Try again in a minute.');
    }
  },
  fail(key: string): void {
    const entry = failures.get(key) ?? {count: 0, until: 0};
    entry.count += 1;
    if (entry.count >= MAX_FAILURES) {
      entry.count = 0;
      entry.until = Date.now() + LOCK_MS;
    }
    failures.set(key, entry);
  },
  succeed(key: string): void {
    failures.delete(key);
  },
  reset(): void {
    failures.clear();
  },
};
