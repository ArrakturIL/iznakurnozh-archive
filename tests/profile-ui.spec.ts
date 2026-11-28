import { test, expect } from '@playwright/test';

test('guest profile editor redirects to sign-in without account data',async({page})=>{
  await page.goto('/cabinet/profile');
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole('heading',{name:'Вход в архив'})).toBeVisible();
  await expect(page.locator('[data-profile-form]')).toHaveCount(0);
});

test('disabled anonymous requests never expose private profile/email fields',async({request})=>{
  const own=await request.get('/api/profile');
  expect(own.status()).toBe(503);
  expect(own.headers()['cache-control']).toBe('no-store');
  const attempt=await request.put('/api/profile',{data:{slug:'nemo'}});
  expect(attempt.status()).toBe(403);
  const publicPage=await request.get('/authors/nemo');
  expect(publicPage.status()).toBe(404);
  expect(await publicPage.text()).not.toContain('owner@example.org');
  const sitemap=await request.get('/sitemap.xml');
  expect(sitemap.status()).toBe(200);
  expect(await sitemap.text()).not.toContain('/authors/nemo');
});

test('old fictional author page remains missing after archive-only dossier support',async({request})=>{
  expect((await request.get('/authors/лев-дорохов')).status()).toBe(404);
});
