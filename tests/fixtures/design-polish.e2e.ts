import { expect, test } from '@playwright/test';
import { join } from 'node:path';

const site = 'https://localhost:4322';
const before = process.env.DESIGN_POLISH_BEFORE === '1';

test('consistent profile labels, cabinet empty panels and public shell', async ({ browser, browserName }) => {
  const output = process.env.STAMP_SCREENSHOT_DIR;
  for (const [theme, width] of [['light', 375], ['dark', 1280]] as const) {
    const context = await browser.newContext({ baseURL:site, ignoreHTTPSErrors:true, viewport:{width,height:860}, reducedMotion:'reduce' });
    try {
      await context.addInitScript(value => localStorage.setItem('iznakurnozh-theme', value), theme);
      await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:site,secure:true,httpOnly:true,sameSite:'Lax'}]);
      const page = await context.newPage();
      await page.goto('/cabinet/profile');
      await page.locator('[data-profile-edit]').click();
      const stamp = page.locator('.profile-card').filter({has:page.getByRole('heading',{name:'Штамп',exact:true})});
      await page.evaluate(() => document.fonts.ready);
      if (output && browserName === 'chromium') await stamp.screenshot({path:join(output,'design-polish-stamp-'+theme+'.jpg'),type:'jpeg',quality:84});
      await context.clearCookies();
      await page.goto('/cabinet/moderation');
      const panel=page.locator('section').filter({has:page.getByRole('heading',{name:'Доступ ограничен',exact:true})}).last();
      await page.evaluate(() => document.fonts.ready);
      if (output && browserName === 'chromium') await panel.screenshot({path:join(output,'design-polish-restricted-'+theme+'.jpg'),type:'jpeg',quality:84});
      if(!before) {
        await expect(panel).toHaveClass(/ui-state--restricted/);
        await expect(panel).not.toHaveClass(/ui-empty/);
      }
      await page.goto('/archive');
      await page.evaluate(() => document.fonts.ready);
      if (output && browserName === 'chromium') await page.locator('.site-header').screenshot({path:join(output,'design-polish-header-'+theme+'.jpg'),type:'jpeg',quality:84});
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      if(!before) {
        await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:site,secure:true,httpOnly:true,sameSite:'Lax'}]);
        await page.goto('/cabinet/profile');
        await page.locator('[data-profile-edit]').click();
        await expect(page.getByLabel('Подпись (необязательно)',{exact:true})).toBeVisible();
        await expect(page.getByLabel('Инициалы (необязательно)',{exact:true})).toBeVisible();
        await expect(page.getByLabel('Адрес страницы (обязательно)',{exact:true})).toHaveAttribute('required','');
        await expect(page.getByRole('group',{name:'Чернила (необязательно)',exact:true})).toBeVisible();
        await page.goto('/cabinet?s=draft');
        await expect(page.locator('.ui-empty')).toHaveText(/Материалов с таким статусом нет/);
      }
    } finally { await context.close(); }
  }
});
