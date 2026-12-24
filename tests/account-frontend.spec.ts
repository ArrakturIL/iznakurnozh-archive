import { test, expect } from '@playwright/test';

test('sign-in and registration are accessible without pretending auth exists', async ({ page }) => {
  await page.goto('/login');
  await expect(page.getByRole('heading', { name: 'Вход в архив' })).toBeVisible();
  await expect(page.getByLabel('Логин (обязательно)', { exact: true })).toHaveAttribute('name', 'username');
  await expect(page.getByLabel('Логин (обязательно)', { exact: true })).toHaveAttribute('autocomplete', 'username');
  await expect(page.locator('[data-auth-terminal]')).toBeVisible();
  await expect(page.locator('[data-auth-terminal] .terminal__bar')).toContainText('АЛДАН');
  await expect(page.locator('.account-crumbs')).toHaveText('Главная / Вход');
  await expect(page.getByLabel('Пароль')).toHaveAttribute('type', 'password');
  await expect(page.getByRole('button', { name: 'Войти в архив' })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Оформить пропуск' })).toBeVisible();
  await page.getByRole('link', { name: 'Оформить пропуск' }).click();
  await expect(page).toHaveURL(/\/register\/?$/);
  await expect(page.getByRole('heading', { name: 'Регистрация' })).toBeVisible();
  await expect(page.getByLabel('Логин (обязательно)', { exact: true })).toHaveAttribute('autocomplete', 'username');
  await expect(page.getByLabel('Электронная почта')).toHaveAttribute('type', 'email');
  await expect(page.locator('.account-crumbs')).toHaveText('Главная / Регистрация');
  await expect(page.locator('.account-crumbs a')).toHaveCount(1);
  await expect(page.locator('[data-auth-terminal] .terminal__bar')).toContainText('АЛДАН');
  await expect(page.getByLabel('Имя для отображения')).toHaveCount(0);
  await expect(page.getByText(/Логин будет вашим отображаемым именем/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Оформить пропуск' })).toBeDisabled();
  await expect(page.getByRole('link', { name: 'Ко входу' })).toBeVisible();
});

test('guest cabinet link opens sign-in directly, with registration available', async ({ page }) => {
  await page.goto('/');
  await page.locator('header a[href="/cabinet"]').click();
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole('heading', { name: 'Вход в архив' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Оформить пропуск' })).toBeVisible();
  await page.goto('/cabinet');
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole('link', { name: 'Новый материал' })).toHaveCount(0);
});

test('disabled editor keeps private draft fields read-only', async ({ page }) => {
  await page.goto('/cabinet/new');
  await expect(page.getByRole('heading', { name: 'Новый материал' })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /^Заголовок/ })).toBeDisabled();
  await expect(page.getByRole('textbox', { name: /^Подзаголовок/ })).toBeDisabled();
  await expect(page.getByLabel('Текст статьи')).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Сохранить черновик' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Отправить на проверку' })).toBeDisabled();
  await expect(page.getByText('Редактор сейчас отключён.')).toBeVisible();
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

test('Aldan cursor tracks username, hides during selection, and masks passwords', async ({ page }) => {
  for (const route of ['/login', '/register']) {
    await page.goto(route);
    const username = page.getByLabel('Логин (обязательно)', { exact: true });
    const box = username.locator('xpath=..');
    const caret = box.locator('[data-auth-caret]');
    await username.focus();
    await expect(caret).toBeVisible();
    await expect(username).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    const before = await caret.evaluate(el => parseFloat(getComputedStyle(el).left));
    await username.fill('exampleusername');
    const after = await caret.evaluate(el => parseFloat(getComputedStyle(el).left));
    expect(after).toBeGreaterThan(before + 40);
    await username.evaluate((el: HTMLInputElement) => {
      el.setSelectionRange(2, 2);
      el.dispatchEvent(new Event('select'));
    });
    await expect.poll(async () => caret.evaluate(el => parseFloat(getComputedStyle(el).left)))
      .toBeLessThan(after - 20);
    await username.evaluate((el: HTMLInputElement) => {
      el.setSelectionRange(0, el.value.length);
      el.dispatchEvent(new Event('select'));
    });
    await expect(caret).toBeHidden();

    const password = page.getByLabel('Пароль (обязательно)', { exact: true });
    await password.fill('private-password');
    await expect(password).toHaveAttribute('type', 'password');
    await password.focus();
    const passwordCaret = password.locator('xpath=..').locator('[data-auth-caret]');
    await expect(passwordCaret).toBeVisible();
    await expect(password).toHaveCSS('caret-color', 'rgba(0, 0, 0, 0)');
    const passwordEnd = await passwordCaret.evaluate(el => parseFloat(getComputedStyle(el).left));
    await password.evaluate((el: HTMLInputElement) => {
      el.setSelectionRange(0, 0);
      el.dispatchEvent(new Event('select'));
    });
    await expect.poll(async () => passwordCaret.evaluate(el => parseFloat(getComputedStyle(el).left)))
      .toBeLessThan(passwordEnd - 15);
    expect((await page.locator('[data-auth-caret]').allTextContents()).every(text => !text.includes('private-password'))).toBe(true);
  }
});
