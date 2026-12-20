import { p as presenceCutoff } from './user-presence_B5FlJFhn.mjs';
import { timingSafeEqual, randomBytes, createHash, scrypt, randomUUID } from 'node:crypto';

const HASH_VERSION = "scrypt-v1";
const HASH_BYTES = 64;
const SESSION_BYTES = 32;
const SESSION_COOKIE_NAME = "__Host-izna_session";
const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 256;
function deriveKey(password, salt) {
  return new Promise((resolve, reject) => {
    scrypt(password, salt, HASH_BYTES, { N: 16384, r: 8, p: 1, maxmem: 32 * 1024 * 1024 }, (error, key) => {
      if (error) reject(error);
      else resolve(key);
    });
  });
}
class RegistrationValidationError extends Error {
  field;
  constructor(field, message) {
    super(message);
    this.field = field;
    this.name = "RegistrationValidationError";
  }
}
function normalizeUsername(value) {
  if (typeof value !== "string") throw new RegistrationValidationError("username", "Неверный логин.");
  const username = value.normalize("NFKC").trim().toLowerCase();
  if (!/^[\p{L}\p{N}][\p{L}\p{N}._-]{2,63}$/u.test(username)) {
    throw new RegistrationValidationError("username", "Логин: 3–64 символа, буквы, цифры, точка, дефис или подчёркивание.");
  }
  return username;
}
function normalizeContactEmail(value) {
  if (typeof value !== "string") throw new RegistrationValidationError("email", "Неверная почта.");
  const email = value.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email)) {
    throw new RegistrationValidationError("email", "Неверный адрес электронной почты.");
  }
  return email;
}
function validatePassword(value) {
  if (typeof value !== "string" || value.length < PASSWORD_MIN_LENGTH || value.length > PASSWORD_MAX_LENGTH || value.includes("\0")) {
    throw new RegistrationValidationError("password", "Пароль должен содержать от 8 до 256 символов.");
  }
}
function validateRegistration(input) {
  const username = normalizeUsername(input.username);
  const email = normalizeContactEmail(input.email);
  validatePassword(input.password);
  if (input.password !== input.passwordConfirm) {
    throw new RegistrationValidationError("passwordConfirm", "Пароли не совпадают.");
  }
  return { username, email, password: input.password };
}
async function hashPassword(password) {
  validatePassword(password);
  const salt = randomBytes(16);
  const key = await deriveKey(password, salt);
  return `${HASH_VERSION}$${salt.toString("base64url")}$${key.toString("base64url")}`;
}
async function verifyPassword(password, encoded) {
  if (typeof password !== "string" || typeof encoded !== "string") return false;
  const parts = encoded.split("$");
  if (parts.length !== 3 || parts[0] !== HASH_VERSION) return false;
  const salt = Buffer.from(parts[1], "base64url");
  const expected = Buffer.from(parts[2], "base64url");
  if (salt.length !== 16 || expected.length !== HASH_BYTES || parts[1] !== salt.toString("base64url") || parts[2] !== expected.toString("base64url")) return false;
  const actual = await deriveKey(password, salt);
  return timingSafeEqual(expected, actual);
}
function issueSessionToken() {
  const token = randomBytes(SESSION_BYTES).toString("base64url");
  return { token, tokenHash: hashSessionToken(token) };
}
function hashSessionToken(token) {
  if (typeof token !== "string" || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new Error("Invalid session token");
  return createHash("sha256").update(token, "utf8").digest("hex");
}
function serializeSessionCookie(token, maxAgeSeconds) {
  hashSessionToken(token);
  if (!Number.isSafeInteger(maxAgeSeconds) || maxAgeSeconds < 1 || maxAgeSeconds > 60 * 60 * 24 * 30) {
    throw new RangeError("Invalid session lifetime");
  }
  return `${SESSION_COOKIE_NAME}=${token}; Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=Lax`;
}
function clearSessionCookie() {
  return `${SESSION_COOKIE_NAME}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax`;
}

const SESSION_LIFETIME_SECONDS = 60 * 60 * 24 * 7;
class DuplicateAccountError extends Error {
  constructor() {
    super("Account already exists");
  }
}
function expiresAt(now) {
  return new Date(now.getTime() + SESSION_LIFETIME_SECONDS * 1e3).toISOString();
}
async function registerAccount(db, input, now = /* @__PURE__ */ new Date()) {
  const { username, email, password } = validateRegistration(input);
  const passwordHash = await hashPassword(password);
  const userId = randomUUID();
  const sessionId = randomUUID();
  const { token, tokenHash } = issueSessionToken();
  try {
    await db.batch([
      {
        sql: "INSERT INTO users(id, login, email, password_hash) VALUES (?, ?, ?, ?)",
        args: [userId, username, email, passwordHash]
      },
      {
        sql: "INSERT INTO sessions(id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
        args: [sessionId, userId, tokenHash, expiresAt(now)]
      }
    ], "write");
  } catch (error) {
    if (isUniqueViolation(error)) throw new DuplicateAccountError();
    throw error;
  }
  return { account: { id: userId, username, role: "user" }, token };
}
function isUniqueViolation(error) {
  const value = error;
  const text = typeof value?.message === "string" ? value.message : "";
  const code = typeof value?.code === "string" ? value.code : "";
  return /SQLITE_CONSTRAINT_UNIQUE|SQLITE_CONSTRAINT_PRIMARYKEY/.test(code) || /UNIQUE constraint failed/i.test(text);
}
async function signIn(db, usernameInput, password, now = /* @__PURE__ */ new Date()) {
  let username;
  try {
    username = normalizeUsername(usernameInput);
  } catch {
    return null;
  }
  if (typeof password !== "string" || password.length > 256 || password.length === 0) return null;
  const rowset = await db.execute({
    sql: "SELECT id, login, role, password_hash FROM users WHERE login = ? AND status = 'active' LIMIT 1",
    args: [username]
  });
  const row = rowset.rows[0];
  if (!row || !await verifyPassword(password, String(row.password_hash))) return null;
  const { token, tokenHash } = issueSessionToken();
  await db.execute({
    sql: "INSERT INTO sessions(id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)",
    args: [randomUUID(), String(row.id), tokenHash, expiresAt(now)]
  });
  return {
    account: { id: String(row.id), username: String(row.login), role: row.role },
    token
  };
}
function isMissingActivityColumn(error) {
  return error instanceof Error && /no such column: (?:u\.)?last_seen_at\b/i.test(error.message);
}
function getCurrentAccount(db, token, now = /* @__PURE__ */ new Date()) {
  return resolveAccount(db, token, now, false);
}
function getActiveAccount(db, token, now = /* @__PURE__ */ new Date()) {
  return resolveAccount(db, token, now, true);
}
async function resolveAccount(db, token, now, observe) {
  if (!token) return null;
  let tokenHash;
  try {
    tokenHash = hashSessionToken(token);
  } catch {
    return null;
  }
  const timestamp = now.toISOString();
  const lookup = (withActivity) => db.execute({
    sql: `SELECT u.id, u.login, u.role${withActivity ? ", u.last_seen_at" : ""} FROM sessions s JOIN users u ON u.id = s.user_id
          WHERE s.token_hash = ? AND s.revoked_at IS NULL AND s.expires_at > ?
          AND u.status = 'active' LIMIT 1`,
    args: [tokenHash, timestamp]
  });
  const result = await lookup(observe).catch((error) => {
    if (!observe || !isMissingActivityColumn(error)) throw error;
    return lookup(false);
  });
  const row = result.rows[0];
  if (!row) return null;
  const cutoff = presenceCutoff(now);
  if (observe && (row.last_seen_at === null || typeof row.last_seen_at === "string" && row.last_seen_at <= cutoff)) {
    try {
      await db.execute({
        // Repeat the throttle and session checks in the write to cover concurrent requests.
        sql: `UPDATE users SET last_seen_at = ? WHERE id = ? AND status = 'active'
          AND (last_seen_at IS NULL OR last_seen_at <= ?)
          AND EXISTS (SELECT 1 FROM sessions WHERE token_hash = ?
            AND user_id = users.id AND revoked_at IS NULL AND expires_at > ?)`,
        args: [timestamp, String(row.id), cutoff, tokenHash, timestamp]
      });
    } catch {
    }
  }
  return { id: String(row.id), username: String(row.login), role: row.role };
}
async function revokeSession(db, token) {
  if (!token) return;
  let tokenHash;
  try {
    tokenHash = hashSessionToken(token);
  } catch {
    return;
  }
  await db.execute({
    sql: "UPDATE sessions SET revoked_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now') WHERE token_hash = ? AND revoked_at IS NULL",
    args: [tokenHash]
  });
}

export { DuplicateAccountError as D, RegistrationValidationError as R, SESSION_LIFETIME_SECONDS as S, serializeSessionCookie as a, registerAccount as b, clearSessionCookie as c, getCurrentAccount as d, getActiveAccount as g, isMissingActivityColumn as i, revokeSession as r, signIn as s, validateRegistration as v };
