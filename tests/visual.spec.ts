import { test, expect } from '@playwright/test';

// Seven pages × three widths × two themes; retired fictional routes intentionally return 404.
test.setTimeout(180_000);

const pages = [
  { path: '/', name: 'home', heading: /Тексты группы «Изнакурнож»/ },
  { path: '/archive', name: 'archive', heading: 'Архив' },
  { path: '/archive/0002', name: 'retired-case', heading: 'Такого дела в фондах нет' },
  { path: '/authors', name: 'authors', heading: 'Журнал учёта П.' },
  { path: '/authors/лев-дорохов', name: 'retired-author', heading: 'Такого дела в фондах нет' },
  { path: '/about', name: 'about', heading: 'О проекте' },
  { path: '/404', name: 'not-found', heading: 'Такого дела в фондах нет' },
] as const;

test('visual smoke matrix: all routes across widths and themes', async ({ page }) => {
  for (const width of [375, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark'] as const) {
      for (const item of pages) {
        await page.goto(item.path);
        await page.evaluate(value => {
          localStorage.setItem('iznakurnozh-theme', value);
          document.documentElement.setAttribute('data-theme', value);
        }, theme);
        await page.reload();
        await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
        await expect(page.getByRole('heading', { name: item.heading })).toBeVisible();
        await page.evaluate(() => document.fonts.ready);
        const diagnostics = await page.evaluate(() => ({
          viewport: window.innerWidth,
          document: document.documentElement.scrollWidth,
          missingImages: [...document.images].filter(img => !img.complete || img.naturalWidth === 0).length,
          bodyBackground: getComputedStyle(document.body).backgroundColor,
        }));
        expect(diagnostics.document, `${item.name} ${theme} ${width}px horizontal overflow`)
          .toBeLessThanOrEqual(diagnostics.viewport);
        expect(diagnostics.missingImages, `${item.name} has broken images`).toBe(0);
        await page.screenshot({
          path: `test-results/visual/${item.name}-${width}-${theme}.png`,
          fullPage: true,
          animations: 'disabled',
        });
      }
    }
  }
});
