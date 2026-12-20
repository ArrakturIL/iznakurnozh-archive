import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import * as log from '../../src/server/error-log.ts';
import * as tech from '../../src/server/tech-dashboard.ts';

async function fixture(t, { migrate = true } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-errors-'));
  const db = createClient({ url: 'file:' + join(dir, 'errors.sqlite') });
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  for (const file of readdirSync('db/migrations').sort().filter(name => migrate || name < '0012')) {
    await db.executeMultiple(readFileSync('db/migrations/' + file, 'utf8'));
  }
  return db;
}
const rows = async db => (await db.execute('SELECT * FROM server_errors ORDER BY day, route, kind, message')).rows;
const at = iso => new Date(iso);

test('repeats of one error become one row with a count, written at most once per minute', async t => {
  const db = await fixture(t);
  const state = log.createErrorLogState();
  const entry = log.describeFailure('/archive/p/[id]', new TypeError('Cannot read 42 of undefined'));
  assert.equal(await log.recordServerError(db, entry, at('2026-12-04T10:00:00Z'), state), true);
  for (let i = 1; i <= 30; i++) {
    assert.equal(await log.recordServerError(db, entry, at(`2026-12-04T10:00:${String(i).padStart(2, '0')}Z`), state), false);
  }
  assert.equal((await rows(db))[0].count, 1);
  assert.equal(await log.recordServerError(db, entry, at('2026-12-04T10:01:05Z'), state), true);
  const [row, ...rest] = await rows(db);
  assert.equal(rest.length, 0);
  assert.equal(row.count, 32);
  assert.equal(row.kind, 'TypeError');
  assert.equal(row.message, 'Cannot read N of undefined');
  assert.equal(row.first_at, '2026-12-04T10:00:00.000Z');
  assert.equal(row.last_at, '2026-12-04T10:01:05.000Z');
});

test('request-specific details never split one failure into many rows or leak into the log', async t => {
  const db = await fixture(t);
  const state = log.createErrorLogState();
  for (const [i, who] of ['a@example.org', 'b@example.org', 'c@example.org'].entries()) {
    const error = new Error(`User ${who} id 1f0e4a2b-9c1d-4e5f-8a7b-6c5d4e3f2a1b post "Секрет ${i}" failed\nstack line`);
    await log.recordServerError(db, log.describeFailure('/api/articles', error), at(`2026-12-04T1${i}:00:00Z`), state);
  }
  const all = await rows(db);
  assert.equal(all.length, 1);
  assert.equal(all[0].count, 3);
  assert.equal(all[0].message, 'User <email> id <id> post "…" failed');
  assert.doesNotMatch(JSON.stringify(all), /example\.org|Секрет|stack line/);
  await log.recordServerError(db, log.describeFailure('/api/x', 503), at('2026-12-04T12:00:00Z'), state);
  assert.deepEqual({ ...(await rows(db)).find(r => r.route === '/api/x') }, {
    day: '2026-12-04', route: '/api/x', kind: 'HTTP 503', message: '', count: 1,
    first_at: '2026-12-04T12:00:00.000Z', last_at: '2026-12-04T12:00:00.000Z',
  });
});

test('distinct rows per day are capped; the rest is counted in one overflow row', async t => {
  const db = await fixture(t);
  const state = log.createErrorLogState();
  for (let i = 0; i < log.DAILY_DISTINCT_LIMIT + 25; i++) {
    await log.recordServerError(db, { route: '/r' + 'x'.repeat(i % 100) + i, kind: 'Error', message: '' }, at('2026-12-04T10:00:00Z'), state);
  }
  const all = await rows(db);
  assert.equal(all.length, log.DAILY_DISTINCT_LIMIT + 1);
  assert.equal(all.find(r => r.route === '*').count, 25);
  const summary = await log.readServerErrors(db, at('2026-12-04T23:00:00Z'));
  assert.equal(summary.today, log.DAILY_DISTINCT_LIMIT + 25);
});

test('rows older than the retention window are pruned once per day', async t => {
  const db = await fixture(t);
  await db.execute("INSERT INTO server_errors VALUES ('2026-10-01','/old','Error','',5,'x','x'),('2026-11-20','/kept','Error','',1,'x','x')");
  await log.recordServerError(db, { route: '/new', kind: 'Error', message: '' }, at('2026-12-04T10:00:00Z'), log.createErrorLogState());
  assert.deepEqual((await rows(db)).map(r => r.route), ['/kept', '/new']);
});

test('a missing table or broken database never throws into the request', async t => {
  const db = await fixture(t, { migrate: false });
  assert.equal(await log.recordServerError(db, { route: '/', kind: 'Error', message: '' }, new Date(), log.createErrorLogState()), false);
  assert.equal(await log.readServerErrors(db), null);
  await db.executeMultiple(readFileSync('db/migrations/0012_server_errors.sql', 'utf8'));
  const state = log.createErrorLogState();
  const entry = { route: '/late', kind: 'Error', message: '' };
  let up = false;
  const flaky = { execute: stmt => up ? db.execute(stmt) : Promise.reject(new Error('offline')) };
  assert.equal(await log.recordServerError(flaky, entry, at('2026-12-04T10:00:00Z'), state), false);
  await log.recordServerError(flaky, entry, at('2026-12-04T10:00:10Z'), state);
  up = true;
  assert.equal(await log.recordServerError(flaky, entry, at('2026-12-04T10:01:30Z'), state), true);
  assert.equal((await rows(db))[0].count, 3, 'failures while the database was away are not lost');
  const broken = { execute: async () => { throw new Error('offline'); } };
  assert.equal(await log.recordServerError(broken, { route: '/', kind: 'Error', message: '' }, new Date(), log.createErrorLogState()), false);
});

test('the owner dashboard reports today, last 7 days and the latest distinct failures', async t => {
  const db = await fixture(t);
  await db.execute("INSERT INTO users(id,login,email,password_hash,role) VALUES ('owner','owner','o@example.invalid','x','superuser')");
  await db.execute(`INSERT INTO server_errors VALUES
    ('2026-12-04','/a','TypeError','boom',3,'2026-12-04T01:00:00.000Z','2026-12-04T09:00:00.000Z'),
    ('2026-12-01','/b','HTTP 500','',2,'2026-12-01T01:00:00.000Z','2026-12-01T02:00:00.000Z'),
    ('2026-11-20','/c','Error','old',9,'2026-11-20T01:00:00.000Z','2026-11-20T02:00:00.000Z')`);
  const snapshot = await tech.loadTechDashboard(db, 'owner', {}, at('2026-12-04T10:00:00Z'));
  assert.equal(snapshot.errors.today, 3);
  assert.equal(snapshot.errors.week, 5);
  assert.deepEqual(snapshot.errors.recent.map(r => [r.route, r.count]), [['/a', 3], ['/b', 2]]);
  assert.equal(snapshot.migration.version, readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort().pop().replace(/\.sql$/,''), 'latest applied migration');
});
