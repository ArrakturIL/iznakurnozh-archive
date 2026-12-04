import {test,expect,type Locator} from '@playwright/test';
const origin='https://localhost:4322';
async function capture(target:Locator,path:string){
 for(const quality of [65,45,30,15]){const bytes=await target.screenshot({path,quality,scale:'css'});if(bytes.length<=300000)return;}
 throw new Error('Screenshot exceeds 300 KB');
}
test('publish, edit privately, review differences and replace illustration',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
 const staff=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin}),guest=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
 await staff.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:origin,secure:true,httpOnly:true}]);
 const fields={title:'Публикация для правки',author:'Автор правки',rubricSlug:'history',body:'Исходный абзац.',rightsStatus:'own'};
 await page.goto('/cabinet/new');
 const imageData=await page.evaluate(()=>['#23518a','#894023','#2e8645'].map(color=>{const c=document.createElement('canvas');c.width=64;c.height=64;const ctx=c.getContext('2d')!;ctx.fillStyle=color;ctx.fillRect(0,0,64,64);return c.toDataURL('image/webp').split(',')[1];}));
 const req=page.request;let a=(await (await req.post('/api/articles',{headers:{origin},data:fields})).json()).article;
 const id=a.id,path='/api/articles/'+id,media=path+'/media';
 try{
  const images=[];
  for(const i of [0,1]){const r=await req.post(media,{headers:{origin,'Content-Type':'image/webp'},data:Buffer.from(imageData[i],'base64')});expect(r.status()).toBe(201);images.push((await r.json()).item);}
  a=(await (await req.patch(path,{headers:{origin},data:{...fields,body:'Исходный абзац.\n\n[[рис. 1]]\n[[рис. 2]]',version:a.version}})).json()).article;
  a=(await (await req.post(path+'/submit',{headers:{origin},data:{version:a.version}})).json()).article;
  const approved=await staff.request.post('/api/moderation/'+id+'/decision',{headers:{origin},data:{version:a.version,action:'approved',reason:'Права подтверждены.',rightsConfirmed:true}});expect(approved.status()).toBe(200);
  const pub=await guest.newPage();await pub.goto('/archive/p/'+id);
  const publishedAt=await pub.locator('.form__cell').filter({hasText:'В архиве с'}).locator('time').getAttribute('datetime');
  await expect(pub.locator('a[data-figure]')).toHaveCount(2);
  await page.goto('/cabinet?s=published');
  const row=page.locator('.cabinet-table tr').filter({has:page.locator('a[href="/cabinet/articles/'+id+'"]')});
  const action=row.locator('[data-edit-action="open"]');
  for(const width of [320,375,1280]){
   await page.setViewportSize({width,height:900});
   await expect(action).toBeVisible();
   const layout=await action.evaluate(el=>{
    const range=document.createRange();range.selectNodeContents(el);
    const textRects=Array.from(range.getClientRects()).filter(r=>r.width>0&&r.height>0);
    const cell=el.closest('td')!,wrap=el.closest('.cabinet-table__actions')!;
    const a=el.getBoundingClientRect(),w=wrap.getBoundingClientRect(),c=cell.getBoundingClientRect();
    return {lines:textRects.length,within:a.left>=w.left-1&&a.right<=w.right+1&&w.right<=c.right+1,font:getComputedStyle(el).textTransform};
   });
   expect(layout.lines).toBe(1);expect(layout.within).toBe(true);expect(layout.font).toBe('uppercase');await expect(action).toHaveClass(/ui-button--secondary/);
   if(width!==320)await capture(row,'test-results/screenshots/edit-cabinet-'+width+'.jpg');
  }
  await action.click();
  await expect(page).toHaveURL(/\/cabinet\/new\?id=/);
  await expect(page.getByText('Ты правишь опубликованный материал.',{exact:false})).toBeVisible();
  await expect(page.locator('[data-media-id]')).toHaveCount(2);
  await expect(page.locator('#article-text')).toHaveValue('Исходный абзац.\n\n[[рис. 1]]\n[[рис. 2]]');
  page.once('dialog',dialog=>dialog.accept());
  await page.locator('[data-media-id]').filter({has:page.locator('[data-media-marker]',{hasText:'рис. 1'})}).locator('.media-tile__delete').click();
  await expect(page.locator('[data-media-id]')).toHaveCount(1);
  await page.locator('[data-media-upload]').setInputFiles({name:'replacement.webp',mimeType:'image/webp',buffer:Buffer.from(imageData[2],'base64')});
  await expect(page.locator('[data-media-id]')).toHaveCount(2);
  await page.locator('#article-title').fill('Изменённая публикация');
  await page.locator('#article-text').fill('Новый абзац.\n\n[[рис. 2]]\n[[рис. 3]]');
  await page.locator('[data-save-draft]').click();
  await expect(page.locator('[data-submit-article]')).toBeEnabled();
  const editId=await page.locator('[data-article-editor]').getAttribute('data-edit-id');
  const updated=(await (await req.get(media,{headers:{'X-Article-Edit':editId!}})).json()).items;
  const replacement=updated.find((m:{seq:number})=>m.seq===3);
  expect(replacement).toBeTruthy();
  expect((await guest.request.get('/media/'+replacement.sha256+'.webp')).status()).toBe(404);
  await pub.reload();await expect(pub.locator('h1')).toHaveText(fields.title);await expect(pub.locator('a[data-figure]')).toHaveCount(2);
  expect((await guest.request.get('/media/'+images[0].sha256+'.webp')).status()).toBe(200);
  for(const width of [375,1280]){await page.setViewportSize({width,height:900});await capture(page.locator('.account-shell'),'test-results/screenshots/edit-editor-'+width+'.jpg');}
  await page.locator('[data-submit-article]').click();await expect(page).toHaveURL(/\/cabinet\/?$/);
  const review=await staff.newPage();await review.goto('/cabinet/moderation?item='+editId);
  await expect(review.locator('.edit-diff')).toBeVisible();
  await expect(review.locator('.edit-diff')).toContainText('Исходный абзац.');
  await expect(review.locator('.edit-diff')).toContainText('Новый абзац.');
  await expect(review.locator('.edit-diff')).toContainText('Удалена');
  await expect(review.locator('.edit-diff')).toContainText('Добавлена');
  for(const width of [375,1280]){await review.setViewportSize({width,height:900});await capture(review.locator('.edit-diff'),'test-results/screenshots/edit-diff-'+width+'.jpg');}
  await review.getByRole('button',{name:'Взять на проверку'}).click();
  await expect(review.getByRole('button',{name:'Взять на проверку'})).toHaveCount(0);
  await review.locator('textarea[name=reason]').fill('Изменения проверены, права подтверждены.');
  await review.locator('input[name=rightsConfirmed]').check();
  await review.getByRole('button',{name:'Одобрить правку'}).click();await expect(review).toHaveURL(/done=approved/);
  await pub.reload();await expect(pub.locator('h1')).toHaveText('Изменённая публикация');
  await expect(pub.locator('a[data-figure]')).toHaveCount(2);
  expect(await pub.locator('.form__cell').filter({hasText:'В архиве с'}).locator('time').getAttribute('datetime')).toBe(publishedAt);
  await expect(pub.locator('.form__cell').filter({hasText:'Изменено'}).locator('time')).toBeVisible();
  expect((await guest.request.get('/media/'+images[0].sha256+'.webp')).status()).toBe(404);
  expect((await guest.request.get('/media/'+replacement.sha256+'.webp')).status()).toBe(200);
  for(const width of [375,1280]){await pub.setViewportSize({width,height:900});await capture(pub.locator('article.case'),'test-results/screenshots/edit-public-'+width+'.jpg');}
 }finally{await staff.close();await guest.close();}
});

test('unsaved article survives site navigation and browser Back cancellation',async({page,context})=>{
 await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
 await page.goto('/cabinet');
 await page.getByRole('link',{name:'Новый материал',exact:true}).first().click();
 const title=page.locator('#article-title'),text=page.locator('#article-text');
 const exit=page.locator('.account-crumbs a[href="/cabinet"]');
 await title.fill('Проверка сохранения статьи');
 await page.locator('#article-author').fill('Локальный автор');
 await page.locator('#article-rights input[value="own"]').check();
 await text.fill('Текст первого сохранения.');
 const deniedExit=page.waitForEvent('dialog',{timeout:3500}).then(async d=>{expect(d.type()).toBe('beforeunload');await d.dismiss();});
 await Promise.all([deniedExit,exit.click({noWaitAfter:true})]);
 await expect(page).toHaveURL(/\/cabinet\/new$/);
 await expect(text).toHaveValue('Текст первого сохранения.');
 const deniedBack=page.waitForEvent('dialog',{timeout:3500}).then(async d=>{expect(d.type()).toBe('beforeunload');await d.dismiss();});
 await Promise.all([deniedBack,page.evaluate(()=>history.back())]);
 await expect(text).toHaveValue('Текст первого сохранения.');
});

test('unsaved article edits remain dirty after an older save and can be retried',async({page,context})=>{
 await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
 await page.goto('/cabinet/new');
 const text=page.locator('#article-text');
 const save=page.locator('[data-save-draft]'),submit=page.locator('[data-submit-article]');
 const status=page.locator('[data-article-status]'),exit=page.locator('.account-crumbs a[href="/cabinet"]');
 await page.locator('#article-title').fill('Проверка сохранения статьи');
 await page.locator('#article-author').fill('Локальный автор');
 await page.locator('#rubric').selectOption('history');
 await page.locator('#article-rights input[value="own"]').check();
 await text.fill('Текст первого сохранения.');
 let unblock!:()=>void;
 const blocked=new Promise<void>(r=>{unblock=r;});
 await page.route('**/api/articles',async route=>{
  if(route.request().method()==='POST'){await blocked;await route.continue();}
  else await route.continue();
 });
 try{
  await save.click();
  await expect(status).toHaveText('Сохранение черновика…');
  await expect(submit).toBeDisabled();
  await text.fill('Правка во время сохранения.');
 }finally{unblock();}
 await expect(page).toHaveURL(/\/cabinet\/new\?id=/);
 await expect(save).toBeEnabled();
 await expect(submit).toBeDisabled();
 await expect(status).toContainText('несохранённые изменения');
 await expect(text).toHaveValue('Правка во время сохранения.');
 const id=new URL(page.url()).searchParams.get('id');
 await page.route('**/api/articles/'+id,async route=>{await route.abort('failed');},{times:1});
 await save.click();
 await expect(status).toHaveText('Не удалось связаться с сервером. Текст остался в редакторе. Повтори сохранение.');
 await expect(text).toHaveValue('Правка во время сохранения.');
 await expect(submit).toBeDisabled();
 await save.click();
 await expect(status).toContainText('Сохранено в');
 await expect(submit).toBeEnabled();
 await exit.click();
 await expect(page).toHaveURL(/\/cabinet\/?$/);
 await page.goto('/cabinet/new?id='+id);
 await expect(text).toHaveValue('Правка во время сохранения.');
 await submit.click();
 await expect(page).toHaveURL(/\/cabinet\/?$/);
});
