import {test,expect} from '@playwright/test';
test('«Связь с нами»: guest writes from the footer, admin reads and deletes, moderator has no access',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 const origin='https://localhost:4322';
 const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true,viewport:{width:375,height:800}});
 const moderator=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 const owner=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true,viewport:{width:1280,height:850}});
 await owner.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 await moderator.addCookies([auth(process.env.PAGE_TEST_MOD_SESSION!)]);
 await context.addCookies([auth(process.env.MEDIA_TEST_STAFF_SESSION!)]);
 try{
  const g=await guest.newPage();await g.goto('/');
  await g.locator('.site-footer').getByRole('link',{name:'Связь с нами'}).click();
  await expect(g).toHaveURL(/\/contact$/);
  expect(await g.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  const send=g.getByRole('button',{name:'Отправить сообщение'});
  await expect(send).toBeEnabled();
  // Leaving and returning by site links must not leave the form disabled.
  await g.locator('.site-header').getByRole('link',{name:'О проекте'}).click();
  await expect(g).toHaveURL(/\/about$/);
  await g.locator('.site-footer').getByRole('link',{name:'Связь с нами'}).click();
  await expect(g).toHaveURL(/\/contact$/);
  await expect(send).toBeEnabled();
  await g.getByLabel('Сообщение').fill('мало');await send.click();
  await expect(g.locator('#c-body-error')).toContainText('от 10');
  await expect(g.getByLabel('Сообщение')).toHaveAttribute('aria-invalid','true');
  const text='Добрый день! Нашёл в группе пост 2015 года, которого нет в архиве.\nМожно добавить?';
  await g.getByLabel('Сообщение').fill(text);
  await expect(g.locator('#c-body-error')).toBeHidden();
  await g.getByLabel('Как вам ответить').fill('reader@example.org');
  await g.getByLabel('Как к вам обращаться').fill('Читатель Тестов');
  await send.click();
  await expect(g.getByRole('heading',{name:'Сообщение отправлено'})).toBeFocused();

  const m=await moderator.newPage();
  await m.goto('/cabinet/inbox');await expect(m.getByText('Сообщения читают только администраторы.')).toBeVisible();
  expect((await moderator.request.post('/api/admin/contact',{headers:{origin},data:{id:'00000000-0000-0000-0000-000000000000',action:'read'}})).status()).toBe(403);
  await expect(m.getByRole('link',{name:'Сообщения',exact:true})).toHaveCount(0);
  await expect(m.locator('[data-nav-badge=contact]')).toHaveCount(0);

  // The count is shared across admins, on both navigation variants.
  const ownerPage=await owner.newPage();
  await ownerPage.goto('/cabinet');
  const ownerBadge=ownerPage.locator('.cabinet-nav__body [data-nav-badge=contact]');
  await expect(ownerBadge).toHaveText('1');
  await page.setViewportSize({width:1280,height:850});
  await page.goto('/cabinet');
  await expect(page.locator('.cabinet-nav__body [data-nav-badge=contact]')).toHaveText('1',{timeout:2000});
  if(process.env.INBOX_SHOTS)await page.screenshot({path:process.env.INBOX_SHOTS+'/inbox-1280.png',scale:'css',animations:'disabled',style:'.cat-intro,astro-dev-toolbar{visibility:hidden!important}'});
  await page.setViewportSize({width:375,height:800});
  const management=page.locator('[data-folder-tab="management"]');
  await expect(management.locator('[data-nav-badge=contact]')).toBeVisible();
  await management.click();
  const mobileLink=page.locator('.cabinet-folders__link[href="/cabinet/inbox"]');
  await expect(mobileLink.locator('[data-nav-badge=contact]')).toHaveText('1');
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  if(process.env.INBOX_SHOTS)await page.screenshot({path:process.env.INBOX_SHOTS+'/inbox-375.png',scale:'css',animations:'disabled',style:'.cat-intro,astro-dev-toolbar{visibility:hidden!important}'});
  await mobileLink.click();
  const mobileItem=page.locator('[data-inbox-item]').filter({hasText:'Читатель Тестов'});
  await expect(mobileItem).toHaveAttribute('data-unread','true');
  await expect(management.locator('[data-nav-badge=contact]')).toHaveText('1');
  await mobileItem.click();
  await expect(page.locator('[data-inbox-detail]')).not.toHaveAttribute('data-unread','true');
  await expect(management.locator('[data-nav-badge=contact]')).toBeHidden();
  await ownerPage.reload();
  await expect(ownerBadge).toBeHidden();
  await page.setViewportSize({width:1280,height:850});


  await page.goto('/cabinet');
  await page.locator('.cabinet-nav__body').getByRole('link',{name:'Сообщения',exact:true}).click();
  await expect(page).toHaveURL(/\/cabinet\/inbox$/);
  const item=page.locator('[data-inbox-item]').filter({hasText:'Читатель Тестов'});
  await expect(item).toHaveCount(1);
  const detail=page.locator('[data-inbox-detail]');
  await expect(detail.locator('.inbox-body')).toHaveText(text);
  await expect(detail).toContainText('reader@example.org');
  await expect(detail).not.toHaveAttribute('data-unread','true');
  await page.reload();await expect(item).not.toHaveAttribute('data-unread','true');
  await page.getByRole('button',{name:'Удалить сообщение'}).click();
  const dialog=page.locator('#inbox-confirm');
  await expect(dialog.getByRole('heading')).toHaveText('Удалить сообщение от «Читатель Тестов»?');
  await dialog.getByRole('button',{name:'Отмена'}).click();
  await expect(item).toHaveCount(1);
  await page.getByRole('button',{name:'Удалить сообщение'}).click();
  await dialog.getByRole('button',{name:'Удалить насовсем'}).click();
  await expect(page).toHaveURL(/\/cabinet\/inbox$/);
  await expect(page.locator('[data-inbox-item]').filter({hasText:'Читатель Тестов'})).toHaveCount(0);
 }finally{await Promise.all([guest.close(),moderator.close(),owner.close()]);}
});
test('About contact card opens the existing form and preserves the extraction action',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 for(const width of [375,1280]){
  await page.setViewportSize({width,height:900});
  await page.goto('/about');
  await expect(page.locator('[data-about-body]')).toBeVisible();
  const extract=page.getByRole('region',{name:'Заявление об изъятии текста',exact:true});
  const contact=page.getByRole('region',{name:'Связь с нами',exact:true});
  await expect(extract.getByRole('link',{name:'Открыть заявление'})).toHaveAttribute('href','/removal');
  await expect(contact.getByRole('heading',{name:'Связь с нами',level:2})).toBeVisible({timeout:5000});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  const a=await extract.boundingBox(),b=await contact.boundingBox();
  expect(Math.max(a!.y,b!.y)).toBeGreaterThanOrEqual(Math.min(a!.y+a!.height,b!.y+b!.height));
  for(const box of [a!,b!]){expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(width);}
  const write=contact.getByRole('link',{name:'Написать в редакцию',exact:true});
  await expect(write).toHaveAttribute('href','/contact');
  expect((await write.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  if(process.env.ABOUT_CONTACT_SHOTS)await page.screenshot({path:process.env.ABOUT_CONTACT_SHOTS+'/about-'+width+'.png',fullPage:true,scale:'css',animations:'disabled'});
  await write.click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.getByRole('heading',{name:'Связь с нами',level:1})).toBeVisible();
  await expect(page.getByLabel('Сообщение')).toBeEditable();
  await expect(page.getByRole('button',{name:'Отправить сообщение'})).toBeEnabled();
 }
});
