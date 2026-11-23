import { test, expect } from '@playwright/test';

test('authentication routes are present but fail closed without approval and configuration', async ({ request }) => {
  const check = await request.get('/api/auth/session');
  expect(check.status()).toBe(503);
  expect(check.headers()['cache-control']).toBe('no-store');
  const registration = await request.post('/api/auth/register', {
    data: { username: 'testuser', email: 'test@example.org', password: 'do not store me', passwordConfirm: 'do not store me' },
  });
  expect(registration.status()).toBe(503);
  expect(registration.headers()['set-cookie']).toBeUndefined();

  const signIn = await request.post('/api/auth/login', {
    data: { username: 'testuser', password: 'do not store me' },
  });
  expect(signIn.status()).toBe(503);
  expect(signIn.headers()['set-cookie']).toBeUndefined();
});
