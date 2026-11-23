/** Server-only authentication primitives. No browser imports or persistent storage. */
import { createHash, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';

const HASH_VERSION = 'scrypt-v1';
const HASH_BYTES = 64;
const SESSION_BYTES = 32;
const SESSION_COOKIE_NAME = '__Host-izna_session';
const PASSWORD_MIN_LENGTH = 12;
const PASSWORD_MAX_LENGTH = 256;

function deriveKey(password: string, salt: Buffer): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    scryptCallback(password, salt, HASH_BYTES, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}

export interface RegistrationInput {
  username: string;
  email: string;
  password: string;
  passwordConfirm: string;
}

export interface ValidatedRegistration {
  username: string;
  email: string;
  password: string;
}

export class RegistrationValidationError extends Error {
  readonly field: 'username' | 'email' | 'password' | 'passwordConfirm';
  constructor(field: 'username' | 'email' | 'password' | 'passwordConfirm', message: string) {
    super(message);
    this.field = field;
    this.name = 'RegistrationValidationError';
  }
}

/** Canonical usernames are used for storage and authentication, not for author attribution. */
export function normalizeUsername(value: string): string {
  if (typeof value !== 'string') throw new RegistrationValidationError('username', 'Неверный логин.');
  const username = value.normalize('NFKC').trim().toLowerCase();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]{2,63}$/u.test(username)) {
    throw new RegistrationValidationError('username', 'Логин: 3–64 символа, буквы, цифры, точка, дефис или подчёркивание.');
  }
  return username;
}

export function normalizeContactEmail(value: string): string {
  if (typeof value !== 'string') throw new RegistrationValidationError('email', 'Неверная почта.');
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new RegistrationValidationError('email', 'Неверный адрес электронной почты.');
  }
  return email;
}

function validatePassword(value: string): void {
  if (typeof value !== 'string' || value.length < PASSWORD_MIN_LENGTH || value.length > PASSWORD_MAX_LENGTH || value.includes('\0')) {
    throw new RegistrationValidationError('password', 'Пароль должен содержать от 12 до 256 символов.');
  }
}

export function validateRegistration(input: RegistrationInput): ValidatedRegistration {
  const username = normalizeUsername(input.username);
  const email = normalizeContactEmail(input.email);
  validatePassword(input.password);
  if (input.password !== input.passwordConfirm) {
    throw new RegistrationValidationError('passwordConfirm', 'Пароли не совпадают.');
  }
  return { username, email, password: input.password };
}

export async function hashPassword(password: string): Promise<string> {
  validatePassword(password);
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `${HASH_VERSION}$${salt.toString('base64url')}$${key.toString('base64url')}`;
}

export async function verifyPassword(password: string, encoded: string): Promise<boolean> {
  if (typeof password !== 'string' || typeof encoded !== 'string') return false;
  const parts = encoded.split('$');
  if (parts.length !== 3 || parts[0] !== HASH_VERSION) return false;
  const salt = Buffer.from(parts[1], 'base64url');
  const expected = Buffer.from(parts[2], 'base64url');
  if (salt.length !== 16 || expected.length !== HASH_BYTES || parts[1] !== salt.toString('base64url') || parts[2] !== expected.toString('base64url')) return false;
  const actual = await deriveKey(password, salt);
  return timingSafeEqual(expected, actual);
}

export function issueSessionToken(): { token: string; tokenHash: string } {
  const token = randomBytes(SESSION_BYTES).toString('base64url');
  return { token, tokenHash: hashSessionToken(token) };
}

export function hashSessionToken(token: string): string {
  if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error('Invalid session token');
  return createHash('sha256').update(token, 'utf8').digest('hex');
}

/** Cookie contents are never persisted in plaintext; only tokenHash belongs in sessions. */
export function serializeSessionCookie(token: string, maxAgeSeconds: number): string {
  hashSessionToken(token);
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 60 * 60 * 24 * 30) {
    throw new RangeError('Invalid session lifetime');
  }
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;
}

export function clearSessionCookie(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}
