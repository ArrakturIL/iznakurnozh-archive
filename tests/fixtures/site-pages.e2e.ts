import {test,expect,type Page,type Locator} from '@playwright/test';
async function capture(target:Page|Locator,path:string){
 for(const quality of [65,45,30,15]){
  const bytes=await target.screenshot({path,quality,scale:'css'});
  if(bytes.length<=300000)return;
 }
 throw Error('Screenshot exceeds 300 KB');
}
test('site page permissions, live preview, save, conflict, revert, original public text',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 const origin='https://localhost:4322',api='/api/pages/about';
 const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 const moderator=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 await moderator.addCookies([auth(process.env.PAGE_TEST_MOD_SESSION!)]);
 await context.addCookies([auth(process.env.MEDIA_TEST_STAFF_SESSION!)]);
 try{
  const g=await guest.newPage();await g.goto('/about');
  const original=await g.locator('[data-about-body]').innerText();
  await expect(g.locator('.clause')).toHaveCount(4);
  await expect(g.getByRole('link',{name:'Править',exact:true})).toHaveCount(0);
  const m=await moderator.newPage();await m.goto('/about');
  await expect(m.getByRole('link',{name:'Править',exact:true})).toHaveCount(0);
  expect((await m.goto('/cabinet/pages/about'))?.status()).toBe(403);
  expect((await moderator.request.post(api,{headers:{origin},data:{version:1,title:'No',body:'No'}})).status()).toBe(403);
  await page.goto('/about');await page.getByRole('link',{name:'Править',exact:true}).click();
  await expect(page).toHaveURL(/\/cabinet\/pages\/about$/);
  await expect(page.locator('[data-page-editor]')).toHaveAttribute('data-version','1');
  const originalTitle=await page.locator('[name=title]').inputValue(),originalBody=await page.locator('[name=body]').inputValue();
  await page.locator('[name=title]').fill('Проверка страницы');
  await page.locator('[name=body]').fill('## Раздел\n\n**Жирный** и *курсив*\n\n- пункт\n\n<script>alert(1)</script> [опасно](javascript:alert)');
  await expect(page.locator('[data-page-preview] strong')).toHaveText('Жирный');
  await expect(page.locator('[data-page-preview] script')).toHaveCount(0);
  await expect(page.locator('[data-page-preview] a')).toHaveCount(0);
  await page.getByRole('button',{name:'Сохранить страницу'}).click();
  await expect(page.locator('[data-page-status]')).toHaveText('Сохранено · версия 2');
  await g.reload();await expect(g.locator('h1')).toHaveText('Проверка страницы');await expect(g.getByRole('heading',{name:'Заявление об изъятии текста',level:2})).toBeVisible();
  await expect(g.getByRole('region',{name:'Связь с нами'}).getByRole('link',{name:'Написать в редакцию'})).toHaveAttribute('href','/contact');
  const conflict=await page.request.post(api,{headers:{origin},data:{version:1,title:'Lost',body:'Lost'}});
  expect(conflict.status()).toBe(409);
  expect((await conflict.json()).error).toBe('Страницу уже изменили — обновите и повторите.');
  for(const width of [375,1280])for(const theme of ['light','dark']){
   await page.setViewportSize({width,height:900});
   await page.evaluate(value=>{localStorage.setItem('iznakurnozh-theme',value);document.documentElement.dataset.theme=value;},theme);
   await page.locator('[data-revision="1"] summary').click();
   await capture(page.locator('.page-editor-grid'),'test-results/screenshots/pages-editor-'+width+'-'+theme+'.jpg');
   await capture(page.locator('[data-page-history]'),'test-results/screenshots/pages-history-'+width+'-'+theme+'.jpg');
   await page.locator('[data-revision="1"] summary').click();
  }
  await page.locator('[data-revision="1"] summary').click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-revision="1"] [data-revert]').click();
  await expect(page.locator('[data-page-status]')).toHaveText('Сохранено · версия 3');
  await expect(page.locator('[data-page-history] details')).toHaveCount(3);
  await expect(page.locator('[name=title]')).toHaveValue(originalTitle);
  await expect(page.locator('[name=body]')).toHaveValue(originalBody);
  for(const width of [375,1280])for(const theme of ['light','dark']){
   await g.setViewportSize({width,height:900});await g.goto('/about');
   await g.evaluate(value=>{localStorage.setItem('iznakurnozh-theme',value);document.documentElement.dataset.theme=value;},theme);
   expect(await g.locator('[data-about-body]').innerText()).toBe(original);
   await capture(g.locator('main'),'test-results/screenshots/pages-after-'+width+'-'+theme+'.jpg');
  }
 }finally{await guest.close();await moderator.close();}
});

test('unsaved site page survives cancelled navigation and retries a broken response',async({page,context})=>{
 const origin='https://localhost:4322';
 await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:origin,secure:true,httpOnly:true}]);
 await page.goto('/about');
 await page.getByRole('link',{name:'Править',exact:true}).click();
 const title=page.locator('#page-title'),exit=page.locator('.account-crumbs a[href="/cabinet/pages"]');
 const save=page.getByRole('button',{name:'Сохранить страницу'}),status=page.locator('[data-page-status]');
 await expect(page.locator('[data-page-editor][data-bound=true]')).toHaveCount(1);
 await title.fill('Черновик страницы не должен исчезнуть');
 const deniedExit=page.waitForEvent('dialog',{timeout:3500}).then(async d=>{expect(d.type()).toBe('beforeunload');await d.dismiss();});
 await Promise.all([deniedExit,exit.click({noWaitAfter:true})]);
 await expect(page).toHaveURL(/\/cabinet\/pages\/about$/);
 await expect(title).toHaveValue('Черновик страницы не должен исчезнуть');
 const deniedBack=page.waitForEvent('dialog',{timeout:3500}).then(async d=>{expect(d.type()).toBe('beforeunload');await d.dismiss();});
 await Promise.all([deniedBack,page.evaluate(()=>history.back())]);
 await expect(page).toHaveURL(/\/cabinet\/pages\/about$/);
 await expect(title).toHaveValue('Черновик страницы не должен исчезнуть');
 await page.route('**/api/pages/about',async route=>{await route.fulfill({status:502,contentType:'text/html',body:'<h1>Bad Gateway</h1>'});},{times:1});
 await save.click();
 await expect(status).toHaveText('Сервер прислал неожиданный ответ. Текст остался в редакторе. Повтори сохранение.');
 await expect(title).toHaveValue('Черновик страницы не должен исчезнуть');
 await expect(title).toBeEditable();
 await save.click();
 await expect(status).toContainText('Сохранено · версия');
 await exit.click();
 await expect(page).toHaveURL(/\/cabinet\/pages$/);
});

test('home «О проекте» block is edited from the cabinet and reverts to the built-in text',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');
 const origin='https://localhost:4322';
 await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:origin,secure:true,httpOnly:true}]);
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 try{
  const g=await guest.newPage();await g.goto('/');
  const block=g.locator('[data-home-about]');
  const original=await block.innerText();
  expect(original).toContain('Архив общедоступных авторских публикаций');
  await expect(g.getByRole('link',{name:'Править блок →'})).toHaveCount(0);
  await expect(g.getByRole('link',{name:'Как убрать свой текст →'})).toBeVisible();
  await page.goto('/cabinet/pages');
  const row=page.locator('.editable-page').filter({has:page.getByRole('heading',{name:'Главная: блок «О проекте»'})});
  await expect(row).toContainText('Короткий текст на главной странице');
  for(const width of [375,1280]){
   await page.setViewportSize({width,height:900});
   expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
   const [btn,main]=await Promise.all([row.getByRole('link',{name:'Редактировать'}).boundingBox(),row.locator('.editable-page__main').boundingBox()]);
   if(width===375)expect(btn!.y).toBeGreaterThanOrEqual(main!.y+main!.height-1);else expect(btn!.x).toBeGreaterThan(main!.x+main!.width-1);
  }
  expect(await page.locator('.editable-pages').evaluate(el=>getComputedStyle(el).listStyleType)).toBe('none');
  await expect(row.getByRole('link',{name:'Редактировать'})).toHaveAttribute('href','/cabinet/pages/home-about');
  await page.goto('/');
  await page.getByRole('link',{name:'Править блок →'}).click();
  await expect(page).toHaveURL(/\/cabinet\/pages\/home-about$/);
  await expect(page.locator('[data-page-editor]')).toHaveAttribute('data-version','1');
  await expect(page.locator('[data-revision="1"] summary')).toContainText('Исходный текст');
  await page.locator('[name=body]').fill('Новый текст **на главной**.\n\nВторой абзац со [ссылкой](https://example.org).');
  await page.getByRole('button',{name:'Сохранить страницу'}).click();
  await expect(page.locator('[data-page-status]')).toHaveText('Сохранено · версия 2');
  await g.reload();
  await expect(block.locator('strong')).toHaveText('на главной');
  await expect(block.locator('p')).toHaveCount(2);
  await expect(block.getByRole('link',{name:'ссылкой'})).toHaveAttribute('href','https://example.org/');
  await g.goto('/about');await expect(g.locator('[data-about-body]')).not.toContainText('на главной');
  await page.locator('[data-revision="1"] summary').click();
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-revision="1"] [data-revert]').click();
  await expect(page.locator('[data-page-status]')).toHaveText('Сохранено · версия 3');
  await g.goto('/');await expect(block).toHaveText(original);
 }finally{await guest.close();}
});

for(const [name,path,field,session] of [
 ['site page','/cabinet/pages/about','#page-title','MEDIA_TEST_STAFF_SESSION'],
 ['article','/cabinet/new','#article-title','STAMP_TEST_SESSION'],
] as const)test('text typed before the editor script loads still counts as unsaved: '+name,async({page,context})=>{
 const origin='https://localhost:4322';
 await context.addCookies([{name:'__Host-izna_session',value:process.env[session]!,url:origin,secure:true,httpOnly:true}]);
 let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
 await page.route('**/src/lib/editor-client.ts*',async route=>{await held;await route.continue();});
 await page.goto(path,{waitUntil:'commit'});
 await page.locator(field).fill('Набрано до загрузки скрипта');
 release();
 await expect(page.locator('[data-bound=true][data-page-editor],[data-article-ready=true]')).toHaveCount(1);
 if(name==='article')await expect(page.locator('[data-article-status]')).toHaveText('Есть несохранённые изменения');
 const left=page.waitForEvent('dialog',{timeout:3500}).then(async d=>{expect(d.type()).toBe('beforeunload');await d.dismiss();});
 await Promise.all([left,page.locator('.account-crumbs a').first().click({noWaitAfter:true})]);
 await expect(page.locator(field)).toHaveValue('Набрано до загрузки скрипта');
});
