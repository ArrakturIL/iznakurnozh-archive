import { test, expect } from '@playwright/test';

test('approved homepage contains terminal and links to working archive', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: /Тексты группы «Изнакурнож»/ })).toBeVisible();
  await expect(page.getByRole('searchbox', { name: /АЛДАН/ })).toBeVisible();
  await page.getByRole('searchbox', { name: /АЛДАН/ }).fill('радиоприёмник');
  await page.getByRole('button', { name: 'Искать' }).click();
  await expect(page).toHaveURL(/\/archive\/?\?q=/);
  await expect(page.locator('[data-card]:visible')).toHaveCount(1);
});

test('catalogue filters operate and case links resolve', async ({ page }) => {
  await page.goto('/archive');
  await expect(page.locator('[data-card]:visible')).toHaveCount(3);
  await page.locator('button[data-year="2019"]').click();
  await expect(page.locator('[data-card]:visible')).toHaveCount(1);
  await page.locator('button[data-year="all"]').click();
  await page.locator('#author').selectOption('Лев Дорохов');
  await expect(page.locator('[data-card]:visible')).toHaveCount(1);
  await page.locator('[data-card]:visible a').click();
  await expect(page).toHaveURL(/\/archive\/0002/);
  await expect(page.getByRole('heading', { name: 'Как мы чинили радиоприёмник' })).toBeVisible();
});

test('catalogue empty state and links without JavaScript', async ({ browser, page }) => {
  await page.goto('/archive');
  await page.locator('#search').fill('этого точно нет в макете');
  await expect(page.getByRole('heading', { name: 'В картотеке пусто' })).toBeVisible();
  const context = await browser.newContext({ javaScriptEnabled: false });
  const plain = await context.newPage();
  await plain.goto('/archive/0002');
  await expect(plain.getByRole('heading', { name: 'Как мы чинили радиоприёмник' })).toBeVisible();
  await context.close();
});
