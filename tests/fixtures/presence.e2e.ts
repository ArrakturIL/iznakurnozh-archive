import { expect, test } from '@playwright/test';
import { createClient } from '@libsql/client';

const site = 'https://localhost:4322';
const roles = {
  superuser: 'PRESENCE_TEST_OWNER_SESSION',
  admin: 'MEDIA_TEST_STAFF_SESSION',
  moderator: 'PAGE_TEST_MOD_SESSION',
  user: 'STAMP_TEST_SESSION',
} as const;
const hint = 'Активны за последние 5 минут:';

test('public reading records activity, private management shows it only to the owner', async ({browser, page}) => {
  const url = process.env.STAMP_TEST_DB;
  if (!url?.startsWith('file:')) throw new Error('Expected a local fixture, never a shared database');
  const db = createClient({url});
  try {
    await db.execute("UPDATE users SET last_seen_at = NULL WHERE id = 'stamp-user'");
    const lastSeen = async () => (await db.execute("SELECT last_seen_at FROM users WHERE id = 'stamp-user'")).rows[0].last_seen_at;
    for (const [role, variable] of Object.entries(roles).reverse()) {
      const context = await browser.newContext({baseURL: site, ignoreHTTPSErrors: true, viewport: {width: 375, height: 850}});
      try {
        await context.addCookies([{name:'__Host-izna_session', value: process.env[variable]!, url: site, secure:true, httpOnly:true, sameSite:'Lax'}]);
        const screen = await context.newPage();
        if (role === 'user') {
          await context.request.get('/api/health/auth');
          await context.request.get('/media/' + 'f'.repeat(64) + '.webp');
          expect(await lastSeen()).toBeNull();
          await screen.goto('/');
          expect(await lastSeen()).toMatch(/^\d{4}-/);
          const first = await lastSeen();
          await screen.goto('/archive');
          expect(await lastSeen()).toBe(first);
        }
        await screen.goto('/cabinet/users');
        if (role === 'superuser') {
          await expect(screen.getByText(hint, {exact: false})).toBeVisible();
          const target = screen.locator('[data-user-row][data-login="stamp-test"]');
          await expect(target.locator('td[data-label="Был"] time')).toHaveText('Активен');
          await expect(target.locator('td[data-label="Был"] time')).toHaveAttribute('datetime', String(await lastSeen()));
          await expect(screen.locator('[data-user-row][data-login="stamp-other"] td[data-label="Был"]')).toHaveText('—');
          expect(await screen.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
        } else {
          await expect(screen.locator('td[data-label="Был"]')).toHaveCount(0);
          await expect(screen.getByText(hint, {exact: false})).toHaveCount(0);
        }
        const response = await context.request.get('/api/admin/users');
        expect(response.status()).toBe(role === 'admin' || role === 'superuser' ? 200 : 403);
        expect(await response.text()).not.toMatch(/lastSeen|last_seen/);
        const session = await context.request.get('/api/auth/session');
        expect(Object.keys((await session.json()).account).sort()).toEqual(['id', 'role', 'username']);
      } finally {
        await context.close();
      }
    }
    await page.goto('/cabinet/users');
    await expect(page.locator('td[data-label="Был"]')).toHaveCount(0);
  } finally { db.close(); }
});

test('an owner can filter users and use the role controls without overflow at 320px', async ({browser}) => {
  const context = await browser.newContext({baseURL: site, ignoreHTTPSErrors: true, viewport: {width: 320, height: 820}});
  try {
    await context.addCookies([{name:'__Host-izna_session', value: process.env.PRESENCE_TEST_OWNER_SESSION!, url: site, secure:true,httpOnly:true,sameSite:'Lax'}]);
    const page = await context.newPage();
    await page.goto('/cabinet/users');
    const search = page.getByRole('searchbox',{name:'Найти по логину'});
    const firstRow = page.locator('[data-user-row][data-login="stamp-test"]');
    await search.fill('нет-такого-логина');
    await expect(page.locator('[data-user-search-status]')).toHaveText(/Пользователи не найдены/);
    await expect(page.locator('[data-user-results]')).toBeHidden();
    await search.fill(' STAMP-TEST ');
    await expect(firstRow).toBeVisible();
    await expect(page.locator('[data-user-row]:visible')).toHaveCount(1);
    await expect(page.locator('[data-user-search-status]')).toBeEmpty();
    await firstRow.getByText('Изменить роль', {exact:true}).click();
    await expect(firstRow.getByRole('button',{name:'Сохранить роль'})).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await search.clear();
    expect(await page.locator('[data-user-row]:visible').count()).toBeGreaterThan(1);
  } finally { await context.close(); }
});

test('mobile owner card keeps its action label readable and clear of the search field', async ({browser}) => {
  for (const width of [320, 375, 412]) {
    const context = await browser.newContext({baseURL: site, ignoreHTTPSErrors: true, viewport: {width, height: 850}});
    try {
      await context.addCookies([{name:'__Host-izna_session', value: process.env.PRESENCE_TEST_OWNER_SESSION!, url: site, secure:true,httpOnly:true,sameSite:'Lax'}]);
      const page = await context.newPage();
      await page.goto('/cabinet/users');
      const owner = page.locator('[data-user-row][data-login="presence-owner"]');
      const actions = owner.locator('td[data-label="Действия"]');
      const hint = actions.getByText('Владелец защищён от изменения роли и блокировки');
      await expect(hint).toBeVisible();
      const cell = (await actions.boundingBox())!;
      const copy = (await hint.boundingBox())!;
      const input = (await page.getByRole('searchbox', {name:'Найти по логину'}).boundingBox())!;
      const firstCard = (await page.locator('[data-user-row]').first().boundingBox())!;
      expect.soft(cell.height, 'no per-letter pseudo-label wrapping at '+width).toBeLessThan(110);
      expect.soft(copy.width, 'protective note spans the card at '+width).toBeGreaterThan(cell.width * 0.8);
      expect.soft(firstCard.y-(input.y+input.height), 'separate search and results at '+width).toBeGreaterThanOrEqual(12);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    } finally { await context.close(); }
  }
});

test('author index keeps names, publication counts and links readable at phone widths', async ({page}) => {
  for (const width of [320, 375, 412, 1280]) {
    await page.setViewportSize({width, height: 850});
    await page.goto('/authors');
    const list = page.getByRole('list', {name:'Список участников',exact:true});
    const card = list.getByRole('link', {name:/Архивный Автор.*публикац/}).first();
    await expect(card).toBeVisible();
    const name = card.locator('.author-card__name');
    await expect(name).toHaveText('Архивный Автор');
    await expect(card.locator('.author-card__details')).toContainText('публикац');
    expect(await card.getAttribute('href')).toMatch(/^\/authors\//);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
});

test('article author name and dossier link do not touch or wrap together on mobile', async ({page}) => {
  await page.setViewportSize({width: 375, height: 850});
  await page.goto('/archive/p/00000000-0000-4000-8000-000000000001');
  const teaser = page.getByRole('complementary', {name:'Об авторе'});
  const name = (await teaser.getByText('Штамп тест',{exact:true}).boundingBox())!;
  const link = teaser.getByRole('link',{name:'Всё личное дело →'});
  await expect(link).toHaveAttribute('href','/authors/stamp-test');
  const box = (await link.boundingBox())!;
  expect(box.y).toBeGreaterThanOrEqual(name.y+name.height);
  expect(box.height).toBeGreaterThanOrEqual(44);
});

