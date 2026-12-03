import { presenceCutoff } from '../lib/user-presence.ts';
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

export function isMissingActivityColumn(error: unknown): boolean {
  return error instanceof Error && /no such column: (?:u\.)?last_seen_at\b/i.test(error.message);
}

export function getCurrentAccount(
  db: Pick<Client, 'execute'>, token: string | undefined, now = new Date(),
): Promise<PublicAccount | null> {
  return resolveAccount(db, token, now, false);
}

/** For interactive requests only; do not use for assets or monitoring probes. */
export function getActiveAccount(
  db: Pick<Client, 'execute'>, token: string | undefined, now = new Date(),
): Promise<PublicAccount | null> {
  return resolveAccount(db, token, now, true);
}

async function resolveAccount(
  db: Pick<Client, 'execute'>, token: string | undefined, now: Date, observe: boolean,
): Promise<PublicAccount | null> {
  if (!token) return null;
  let tokenHash: string;
  try { tokenHash = hashSessionToken(token); }
  catch { return null; }
  const timestamp = now.toISOString();
  const lookup = (withActivity: boolean) => db.execute({
    sql: `SELECT u.id, u.login, u.role${withActivity ? ', u.last_seen_at' : ''} FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?
          AND u.status = 'active' LIMIT 1`,
    args: [tokenHash, timestamp],
  });
  const result = await lookup(observe).catch(error => {
    if (!observe || !isMissingActivityColumn(error)) throw error;
    // New code can still authenticate before the additive migration is applied.
    return lookup(false);
  });
  const row = result.rows[0];
  if (!row) return null;
  const cutoff = presenceCutoff(now);
  if (observe && (row.last_seen_at === null || (typeof row.last_seen_at === 'string' && row.last_seen_at <= cutoff))) {
    try {
      await db.execute({
        // Repeat the throttle and session checks in the write to cover concurrent requests.
        sql: `UPDATE users SET last_seen_at = ? WHERE id = ? AND status = 'active'
          AND (last_seen_at IS NULL OR last_seen_at <= ?)
          AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ?
            AND user_id = users.id AND revoked_at IS NULL AND expires_at > ?)`,
        args: [timestamp, String(row.id), cutoff, tokenHash, timestamp],
      });
    } catch { /* Presence must not interrupt authentication or the requested operation. */ }
  }
  return { id: String(row.id), username: String(row.login), role: row.role as PublicAccount['role'] };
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
