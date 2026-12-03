import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import * as accounts from '../../src/server/account-service.ts';
import { issueSessionToken } from '../../src/server/auth.ts';
import { countRecentlyActiveUsers, listManageableUsers } from '../../src/server/role-service.ts';
import * as dates from '../../src/lib/ru-date.ts';

const now = new Date('2026-12-03T10:00:00.000Z');
async function fixture(t, migrate = true) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-presence-'));
  const db = createClient({ url: 'file:' + join(dir, 'test.sqlite') });
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  for (const file of readdirSync('db/migrations').sort().filter(name => name < '0011')) {
    await db.executeMultiple(readFileSync('db/migrations/' + file, 'utf8'));
  }
  for (const role of ['superuser', 'admin', 'moderator', 'user']) {
    await db.execute({
      sql: 'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)',
      args: [role, role, role + '@example.invalid', 'unused', role],
    });
  }
  const sessions = {};
  for (const id of ['first', 'second']) {
    const issued = issueSessionToken();
    sessions[id] = issued.token;
    await db.execute({
      sql: "INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES (?,'user',?,'2027-01-01T00:00:00.000Z')",
      args: [id, issued.tokenHash],
    });
  }
  if (migrate) await db.executeMultiple(readFileSync('db/migrations/0011_user_last_seen.sql', 'utf8'));
  return { db, sessions };
}

test('an additive migration preserves existing accounts and sessions without backfilling activity', async t => {
  const { db } = await fixture(t);
  assert.equal((await db.execute('SELECT COUNT(*) AS n FROM users WHERE last_seen_at IS NULL')).rows[0].n, 4);
  assert.equal((await db.execute('SELECT COUNT(*) AS n FROM sessions')).rows[0].n, 2);
});
test('valid sessions share a five-minute write limit without returning the timestamp', async t => {
  const { db, sessions } = await fixture(t);
  const updates = [];
  const counted = { execute(stmt) {
    if (/^UPDATE users SET last_seen_at/.test(stmt.sql)) updates.push(stmt);
    return db.execute(stmt);
  } };
  assert.deepEqual(await accounts.getActiveAccount(counted, sessions.first, now), { id: 'user', username: 'user', role: 'user' });
  await accounts.getActiveAccount(counted, sessions.second, new Date(+now + 299_999));
  assert.equal(updates.length, 1);
  await accounts.getActiveAccount(counted, sessions.first, new Date(+now + 300_000));
  assert.equal(updates.length, 2);
  await accounts.revokeSession(db, sessions.first);
  assert.equal(await accounts.getActiveAccount(counted, sessions.first, new Date(+now + 900_000)), null);
  assert.equal(await accounts.getActiveAccount(counted, 'invalid', now), null);
  assert.equal(updates.length, 2);
});
test('activity failure and a not-yet-migrated DB never break an authenticated request', async t => {
  const { db, sessions } = await fixture(t);
  const noWrites = { execute(stmt) {
    if (/^UPDATE users SET last_seen_at/.test(stmt.sql)) return Promise.reject(new Error('offline'));
    return db.execute(stmt);
  } };
  assert.equal((await accounts.getActiveAccount(noWrites, sessions.first, now)).id, 'user');
  const old = await fixture(t, false);
  assert.equal((await accounts.getActiveAccount(old.db, old.sessions.first, now)).id, 'user');
});
test('only the superuser gets activity data; existing account lookup remains read-only', async t => {
  const { db, sessions } = await fixture(t);
  await accounts.getCurrentAccount(db, sessions.first, now);
  assert.equal((await db.execute("SELECT last_seen_at FROM users WHERE id='user'")).rows[0].last_seen_at, null);
  await accounts.getActiveAccount(db, sessions.first, now);
  const actor = role => ({ id: role, username: role, role });
  assert.equal((await listManageableUsers(db, actor('superuser'), true)).find(row => row.id === 'user').lastSeenAt, now.toISOString());
  assert.ok((await listManageableUsers(db, actor('admin'), true)).every(row => !Object.hasOwn(row, 'lastSeenAt')));
  assert.ok((await listManageableUsers(db, actor('superuser'))).every(row => !Object.hasOwn(row, 'lastSeenAt')));
  assert.equal(await countRecentlyActiveUsers(db, actor('superuser'), now), 1);
  assert.equal(await countRecentlyActiveUsers(db, actor('superuser'), new Date(+now + 300_000)), 0);
  await assert.rejects(countRecentlyActiveUsers(db, actor('admin'), now));
  for (const role of ['moderator', 'user']) await assert.rejects(listManageableUsers(db, actor(role)));
});
test('activity labels handle never seen, exact boundary, plural, yesterday, older and invalid time', () => {
  const label = ms => dates.formatLastSeen(new Date(+now - ms).toISOString(), now);
  assert.equal(dates.formatLastSeen(null, now), null);
  assert.equal(dates.formatLastSeen('invalid', now), null);
  assert.equal(label(-1000), null);
  assert.equal(label(299_999), 'Активен');
  assert.equal(label(300_000), '5 минут назад');
  assert.equal(label(21 * 60_000), '21 минуту назад');
  assert.equal(label(89 * 60_000), '1 час назад');
  assert.equal(dates.formatLastSeen('2026-12-02T18:40:00.000Z', now), 'вчера в 18:40');
  assert.equal(dates.formatLastSeen('2026-11-30T18:40:00.000Z', now), '30 ноября 2026');
});
