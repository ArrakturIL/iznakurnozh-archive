import { test, expect } from '@playwright/test';

test('authors index links to actual dossiers and filters by surname', async ({ page }) => {
  await page.goto('/authors');
  await expect(page.getByRole('heading', { name: 'Авторы', exact: true })).toBeVisible();
  await expect(page.locator('[data-author-card]:visible')).toHaveCount(3);
  await page.locator('button[data-letter="Д"]').click();
  await expect(page.locator('[data-author-card]:visible')).toHaveCount(1);
  await expect(page.locator('[data-author-card]:visible')).toContainText('Лев Дорохов');
  await page.locator('[data-author-card]:visible').click();
  await expect(page.getByRole('heading', { name: 'Лев Дорохов' })).toBeVisible();
  await expect(page.getByRole('link', { name: /Как мы чинили радиоприёмник/ })).toBeVisible();
});

test('about page is honest about unavailable takedown submission', async ({ page }) => {
  await page.goto('/about');
  await expect(page.getByRole('heading', { name: 'О проекте' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Заявление об изъятии текста' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Открыть заявление' })).toHaveAttribute('href', '/removal');
  await page.getByRole('link', { name: 'Открыть заявление' }).click();
  await expect(page).toHaveURL(/\/removal\/?$/);
  await expect(page.getByRole('button', { name: 'Подать заявление' })).toBeDisabled();
  await expect(page.getByRole('status')).toContainText('не подключён');
});

test('404 page renders a working archive search', async ({ page }) => {
  await page.goto('/404');
  await expect(page.getByRole('heading', { name: 'Такого дела в фондах нет' })).toBeVisible();
  await page.locator('#q').fill('трамвай');
  await page.getByRole('button', { name: 'Искать' }).click();
  await expect(page).toHaveURL(/\/archive\/?\?q=/);
  await expect(page.locator('[data-card]:visible')).toHaveCount(1);
});
