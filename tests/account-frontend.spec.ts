import { test, expect } from '@playwright/test';

test('sign-in and registration are accessible without pretending auth exists', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Вход в архив' })).toBeVisible();
  await expect(page.getByLabel('Логин', { exact: true })).toHaveAttribute('name', 'username');
  await expect(page.getByLabel('Логин', { exact: true })).toHaveAttribute('autocomplete', 'username');
  await expect(page.locator('[data-auth-terminal]')).toBeVisible();
  await expect(page.locator('[data-auth-terminal] .terminal__bar')).toContainText('АЛДАН');
  await expect(page.locator('.account-crumbs')).toHaveText('Главная / Вход');
  await expect(page.getByLabel('Пароль')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('button', { name: 'Войти' })).toBeDisabled();
  await page.getByRole('link', { name: 'Зарегистрироваться' }).click();
  await expect(page).toHaveURL(/\/register\/?$/);
  await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible();
  await expect(page.getByLabel('Логин', { exact: true })).toHaveAttribute('autocomplete', 'username');
  await expect(page.getByLabel('Электронная почта')).toHaveAttribute('type', 'email');
  await expect(page.locator('.account-crumbs')).toHaveText('Главная / Регистрация');
  await expect(page.locator('.account-crumbs a')).toHaveCount(1);
  await expect(page.locator('[data-auth-terminal] .terminal__bar')).toContainText('АЛДАН');
  await expect(page.getByLabel('Имя для отображения')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Создать аккаунт' })).toBeDisabled();
});

test('cabinet links to submission editor and communicates guest state', async ({ page }) => {
  await page.goto('/cabinet');
  await expect(page.getByRole('heading', { name: 'Личный кабинет' })).toBeVisible();
  await expect(page.getByText('Вы не вошли в аккаунт')).toBeVisible();
  await page.getByRole('link', { name: 'Подготовить статью' }).click();
  await expect(page).toHaveURL(/\/cabinet\/new\/?$/);
});

test('manual article form accepts draft inputs but never sends without backend', async ({ page }) => {
  await page.goto('/cabinet/new');
  await expect(page.getByRole('heading', { name: 'Новая статья' })).toBeVisible();
  await page.getByLabel('Заголовок').fill('Тестовая статья');
  await page.getByLabel('Автор').fill('Пробный автор');
  await page.getByLabel('Текст статьи').fill('Первый абзац текста.');
  await expect(page.getByLabel('Заголовок')).toHaveValue('Тестовая статья');
  await expect(page.getByRole('button', { name: 'Отправить на проверку' })).toBeDisabled();
  await expect(page.getByText('Данные не отправляются и не сохраняются')).toBeVisible();
});

test('new frontend routes render on mobile in dark mode without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const route of ['/login', '/register', '/cabinet', '/cabinet/new']) {
    await page.goto(route);
    await page.evaluate(() => document.documentElement.setAttribute('data-theme', 'dark'));
    await expect(page.locator('main h1')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  }
});
