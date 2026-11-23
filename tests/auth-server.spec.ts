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

test('article API never exposes drafts or permits writes while accounts are disabled', async ({ request, page }) => {
  const listing = await request.get('/api/articles');
  expect(listing.status()).toBe(503);
  expect(listing.headers()['cache-control']).toBe('no-store');
  const create = await request.post('/api/articles', {
    headers: { Origin: 'http://127.0.0.1:4321' },
    data: { title: 'Demo', author: 'Author', body: 'Text', rightsStatus: 'own' },
  });
  expect(create.status()).toBe(503);
  expect(create.headers()['set-cookie']).toBeUndefined();
  await page.goto('/cabinet/new');
  await expect(page.getByRole('button', { name: 'Сохранить черновик' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Отправить на проверку' })).toBeDisabled();
});

test('staff APIs and admin pages remain inaccessible while accounts are disabled', async ({ request, page }) => {
  for (const url of ['/api/admin/users', '/api/moderation']) {
    const response = await request.get(url);
    expect(response.status()).toBe(503);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  const role = await request.patch('/api/admin/users/00000000-0000-0000-0000-000000000000/role', {
    headers: { Origin: 'http://127.0.0.1:4321' },
    data: {expectedRole:'user',nextRole:'admin'},
  });
  expect(role.status()).toBe(503);
  const decision = await request.post('/api/moderation/00000000-0000-0000-0000-000000000000/decision', {
    headers: { Origin: 'http://127.0.0.1:4321' },
    data: {action:'approved',version:1,reason:'Test decision'},
  });
  expect(decision.status()).toBe(503);
  for (const url of ['/cabinet/moderation','/cabinet/users']) {
    await page.goto(url);
    await expect(page.getByRole('heading',{name:'Доступ ограничен'})).toBeVisible();
    await expect(page.locator('[data-review-form], [data-role-form]')).toHaveCount(0);
  }
});

test('public removal page is discoverable without login but intake stays off', async ({request,page}) => {
  await page.goto('/removal');
  await expect(page.getByRole('heading',{name:'Заявление об изъятии текста'})).toBeVisible();
  await expect(page.getByRole('button',{name:'Подать заявление'})).toBeDisabled();
  await page.goto('/about');
  await expect(page.getByRole('link',{name:'Открыть заявление'})).toHaveAttribute('href','/removal');
  const response=await request.post('/api/removal',{
    data:{sourceUrl:'https://www.facebook.com/example',contact:'Person',comment:'Rights'}
  });
  expect(response.status()).toBe(503);
  const hidden=await request.get('/archive/p/33333333-3333-4333-8333-333333333333');
  expect(hidden.status()).toBe(404);
  expect(hidden.headers()['cache-control']).toBe('no-store');
  expect(hidden.headers()['x-robots-tag']).toContain('noindex');
  await page.goto('/cabinet/removals');
  await expect(page.getByRole('heading',{name:'Доступ ограничен'})).toBeVisible();
  await expect(page.locator('[data-removal-review]')).toHaveCount(0);
});

test('staff dashboard and audit endpoints fail closed when accounts are disabled',async({request,page})=>{
  for(const endpoint of ['/api/admin/overview','/api/admin/audit']){
    const response=await request.get(endpoint);
    expect(response.status()).toBe(503);
    expect(response.headers()['cache-control']).toBe('no-store');
  }
  for(const url of ['/cabinet/admin','/cabinet/audit']){
    await page.goto(url);
    await expect(page.getByRole('heading',{name:'Доступ ограничен'})).toBeVisible();
    await expect(page.locator('.account-card-grid')).toHaveCount(0);
  }
});

test('user suspension endpoint fails closed when backend is disabled',async({request})=>{
  const response=await request.patch('/api/admin/users/00000000-0000-0000-0000-000000000000/status',{
    headers:{Origin:'http://127.0.0.1:4321'},
    data:{expectedStatus:'active',nextStatus:'suspended'},
  });
  expect(response.status()).toBe(503);
  expect(response.headers()['set-cookie']).toBeUndefined();
});
