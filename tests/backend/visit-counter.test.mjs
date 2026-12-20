import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import * as visits from '../../src/server/visit-counter.ts';
import * as tech from '../../src/server/tech-dashboard.ts';

const KEY = 'k'.repeat(48);
const BROWSER = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

async function fixture(t, { upTo = 'z' } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-visits-'));
  const db = createClient({ url: 'file:' + join(dir, 'visits.sqlite') });
  t.after(() => { db.close(); rmSync(dir, { recursive: true, force: true }); });
  for (const file of readdirSync('db/migrations').sort().filter(name => name < upTo)) {
    await db.executeMultiple(readFileSync('db/migrations/' + file, 'utf8'));
  }
  return db;
}
const migrate0016 = db => db.executeMultiple(readFileSync('db/migrations/0016_visit_counter.sql', 'utf8'));
const get = (path, headers = {}) => new Request('https://archive.test' + path, { headers: { 'user-agent': BROWSER, ...headers } });
/** The middleware's own entry point, with a fresh per-instance state per test. */
function visit(db, state, path, { ip = '203.0.113.7', at = '2026-12-20T10:00:00Z', key = KEY, ...headers } = {}) {
  const request = get(path, headers);
  return visits.visitTotalsFor(db, request, new URL(request.url).pathname, () => ip, key, new Date(at), state);
}

test('a person is one visitor a day however many pages they open; every view is counted', async t => {
  const db = await fixture(t);
  const state = visits.createCounterState();
  assert.deepEqual(await visit(db, state, '/'), { today: { visitors: 1, views: 1 }, total: { visitors: 1, views: 1 } });
  await visit(db, state, '/archive');
  await visit(db, state, '/archive/p/00000000-0000-4000-8000-000000000001');
  const third = await visit(db, state, '/authors', { ip: '198.51.100.2' });
  assert.deepEqual(third, { today: { visitors: 2, views: 4 }, total: { visitors: 2, views: 4 } });
  // Same address, another browser: another person behind one NAT.
  const other = await visit(db, state, '/about', { 'user-agent': BROWSER.replace('131', '132') });
  assert.equal(other.today.visitors, 3);
});

test('a new UTC day starts today from zero, keeps the total and forgets yesterday\'s visitors', async t => {
  const db = await fixture(t);
  const state = visits.createCounterState();
  await visit(db, state, '/', { at: '2026-12-19T23:59:00Z' });
  await visit(db, state, '/archive', { at: '2026-12-19T23:59:30Z', ip: '198.51.100.2' });
  const next = await visit(db, state, '/', { at: '2026-12-20T00:00:05Z' });
  assert.deepEqual(next, { today: { visitors: 1, views: 1 }, total: { visitors: 3, views: 3 } });
  const seen = (await db.execute('SELECT day, subject FROM visit_seen')).rows;
  assert.deepEqual(seen.map(row => row.day), ['2026-12-20']);
  // Nothing in the table is the address or the browser string.
  for (const row of seen) {
    assert.match(String(row.subject), /^[0-9a-f]{64}$/);
    assert.ok(!String(row.subject).includes('203.0.113.7'));
  }
  const report = await visits.readVisitReport(db, new Date('2026-12-20T12:00:00Z'), 3);
  assert.deepEqual(report.days, [
    { day: '2026-12-20', visitors: 1, views: 1 },
    { day: '2026-12-19', visitors: 2, views: 2 },
    { day: '2026-12-18', visitors: 0, views: 0 },
  ]);
  assert.deepEqual(report.total, { visitors: 3, views: 3 });
});

test('the same person on two days is two daily visitors and cannot be linked across days', async t => {
  const day1 = visits.visitorSubject(KEY, '2026-12-19', '203.0.113.7', BROWSER);
  const day2 = visits.visitorSubject(KEY, '2026-12-20', '203.0.113.7', BROWSER);
  assert.notEqual(day1, day2);
  assert.equal(visits.visitorSubject(KEY, '2026-12-20', '203.0.113.7', BROWSER), day2);
  assert.equal(visits.visitorSubject('short', '2026-12-20', '203.0.113.7', BROWSER), null);
  assert.equal(visits.visitorSubject(KEY, '2026-12-20', 'not-an-ip', BROWSER), null);
});

test('robots, link previews, prefetches, non-GET, the cabinet and the API are not counted', async t => {
  const db = await fixture(t);
  const state = visits.createCounterState();
  await visit(db, state, '/');
  const skipped = [
    ['/', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)' }],
    ['/', { 'user-agent': 'facebookexternalhit/1.1' }],
    ['/', { 'user-agent': 'TelegramBot (like TwitterBot)' }],
    ['/', { 'user-agent': 'curl/8.5.0' }],
    ['/', { 'user-agent': '' }],
    ['/archive', { 'sec-purpose': 'prefetch' }],
    ['/archive', { purpose: 'prefetch' }],
    ['/cabinet', {}], ['/cabinet/tech', {}], ['/api/contact', {}], ['/media/x', {}], ['/login', {}], ['/robots.txt', {}],
  ];
  for (const [path, headers] of skipped) {
    const totals = await visit(db, state, path, { ip: '198.51.100.9', ...headers });
    assert.deepEqual(totals.today, { visitors: 1, views: 1 }, path + ' ' + JSON.stringify(headers));
  }
  const post = new Request('https://archive.test/', { method: 'POST', headers: { 'user-agent': BROWSER } });
  assert.equal((await visits.visitTotalsFor(db, post, '/', () => '198.51.100.9', KEY, new Date('2026-12-20T10:00:00Z'), state)).today.views, 1);
});

test('without the hash key or a trusted address the counter only reads and stores nothing', async t => {
  const db = await fixture(t);
  const state = visits.createCounterState();
  await visit(db, state, '/');
  assert.deepEqual((await visit(db, state, '/', { key: '', ip: '198.51.100.3' })).today, { visitors: 1, views: 1 });
  assert.deepEqual((await visits.visitTotalsFor(db, get('/'), '/', () => { throw new Error('no address'); }, KEY, new Date('2026-12-20T10:00:00Z'), state)).today, { visitors: 1, views: 1 });
  assert.equal((await db.execute('SELECT COUNT(*) AS n FROM visit_seen')).rows[0].n, 1);
});

test('before migration 0016 the site keeps working: no counter, no exception', async t => {
  const db = await fixture(t, { upTo: '0016' });
  const state = visits.createCounterState();
  assert.equal(await visit(db, state, '/'), null);
  assert.equal(await visits.readVisitTotals(db), null);
  assert.equal(await visits.readVisitReport(db), null);
  await db.execute({ sql: 'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)', args: ['owner', 'owner', 'o@example.invalid', 'x', 'superuser'] });
  const snapshot = await tech.loadTechDashboard(db, 'owner', {});
  assert.equal(snapshot.visits, null);
});

test('0016 applies to a populated database and the owner\'s panel reports it', async t => {
  const db = await fixture(t, { upTo: '0016' });
  await db.execute({ sql: 'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)', args: ['owner', 'owner', 'o@example.invalid', 'x', 'superuser'] });
  await db.execute("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) VALUES ('a1','owner','Заголовок','Автор','Текст','own')");
  await migrate0016(db);
  assert.equal((await db.execute("SELECT COUNT(*) AS n FROM schema_migrations WHERE version='0016_visit_counter'")).rows[0].n, 1);
  assert.equal((await db.execute('SELECT COUNT(*) AS n FROM articles')).rows[0].n, 1);
  const state = visits.createCounterState();
  await visit(db, state, '/', { at: '2026-12-20T09:00:00Z' });
  await visit(db, state, '/archive', { at: '2026-12-20T09:05:00Z' });
  const snapshot = await tech.loadTechDashboard(db, 'owner', {}, new Date('2026-12-20T10:00:00Z'));
  assert.deepEqual(snapshot.visits.today, { visitors: 1, views: 2 });
  assert.equal(snapshot.visits.days.length, 14);
  // The schema refuses anything that is not a day or the running total.
  await assert.rejects(db.execute("INSERT INTO visit_counts(period) VALUES ('yesterday')"));
});

test('concurrent first views of one person still make one visitor', async t => {
  const db = await fixture(t);
  const state = visits.createCounterState();
  await Promise.all(Array.from({ length: 8 }, () => visit(db, state, '/')));
  const totals = await visits.readVisitTotals(db, new Date('2026-12-20T10:00:00Z'));
  assert.deepEqual(totals.today, { visitors: 1, views: 8 });
  assert.deepEqual(totals.total, { visitors: 1, views: 8 });
});
