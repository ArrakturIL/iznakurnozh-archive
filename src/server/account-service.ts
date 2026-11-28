import { randomUUID } from 'node:crypto';
import type { Role } from './roles.ts';
import type { Client } from '@libsql/client';
import {
  hashPassword, verifyPassword, validateRegistration,
  normalizeUsername, issueSessionToken, hashSessionToken,
  type RegistrationInput,
} from './auth.ts';

export const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 7;

export class DuplicateAccountError extends Error {
  constructor() { super('Account already exists'); }
}

function expiresAt(now: Date): string {
  return new Date(now.getTime() + SESSION_LIFETIME_SECONDS * 1000).toISOString();
}

export interface PublicAccount {
  id: string;
  username: string;
  role: Role;
}

export interface AccountSession {
  account: PublicAccount;
  token: string;
}

export async function registerAccount(
  db: Pick<Client, 'batch'>, input: RegistrationInput, now = new Date(),
): Promise<AccountSession> {
  const { username, email, password } = validateRegistration(input);
  const passwordHash = await hashPassword(password);
  const userId = randomUUID();
  const sessionId = randomUUID();
  const { token, tokenHash } = issueSessionToken();
  try {
    await db.batch([
      {
        sql: 'INSERT INTO users(id, login, email, password_hash) VALUES (?, ?, ?, ?)',
        args: [userId, username, email, passwordHash],
      },
      {
        sql: 'INSERT INTO sessions(id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
        args: [sessionId, userId, tokenHash, expiresAt(now)],
      },
    ], 'write');
  } catch (error) {
    if (isUniqueViolation(error)) throw new DuplicateAccountError();
    throw error;
  }
  return { account: { id: userId, username, role: 'user' }, token };
}

function isUniqueViolation(error: unknown): boolean {
  const value = error as { code?: unknown; message?: unknown } | null;
  const text = typeof value?.message === 'string' ? value.message : '';
  const code = typeof value?.code === 'string' ? value.code : '';
  return /SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY/.test(code) ||
    /UNIQUE constraint failed/i.test(text);
}

export async function signIn(
  db: Pick<Client, 'execute'>, usernameInput: string, password: string, now = new Date(),
): Promise<AccountSession | null> {
  let username: string;
  try { username = normalizeUsername(usernameInput); }
  catch { return null; }
  if (typeof password !== 'string' || password.length > 256 || password.length === 0) return null;
  const rowset = await db.execute({
    sql: "SELECT id, login, role, password_hash FROM users WHERE login = ? AND status = 'active' LIMIT 1",
    args: [username],
  });
  const row = rowset.rows[0];
  if (!row || !await verifyPassword(password, String(row.password_hash))) return null;
  const { token, tokenHash } = issueSessionToken();
  await db.execute({
    sql: 'INSERT INTO sessions(id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)',
    args: [randomUUID(), String(row.id), tokenHash, expiresAt(now)],
  });
  return {
    account: { id: String(row.id), username: String(row.login), role: row.role as PublicAccount['role'] },
    token,
  };
}

export async function getCurrentAccount(
  db: Pick<Client, 'execute'>, token: string | undefined, now = new Date(),
): Promise<PublicAccount | null> {
  if (!token) return null;
  let tokenHash: string;
  try { tokenHash = hashSessionToken(token); }
  catch { return null; }
  const result = await db.execute({
    sql: `SELECT u.id, u.login, u.role FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?
          AND u.status = 'active' LIMIT 1`,
    args: [tokenHash, now.toISOString()],
  });
  const row = result.rows[0];
  return row ? {
    id: String(row.id), username: String(row.login), role: row.role as PublicAccount['role'],
  } : null;
}

export async function revokeSession(db: Pick<Client, 'execute'>, token: string | undefined): Promise<void> {
  if (!token) return;
  let tokenHash: string;
  try { tokenHash = hashSessionToken(token); }
  catch { return; }
  await db.execute({
    sql: "UPDATE sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE token_hash = ? AND revoked_at IS NULL",
    args: [tokenHash],
  });
}
