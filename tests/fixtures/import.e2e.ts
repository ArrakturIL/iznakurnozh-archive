import {test,expect} from '@playwright/test';
const origin='https://localhost:4322';
const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
const G='https://www.facebook.com/groups/e2e-import/posts/';
const line=(n:number,extra:Record<string,unknown>={})=>JSON.stringify({n,title:'Импортный пост '+n,author:'Тестовый автор',body:'Абзац '+n+'.\n\nВторой абзац.',source_url:G+(500+n)+'/',source_published_at:'2017-05-0'+n,rubric_slug:'history',media:'нет',complete:true,note:null,...extra});
test('import: rights gate, preview with duplicates and errors, drafts created once, nothing public',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 const admin=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 await admin.addCookies([auth(process.env.MEDIA_TEST_STAFF_SESSION!)]);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 try{
  const a=await admin.newPage();
  expect((await a.goto('/cabinet/import'))?.status()).toBe(403);
  expect((await admin.request.post('/api/admin/import',{headers:{origin},data:{mode:'preview',text:line(1)}})).status()).toBe(403);
  await expect(a.getByRole('link',{name:'Импорт',exact:true})).toHaveCount(0);
  expect((await context.request.post('/api/admin/import',{headers:{origin:'https://evil.example'},data:{mode:'preview',text:line(1)}})).status()).toBe(403);

  await page.goto('/cabinet');
  await page.locator('.cabinet-nav__body').getByRole('link',{name:'Импорт',exact:true}).click();
  await expect(page).toHaveURL(/\/cabinet\/import$/);
  const commit=page.getByRole('button',{name:'Создать черновики'});
  await expect(commit).toBeDisabled();
  const text=['Порция 1: посты 1–3','```json',line(1),line(2,{title:'',complete:false,media:'2 фото'}),line(3,{author:''}),line(1,{source_url:'https://m.facebook.com/groups/e2e-import/posts/501?ref=x'}),'```'].join('\n');
  await page.locator('[name=text]').fill(text);
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.locator('[data-import-summary]')).toHaveText('Будет создано: 2 · пропуск: 1 · ошибки: 1');
  await expect(page.locator('[data-action=create]')).toHaveCount(2);
  await expect(page.locator('[data-action=skip]')).toContainText('Повтор записи со строки 3');
  await expect(page.locator('[data-action=error]')).toContainText('Не указан автор');
  await expect(page.locator('[data-action=create]').nth(1)).toContainText('Текст неполный');
  await expect(page.locator('[data-import-ignored]')).toContainText('Порция 1');
  await page.locator('[name=text]').press('End');await page.locator('[name=text]').type(' ');
  await expect(commit).toBeDisabled();
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(commit).toBeEnabled();
  await commit.click();
  await expect(page.locator('[data-import-status]')).toHaveText('Выбери основание для публикации.');
  await page.getByText('Есть разрешение автора / правообладателя').click();
  await commit.click();
  await expect(page.locator('[data-import-done-title]')).toHaveText('Создано: 2 черновика');
  for(const width of [375,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  await page.locator('[data-import-created] a').nth(1).click();
  await expect(page.locator('[data-imported-note]')).toBeVisible();
  await expect(page.locator('h1.account-title')).toHaveText('Абзац 2');
  await expect(page.getByText('импортировал материал из выгрузки')).toBeVisible();
  const again=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'preview',text}});
  expect((await again.json()).preview.counts).toEqual({create:0,skip:3,error:1});
  const stale=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'commit',text,rightsStatus:'permission',expectedCreate:2}});
  expect(stale.status()).toBe(409);
  const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
  const g=await guest.newPage();await g.goto('/archive?q='+encodeURIComponent('Импортный пост'));
  await expect(g.getByText('Импортный пост 1')).toHaveCount(0);
  await guest.close();
 }finally{await admin.close();}
});
