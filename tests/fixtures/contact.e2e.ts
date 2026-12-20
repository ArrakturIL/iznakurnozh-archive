import {test,expect} from '@playwright/test';
test('«Связь с нами»: guest writes from the footer, admin reads and deletes, moderator has no access',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 const origin='https://localhost:4322';
 const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true,viewport:{width:375,height:800}});
 const moderator=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 await moderator.addCookies([auth(process.env.PAGE_TEST_MOD_SESSION!)]);
 await context.addCookies([auth(process.env.MEDIA_TEST_STAFF_SESSION!)]);
 try{
  const g=await guest.newPage();await g.goto('/');
  await g.locator('.site-footer').getByRole('link',{name:'Связь с нами'}).click();
  await expect(g).toHaveURL(/\/contact$/);
  expect(await g.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  const send=g.getByRole('button',{name:'Отправить сообщение'});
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
 }finally{await guest.close();await moderator.close();}
});
