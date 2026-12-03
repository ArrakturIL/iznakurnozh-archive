import { test, expect } from '@playwright/test';

test('unconfigured public archive renders a real empty state, not fictional authors', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Тексты группы «Изнакурнож»/ })).toBeVisible();
  await expect(page.getByText('Опубликованных материалов пока нет.')).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Поиск по архиву' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Поиск по архиву' }).fill('радиоприёмник');
  await page.getByRole('button', { name: 'Искать' }).click();
  await expect(page).toHaveURL(/\/archive\/?\?q=/);
  await expect(page.getByText('Ничего не найдено.')).toBeVisible();
});

test('archive server-side filters work with no local Turso credentials', async ({ page }) => {
  await page.goto('/archive');
  await expect(page.getByRole('heading', { name: 'Архив', exact: true })).toBeVisible();
  await expect(page.getByText('Публикаций найдено: 0')).toBeVisible();
  await page.getByRole('searchbox', { name: 'Поиск' }).fill('трамвай');
  await page.getByRole('button', { name: 'Искать' }).click();
  await expect(page).toHaveURL(/\/archive\/?\?q=/);
  await expect(page.getByText('Публикаций найдено: 0')).toBeVisible();
});

test('old demo-only article and author routes are gone; archive works without JavaScript', async ({ browser, page }) => {
  const oldPost = await page.request.get('/archive/0002');
  const oldAuthor = await page.request.get('/authors/лев-дорохов');
  expect(oldPost.status()).toBe(404);
  expect(oldAuthor.status()).toBe(404);
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto('/archive');
  await expect(plain.getByRole('heading', { name: 'Архив', exact: true })).toBeVisible();
  await expect(plain.getByText('Пока нет опубликованных материалов.')).toBeVisible();
  await context.close();
});

test('Aldan block caret follows insertion point and clear button works', async ({ page }) => {
  await page.goto('/');
  const input = page.getByRole('searchbox', { name: 'Поиск по архиву' });
  const caret = page.locator('[data-terminal-caret]');
  const clear = page.getByRole('button', { name: 'Очистить поиск' });
  await input.focus();
  await expect(caret).toBeVisible();
  await expect(input).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
  const initialLeft = await caret.evaluate(element => parseFloat(getComputedStyle(element).left));
  await input.fill('радио');
  await expect(clear).toBeVisible();
  const afterText = await caret.evaluate(element => parseFloat(getComputedStyle(element).left));
  expect(afterText).toBeGreaterThan(initialLeft + 20);
  await input.evaluate((element: HTMLInputElement) => {
    element.setSelectionRange(2, 2);
    element.dispatchEvent(new Event('select'));
  });
  await expect.poll(async () => caret.evaluate(element => parseFloat(getComputedStyle(element).left)))
    .toBeLessThan(afterText - 5);
  await clear.click();
  await expect(input).toHaveValue('');
  await expect(clear).toBeHidden();
  await expect(caret).toBeVisible();
});

test('Aldan block caret also works on 404', async ({ page }) => {
  await page.goto('/404');
  const input = page.getByRole('searchbox', { name: 'Поиск по архиву' });
  await input.fill('трамвай');
  await expect(page.locator('[data-terminal-caret]')).toBeVisible();
  await page.getByRole('button', { name: 'Очистить поиск' }).click();
  await expect(input).toHaveValue('');
});
