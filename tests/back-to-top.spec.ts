import { expect, test } from '@playwright/test';

for (const width of [375, 1280]) {
  test(`returns to the top of the archive at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 540 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/about');

    const backToTop = page.getByRole('button', { name: 'Наверх' });
    await expect(backToTop).toBeHidden();

    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(backToTop).toBeVisible();
    await expect(backToTop).toBeInViewport();
    const size = await backToTop.boundingBox();
    expect(size?.height).toBeGreaterThanOrEqual(44);
    expect(size?.width).toBeGreaterThanOrEqual(44);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    const footerActions = await page.getByRole('navigation', { name: 'Связь с архивом' }).boundingBox();
    expect(size!.y + size!.height).toBeLessThan(footerActions!.y);

    if (width === 375) {
      await backToTop.click();
    } else {
      await backToTop.focus();
      await page.keyboard.press('Enter');
    }
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(backToTop).toBeHidden();
    await expect(page.getByRole('main')).toBeFocused();
    await expect(page).toHaveURL(/\/about$/);
  });
}

test('stays hidden when the page fits without scrolling', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 1800 });
  await page.goto('/about');
  expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(1800);
  await expect(page.getByRole('button', { name: 'Наверх' })).toBeHidden();
});
