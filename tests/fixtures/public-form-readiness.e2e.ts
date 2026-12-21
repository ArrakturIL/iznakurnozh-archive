import { expect, test } from '@playwright/test';

test('sensitive controls stay disabled when scripts cannot initialize', async ({ browser }) => {
  const context = await browser.newContext({
    javaScriptEnabled: false,
    // Firefox cannot seed the config's localStorage without scripts: newContext() hangs until the test times out.
    storageState: { cookies: [], origins: [] },
    ignoreHTTPSErrors: true,
    viewport: { width: 384, height: 820 },
  });
  try {
    const page = await context.newPage();
    for (const [path, formSelector, field, action] of [
      ['/removal', '[data-removal-form]', 'Как с вами связаться', 'Подать заявление'],
      ['/removal/appeal', '[data-claim-form]', 'Секретный код', 'Проверить статус'],
      ['/register', '[data-auth-api]', 'Пароль (обязательно)', 'Оформить пропуск'],
    ]) {
      await page.goto('https://localhost:4322' + path);
      const form = page.locator(formSelector);
      await expect(form).toHaveAttribute('method', 'post');
      await expect(form.getByLabel(field, { exact: path === '/register' })).toBeDisabled();
      await expect(form.getByRole('button', { name: action })).toBeDisabled();
      await expect(form.getByText(/форма не загрузилась/i)).toBeVisible();
    }
  } finally {
    await context.close();
  }
});

test('initialized removal form renders separate copy controls and safely opens lookup', async ({ page }) => {
  // Mock successful response for UI verification; never submit private data or call the live site.
  await page.route('**/api/removal', route => route.fulfill({
    status: 202,
    json: { id: 'qa-test-reference', claimCode: 'qa-test-placeholder', accepted: true },
  }));
  await page.goto('/removal');
  await expect(page.getByRole('link', { name: 'Проверить статус', exact: true })).toBeVisible();
  const form = page.locator('[data-removal-form]');
  await expect(form.getByText(/форма не загрузилась/i)).toBeHidden();
  await form.getByLabel(/Ссылка на текст/).fill('https://example.invalid/qa');
  await form.getByLabel(/Как с вами связаться/).fill('qa@example.invalid');
  await form.getByRole('button', { name: 'Подать заявление' }).click();
  const receipt = page.getByRole('region', { name: 'Заявление получено' });
  await expect(receipt.getByText('qa-test-reference', { exact: true })).toBeVisible();
  await expect(receipt.getByText('qa-test-placeholder', { exact: true })).toBeVisible();
  await expect(receipt.getByRole('button', { name: 'Скопировать номер' })).toBeVisible();
  await expect(receipt.getByRole('button', { name: 'Скопировать секретный код' })).toBeVisible();
  await receipt.getByRole('link', { name: 'Проверить статус' }).click();
  await expect(page).toHaveURL(/\/removal\/appeal$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Статус заявления' })).toBeVisible();
  await expect(page.getByLabel(/Секретный код/)).toHaveValue('');
  await expect(page.getByRole('button', { name: 'Проверить статус' })).toBeEnabled();
});

test('registration unlocks after the existing handler binds', async ({ page }) => {
  await page.goto('/register');
  const form = page.locator('main form');
  await expect(form).toHaveAttribute('method', 'post');
  await expect(form.getByLabel('Пароль (обязательно)', { exact: true })).toBeEnabled();
  await expect(form.getByRole('button', { name: 'Оформить пропуск' })).toBeEnabled();
  await expect(form.getByText(/форма не загрузилась/i)).toBeHidden();
});

test('status is keyboard searchable and only a rejected request offers appeal', async ({ page }) => {
  await page.route('**/api/removal/lookup', route => route.fulfill({
    status: 200,
    json: { case: { status: 'rejected', response: 'Тестовая причина.', appealStatus: null, appealResponse: null, articleStatus: null } },
  }));
  await page.route('**/api/removal/appeal', route => route.fulfill({ status: 202, json: { accepted: true } }));
  await page.goto('/removal/appeal');
  const form = page.locator('[data-claim-form]');
  await expect(form.getByRole('button', { name: 'Отправить обжалование' })).toBeHidden();
  await form.getByLabel(/Номер заявления/).fill('qa-test-reference');
  const code = form.getByLabel(/Секретный код/);
  await code.fill('qa-test-placeholder');
  await code.press('Enter');
  await expect(form.getByRole('status')).toContainText('Заявление отклонено');
  await form.getByLabel(/Почему вы не согласны/).fill('Это комментарий для локального UX-теста.');
  await form.getByRole('button', { name: 'Проверить статус' }).press('Enter');
  await expect(form.getByRole('status')).toContainText('Заявление отклонено');
  await expect(form.getByRole('button', { name: 'Проверить статус' })).toBeFocused();
  await form.getByRole('button', { name: 'Отправить обжалование' }).press('Enter');
  await expect(form.getByRole('status')).toContainText('Обжалование принято');
  await expect(form.getByRole('status')).toBeFocused();
  await expect(form.getByRole('button', { name: 'Отправить обжалование' })).toBeHidden();
  await expect(page).toHaveURL(/\/removal\/appeal$/);
});

test('appeal status takes focus even when the browser reports a stale focused control', async ({ page }) => {
  // WebKit can keep a just-hidden button as document.activeElement until the next
  // rendering update. Emulate that lag in every engine: activeElement keeps the last
  // element that received focus instead of falling back to <body>.
  await page.addInitScript(() => {
    const native = Object.getOwnPropertyDescriptor(Document.prototype, 'activeElement')!;
    let last: Element | null = null;
    document.addEventListener('focusin', event => { last = event.target as Element; }, true);
    Object.defineProperty(Document.prototype, 'activeElement', {
      configurable: true,
      get() { return last && last.isConnected ? last : native.get!.call(this); },
    });
  });
  await page.route('**/api/removal/lookup', route => route.fulfill({
    status: 200,
    json: { case: { status: 'rejected', response: 'Тестовая причина.', appealStatus: null, appealResponse: null, articleStatus: null } },
  }));
  await page.route('**/api/removal/appeal', route => route.fulfill({ status: 202, json: { accepted: true } }));
  await page.goto('/removal/appeal');
  const form = page.locator('[data-claim-form]');
  await form.getByLabel(/Номер заявления/).fill('qa-test-reference');
  await form.getByLabel(/Секретный код/).fill('qa-test-placeholder');
  await form.getByRole('button', { name: 'Проверить статус' }).press('Enter');
  await expect(form.getByRole('status')).toContainText('Заявление отклонено');
  await form.getByLabel(/Почему вы не согласны/).fill('Это комментарий для локального UX-теста.');
  await form.getByRole('button', { name: 'Отправить обжалование' }).press('Enter');
  await expect(form.getByRole('status')).toContainText('Обжалование принято');
  await expect(form.getByRole('status')).toBeFocused();
});
