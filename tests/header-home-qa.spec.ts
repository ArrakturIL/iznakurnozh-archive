import { test, expect } from '@playwright/test';

test('the current public section persists and theme has a stable mobile button name', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  await page.goto('/archive');
  const nav = page.getByRole('navigation', { name: 'Разделы' });
  await expect(nav.getByRole('link', { name: 'Архив' })).toHaveAttribute('aria-current', 'page');
  const toggle = page.getByRole('button', { name: 'Тема: ночная смена' });
  await expect(toggle.getByText('Тема', { exact: true })).toBeVisible();
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.press('Space');
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await nav.getByRole('link', { name: 'Журнал учёта П.', exact: true }).click();
  await expect(nav.getByRole('link', { name: 'Журнал учёта П.', exact: true })).toHaveAttribute('aria-current', 'page');
  await expect(nav.locator('[aria-current]')).toHaveCount(1);
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

test('recent section is visible on the first screen without removing the illustration', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 });
  await page.goto('/');
  await page.evaluate(() => document.fonts.ready);
  await expect(page.locator('.hero__hut')).toBeVisible();
  await expect(page.getByRole('searchbox', { name: 'Поиск по архиву' })).toHaveClass(/terminal__input--enhanced/);
  const fits = await page.getByRole('searchbox', { name: 'Поиск по архиву' }).evaluate((field: HTMLInputElement) => {
    const style = getComputedStyle(field);
    const context = document.createElement('canvas').getContext('2d')!;
    context.font = style.font;
    return field.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight) >= context.measureText(field.placeholder).width;
  });
  expect(fits).toBe(true);
  await expect(page.getByRole('heading', { name: 'Недавно поступило' })).toBeInViewport();
  await expect(page.locator('.funds')).not.toContainText('среди выбранных');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
