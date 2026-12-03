import {test,expect,type Locator} from '@playwright/test';
import {join} from 'node:path';

const baseline=process.env.STAMP_BASELINE==='1';
const screenshotDir=process.env.STAMP_SCREENSHOT_DIR!;
const palette={violet:'rgb(91, 63, 140)',blue:'rgb(43, 76, 140)',red:'rgb(178, 58, 46)',black:'rgb(31, 29, 26)'};
const paper='rgb(243, 236, 221)';
async function variation(stamp:Locator){
  return stamp.evaluate(el=>{
    const css=getComputedStyle(el);
    return ['transform','--stamp-pressure-angle','--stamp-noise-x','--stamp-noise-y'].map(name=>css.getPropertyValue(name).trim());
  });
}
async function verifyInk(stamp:Locator,color:string){
  await expect(stamp).toHaveCSS('background-color',paper);
  await expect(stamp).toHaveCSS('color',color);
  await expect(stamp).toHaveCSS('mask-image','none');
  const layer=stamp.locator('.profile-stamp__ink');
  await expect(layer).toHaveCount(1);
  await expect(layer).toHaveCSS('background-color','rgba(0, 0, 0, 0)');
  await expect(layer).toHaveCSS('mask-image',/data:image\/svg\+xml/);
  await expect(layer).toHaveCSS('mix-blend-mode','multiply');
  const letters=layer.locator('[data-profile-stamp-letters]');
  await expect(letters).toBeVisible();
  await expect(letters).toHaveCSS('color',color);
  await expect(letters).toHaveCSS('opacity','1');
}
for(const width of (baseline?[375]:[375,1280])){
  for(const theme of ['light','dark']){
    test('stamp '+width+' '+theme,async({page,context,browserName})=>{
      test.setTimeout(90000);
      await page.setViewportSize({width,height:900});
      await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:'https://localhost:4322/',secure:true,httpOnly:true,sameSite:'Lax'}]);
      await page.addInitScript(value=>localStorage.setItem('iznakurnozh-theme',value),theme);
      await page.goto('/cabinet/profile');
      await expect(page.locator('[data-profile-form]')).toBeVisible();
      await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      await page.locator('[data-profile-edit]').click();
      const card=page.locator('.profile-card').filter({has:page.locator('#profile-stamp-heading')});
      await expect(card).toBeVisible();
      const stamp=card.locator('[data-profile-stamp]');
      await page.evaluate(()=>document.fonts.ready);
      const prefix=browserName+'-'+width+'-'+theme;
      let editorVariation:string[]=[];
      if(!baseline){
        editorVariation=await variation(stamp);
        expect(editorVariation.every(Boolean)).toBe(true);
        await expect(card.locator('input[name="avatar_color"]')).toHaveCount(4);
        for(const [color,rgb] of Object.entries(palette)){
          const swatch=card.locator('label.swatch').filter({has:page.locator('input[value="'+color+'"]')});
          await swatch.click();
          await expect(stamp).toHaveClass(new RegExp('profile-stamp--'+color+'(?: |$)'));
          await verifyInk(stamp,rgb);
          await expect(swatch.locator('.swatch__dot')).toHaveCSS('background-color',rgb);
          await expect(swatch.locator('.swatch__dot')).toHaveCSS('mask-image','none');
          expect(await variation(stamp)).toEqual(editorVariation);
          await card.screenshot({path:join(screenshotDir,prefix+'-editor-'+color+'.png'),animations:'disabled',scale:'device'});
        }
        await card.locator('input[name="avatar_initials"]').fill('АБ');
        await expect(stamp.locator('[data-profile-stamp-letters]')).toHaveText('АБ');
        await card.locator('label.emblem').filter({has:page.locator('input[value="key"]')}).click();
        await expect(stamp.locator('[data-emblem="key"]')).toBeVisible();
        // SVG groups can keep measurable geometry even when they are not painted.
        await expect(stamp.locator('[data-emblem="owl"]')).toHaveCSS('display','none');
        await page.locator('[data-profile-cancel]').click();
      }else{
        await card.screenshot({path:join(screenshotDir,prefix+'-editor.png'),animations:'disabled',scale:'device'});
      }
      await page.goto('/authors/stamp-test');
      const dossier=page.locator('.profile-dossier');
      const authorStamp=dossier.locator('[data-profile-stamp]');
      await expect(dossier).toBeVisible();
      await page.evaluate(()=>document.fonts.ready);
      if(!baseline){
        await verifyInk(authorStamp,palette.black);
        expect(await variation(authorStamp)).toEqual(editorVariation);
        await page.reload();
        await expect(authorStamp).toBeVisible();
        expect(await variation(authorStamp)).toEqual(editorVariation);
      }
      await dossier.screenshot({path:join(screenshotDir,prefix+'-author.png'),animations:'disabled',scale:'device'});
      if(!baseline){
        if(width===1280){
          // Magnify the actual rendered impression (no generated illustration).
          await authorStamp.evaluate(el=>{
            const clone=el.cloneNode(true) as HTMLElement;
            clone.style.position='fixed';
            clone.style.left='calc(50% - 48px)';
            clone.style.top='calc(50% - 48px)';
            clone.style.zIndex='10000';
            clone.style.scale='4';
            clone.setAttribute('data-stamp-crop','');
            document.body.append(clone);
          });
          await page.locator('[data-stamp-crop]').screenshot({path:join(screenshotDir,prefix+'-grain-4x.png'),scale:'device'});
        }
        await page.goto('/authors');
        const ownCard=page.locator('.author-card').filter({has:page.getByText('Штамп тест',{exact:true})});
        const own=ownCard.locator('[data-profile-stamp]');
        const other=page.locator('.author-card').filter({has:page.getByText('Другой автор',{exact:true})}).locator('[data-profile-stamp]');
        await verifyInk(own,palette.black);
        await verifyInk(other,palette.blue);
        expect(await variation(own)).toEqual(editorVariation);
        expect(await variation(other)).not.toEqual(editorVariation);
        await expect(own).toHaveCSS('width',width===375?'40px':'56px');
        // CSS data URI is authored once; all ink layers reuse the same SVG source.
        const textures=await page.locator('.author-card .profile-stamp__ink').evaluateAll(els=>
          els.map(el=>getComputedStyle(el).getPropertyValue('--stamp-grain').trim()));
        expect(textures.length).toBe(await page.locator('.author-card').count());
        expect(textures.length).toBeGreaterThanOrEqual(2);
        expect(new Set(textures).size).toBe(1);
        expect(textures[0]).toContain('feTurbulence');
        // Scoped to stamps: the Astro dev toolbar injects its own SVG filters in dev mode.
        await expect(page.locator('.profile-stamp filter,.profile-stamp mask')).toHaveCount(0);
        await page.evaluate(()=>document.fonts.ready);
        await page.locator('.author-grid, .grid').screenshot({path:join(screenshotDir,prefix+'-authors.png'),animations:'disabled',scale:'device'});
        await page.goto('/archive/p/00000000-0000-4000-8000-000000000001');
        const impression=page.locator('.author-teaser [data-profile-stamp]');
        await verifyInk(impression,palette.black);
        expect(await variation(impression)).toEqual(editorVariation);
        await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
      }
    });
  }
}
