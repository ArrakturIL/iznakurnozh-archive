import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('navigation, theme persistence, and accessibility', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('navigation', { name: 'Разделы' })).toBeVisible();
  const before = await page.locator('html').getAttribute('data-theme');
  const after = before === 'dark' ? 'light' : 'dark';
  await page.locator('.display-settings__toggle').click();
  await page.locator(`[data-theme-choice="${after}"]`).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', after);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', after);
  await page.locator('.display-settings__toggle').click();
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

test('shared header retains logo dimensions and top padding across routes and themes', async ({page}) => {
  test.setTimeout(180_000);
  const routes=['/','/archive','/authors','/about','/login','/cabinet'];
  for(const width of [375,768,1180,1280]){
    await page.setViewportSize({width,height:900});
    for(const theme of ['light','dark']){
      const measured=[];
      for(const route of routes){
        await page.goto(route);
        await page.evaluate(t=>{
          document.documentElement.setAttribute('data-theme',t);
          localStorage.setItem('iznakurnozh-theme',t);
        },theme);
        await page.evaluate(()=>document.fonts.ready);
        const m=await page.evaluate(()=>{
          const h=document.querySelector<HTMLElement>('.site-header')!;
          const row=document.querySelector<HTMLElement>('.site-header__row')!;
          const hut=document.querySelector<SVGElement>('.brand__hut')!;
          const title=document.querySelector<HTMLElement>('.brand__name')!;
          const nav=document.querySelector<HTMLElement>('.nav')!;
          const logo=hut.getBoundingClientRect();
          const word=title.getBoundingClientRect();
          const header=h.getBoundingClientRect();
          const r=row.getBoundingClientRect();
          return {
            scrollY:window.scrollY,headerY:header.top,headerBottom:header.bottom,
            rowTop:r.top,rowBottom:r.bottom,logoX:logo.left,logoWidth:logo.width,
            logoTop:logo.top,wordTop:word.top,wordBottom:word.bottom,
            padding:getComputedStyle(row).paddingTop,navTop:nav.getBoundingClientRect().top,
            overflow:document.documentElement.scrollWidth>innerWidth,
          };
        });
        expect(m.scrollY,route+' scroll is reset').toBe(0);
        expect(m.headerY,route+' header starts at viewport top').toBe(0);
        expect(m.logoWidth,route+' logo width').toBe(width<=640?32:52);
        expect(m.logoTop,route+' logo not cut off').toBeGreaterThanOrEqual(0);
        expect(m.wordTop,route+' title not cut off').toBeGreaterThan(0);
        expect(m.wordBottom,route+' title stays inside header').toBeLessThan(m.headerBottom);
        expect(m.navTop,route+' nav not cut off').toBeGreaterThanOrEqual(0);
        expect(m.overflow,route+' no horizontal overflow').toBe(false);
        measured.push({route,padding:m.padding,logoWidth:m.logoWidth});
      }
      expect(new Set(measured.map(x=>x.padding)).size, 'consistent header padding').toBe(1);
    }
  }
});
