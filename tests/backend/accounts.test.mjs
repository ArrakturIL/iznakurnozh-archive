import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createClient } from '@libsql/client';
import { registerAccount, signIn, getCurrentAccount, revokeSession, DuplicateAccountError } from '../../src/server/account-service.ts';
import { jsonResult, readJsonObject, validWriteOrigin, sessionCookieValue } from '../../src/server/http.ts';

test('registration, unique identity, login and session expiry/revocation work on actual SQLite', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'izna-auth-'));
  const db = createClient({ url: 'file:' + join(dir, 'test.sqlite') });
  try {
    const schema = readFileSync(resolve('db/migrations/0001_initial.sql'), 'utf8');
    await db.executeMultiple(schema);

    const registered = await registerAccount(db, {
      username: 'Тестовый_автор', email: 'Personal@Example.org',
      password: 'correct horse battery staple', passwordConfirm: 'correct horse battery staple',
    });
    assert.equal(registered.account.username, 'тестовый_автор');
    assert.equal(registered.account.role, 'submitter');
    const userRows = await db.execute('SELECT login,email,password_hash,role FROM users');
    assert.equal(userRows.rows.length, 1);
    assert.equal(userRows.rows[0].email, 'personal@example.org');
    assert.equal(userRows.rows[0].role, 'submitter');
    assert.ok(!String(userRows.rows[0].password_hash).includes('correct horse'));
    const sessionRows = await db.execute('SELECT token_hash,expires_at FROM sessions');
    assert.notEqual(sessionRows.rows[0].token_hash, registered.token);
    assert.ok(new Date(String(sessionRows.rows[0].expires_at)) > new Date());

    await assert.rejects(() => registerAccount(db, {
      username: 'ТЕСТОВЫЙ_АВТОР', email: 'other@example.org',
      password: 'correct horse battery staple', passwordConfirm: 'correct horse battery staple',
    }), DuplicateAccountError);
    assert.equal((await db.execute('SELECT COUNT(*) AS c FROM users')).rows[0].c, 1);
    assert.equal((await db.execute('SELECT COUNT(*) AS c FROM sessions')).rows[0].c, 1);

    assert.equal(await signIn(db, 'тестовый_автор', 'wrong password'), null);
    const signedIn = await signIn(db, 'ТЕСТОВЫЙ_АВТОР', 'correct horse battery staple');
    assert.ok(signedIn);
    assert.equal(signedIn.account.id, registered.account.id);
    assert.equal((await getCurrentAccount(db, signedIn.token)).username, 'тестовый_автор');
    assert.equal(await getCurrentAccount(db, signedIn.token, new Date('2099-01-01')), null);
    assert.equal(await getCurrentAccount(db, 'not-a-token'), null);

    await revokeSession(db, signedIn.token);
    assert.equal(await getCurrentAccount(db, signedIn.token), null);
    assert.ok(await getCurrentAccount(db, registered.token));
    await db.execute({sql:"UPDATE users SET status = 'disabled' WHERE id = ?",args:[registered.account.id]});
    assert.equal(await getCurrentAccount(db, registered.token), null);
  } finally {
    db.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('request guards reject cross-origin posts, huge bodies and malformed cookies', async () => {
  const make = (origin, body = '{}') => new Request('https://example.org/api/auth/login', {
    method:'POST', headers: {origin, 'content-type':'application/json'}, body,
  });
  assert.equal(validWriteOrigin(make('https://example.org')), true);
  assert.equal(validWriteOrigin(make('https://evil.example.org')), false);
  assert.equal(validWriteOrigin(make('http://example.org')), false);
  assert.equal(validWriteOrigin(new Request('https://example.org/api/auth/login',{method:'POST'})), false);
  assert.deepEqual(await readJsonObject(make('https://example.org', '{"username":"автор"}')), { username:'автор' });
  assert.equal(await readJsonObject(make('https://example.org', 'x'.repeat(9000))), null);
  assert.equal(await readJsonObject(new Request('https://example.org/',{method:'POST', body:'{}'})), null);
  const response = jsonResult(401, {error:'Нет доступа'});
  assert.equal(response.headers.get('cache-control'),'no-store');
  assert.equal(response.headers.get('x-content-type-options'),'nosniff');
  const request = new Request('https://example.org/',{headers:{cookie:'other=1; __Host-izna_session=abc; mode=night'}});
  assert.equal(sessionCookieValue(request),'abc');
});
