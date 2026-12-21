import { test, expect } from '@playwright/test';

test('authors index has no fictional users when production database is not configured', async ({ page }) => {
  await page.goto('/authors');
  await expect(page.getByRole('heading', { name: 'Журнал учёта П.', exact: true })).toBeVisible();
  await expect(page.getByText('В журнале пока нет записей.', { exact: true })).toBeVisible();
  await expect(page.locator('.author-card')).toHaveCount(0);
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

test('404 page links to real archive search without fictional results', async ({ page }) => {
  await page.goto('/404');
  await expect(page.getByRole('heading', { name: 'Такого дела в фондах нет' })).toBeVisible();
  await page.locator('#q').fill('трамвай');
  await page.getByRole('button', { name: 'Искать' }).click();
  await expect(page).toHaveURL(/\/archive\/?\?q=/);
  await expect(page.getByText('Публикаций найдено: 0')).toBeVisible();
});
