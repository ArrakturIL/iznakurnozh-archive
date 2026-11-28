import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeUsername, validateRegistration, hashPassword, verifyPassword,
  issueSessionToken, hashSessionToken, serializeSessionCookie, clearSessionCookie,
} from '../../src/server/auth.ts';

test('unicode username normalizes consistently', () => {
  assert.equal(normalizeUsername('  ЖУК_99  '), 'жук_99');
  assert.equal(normalizeUsername('ＡＢＣ'), 'abc');
  assert.throws(() => normalizeUsername('a@b'), /Логин/);
  assert.throws(() => normalizeUsername('ab'), /Логин/);
});

test('registration keeps private contact email separate from display login', () => {
  const data = validateRegistration({ username: 'Автор_42', email: '  TEST@Example.ORG ', password: 'correct horse battery', passwordConfirm: 'correct horse battery' });
  assert.deepEqual(data, { username: 'автор_42', email: 'test@example.org', password: 'correct horse battery' });
  assert.throws(() => validateRegistration({ username: 'Valid', email: 'a@b.c', password: 'short', passwordConfirm: 'short' }), /Пароль/);
  assert.throws(() => validateRegistration({ username: 'Valid', email: 'a@b.c', password: 'correct horse battery', passwordConfirm: 'different' }), /совпадают/);
});

test('password hash is salted, versioned and verifies without storing plaintext', async () => {
  const a = await hashPassword('correct horse battery');
  const b = await hashPassword('correct horse battery');
  assert.match(a, /^scrypt-v1\$/);
  assert.notEqual(a, b);
  assert.ok(!a.includes('correct horse'));
  assert.equal(await verifyPassword('correct horse battery', a), true);
  assert.equal(await verifyPassword('wrong password', a), false);
  assert.equal(await verifyPassword('correct horse battery', 'invalid'), false);
  assert.equal(await verifyPassword('correct horse battery', a + '$tampered'), false);
});

test('sessions are random, hashed and cookie is restricted', () => {
  const a = issueSessionToken();
  const b = issueSessionToken();
  assert.notEqual(a.token, b.token);
  assert.notEqual(a.token, a.tokenHash);
  assert.equal(a.tokenHash, hashSessionToken(a.token));
  const cookie = serializeSessionCookie(a.token, 3600);
  assert.match(cookie, /^__Host-izna_session=/);
  for (const part of ['Path=/', 'Max-Age=3600', 'HttpOnly', 'Secure', 'SameSite=Lax']) assert.ok(cookie.includes(part));
  assert.ok(clearSessionCookie().includes('Max-Age=0'));
  assert.throws(() => serializeSessionCookie(a.token, 999999999), /lifetime/);
  assert.throws(() => hashSessionToken('../evil'), /Invalid/);
});

test('password minimum is exactly eight characters', async () => {
  const input = { username: 'Valid', email: 'test@example.org', password: 'aB3!xY7', passwordConfirm: 'aB3!xY7' };
  assert.throws(() => validateRegistration(input), /Пароль/);
  await assert.rejects(() => hashPassword(input.password), /Пароль/);
  const password = 'aB3!xY7q';
  assert.equal(validateRegistration({ ...input, password, passwordConfirm: password }).password, password);
  assert.equal(await verifyPassword(password, await hashPassword(password)), true);
});
