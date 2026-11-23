import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('navigation, theme persistence, and accessibility', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible();
  const toggle = page.locator('[data-theme-toggle]');
  const before = await page.locator('html').getAttribute('data-theme');
  await toggle.click();
  const after = before === 'dark' ? 'light' : 'dark';
  await expect(page.locator('html')).toHaveAttribute('data-theme', after);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', after);
  const results = await new AxeBuilder({ page }).analyze();
  expect(results.violations.filter(v => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
});

test('basic shell is readable without JavaScript', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Изнакурнож' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Архив', exact: true })).toHaveAttribute('href', '/archive');
  await context.close();
});

test('shell has no horizontal overflow in either theme', async ({ page }) => {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.goto('/');
      await page.evaluate(value => {
        localStorage.setItem('iznakurnozh-theme', value);
        document.documentElement.setAttribute('data-theme', value);
      }, theme);
      await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth);
      expect(overflow, `overflow at ${width}px (${theme})`).toBe(false);
      await page.screenshot({ path: `test-results/screenshots/shell-${width}-${theme}.png`, fullPage: true });
    }
  }
});

test('reduced motion removes hut transform animation', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  await page.locator('.brand').hover();
  await expect.poll(() => page.locator('.brand__hut').evaluate(el => getComputedStyle(el).transform)).toBe('none');
});
