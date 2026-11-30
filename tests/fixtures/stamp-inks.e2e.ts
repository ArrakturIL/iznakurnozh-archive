import {test,expect} from '@playwright/test';
import {join} from 'node:path';

const baseline=process.env.STAMP_BASELINE==='1';
const screenshotDir=process.env.STAMP_SCREENSHOT_DIR!;
const palette={violet:'rgb(91, 63, 140)',blue:'rgb(43, 76, 140)',red:'rgb(178, 58, 46)',black:'rgb(31, 29, 26)'};
const paper='rgb(243, 236, 221)';
for(const width of (baseline?[375]:[375,1280])){
  for(const theme of ['light','dark']){
    test('stamp '+width+' '+theme,async({page,context})=>{
      await page.setViewportSize({width,height:900});
      await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:'http://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
      await page.addInitScript(value=>localStorage.setItem('iznakurnozh-theme',value),theme);
      await page.goto('/cabinet/profile');
      await expect(page.locator('[data-profile-form]')).toBeVisible();
      await page.locator('[data-profile-edit]').click();
      const card=page.locator('.profile-card').filter({has:page.locator('#profile-stamp-heading')});
      await expect(card).toBeVisible();
      const stamp=card.locator('[data-profile-stamp]');
      await page.evaluate(()=>document.fonts.ready);
      if(!baseline){
        await expect(card.locator('input[name="avatar_color"]')).toHaveCount(4);
        for(const [color,rgb] of Object.entries(palette)){
          const swatch=card.locator('label.swatch').filter({has:page.locator('input[value="'+color+'"]')});
          await swatch.click();
          await expect(stamp).toHaveClass(new RegExp('profile-stamp--'+color+'(?: |$)'));
          await expect(stamp).toHaveCSS('color',rgb);
          await expect(stamp).toHaveCSS('background-color',paper);
          await expect(swatch.locator('.swatch__dot')).toHaveCSS('background-color',rgb);
        }
      }
      if(width===375)await card.screenshot({path:join(screenshotDir,'editor-'+theme+'.png'),animations:'disabled'});
      await page.goto('/authors/stamp-test');
      const dossier=page.locator('.profile-dossier');
      await expect(dossier).toBeVisible();
      await page.evaluate(()=>document.fonts.ready);
      if(!baseline){
        await expect(dossier.locator('[data-profile-stamp]')).toHaveCSS('color',palette.black);
        await expect(dossier.locator('[data-profile-stamp]')).toHaveCSS('background-color',paper);
      }
      if(width===375)await dossier.screenshot({path:join(screenshotDir,'author-'+theme+'.png'),animations:'disabled'});
      if(!baseline){
        for(const [path,selector] of [['/authors','.author-card'],['/archive/p/00000000-0000-4000-8000-000000000001','.author-teaser']]){
          await page.goto(path);
          const impression=page.locator(selector).locator('[data-profile-stamp]');
          await expect(impression).toHaveCSS('color',palette.black);
          await expect(impression).toHaveCSS('background-color',paper);
          await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
        }
      }
    });
  }
}

