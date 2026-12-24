import {test,expect,type Page,type Locator,type APIRequestContext} from '@playwright/test';
import {createClient} from '@libsql/client';
const origin='https://localhost:4322',headers={origin};
const cookie=(value:string)=>[{name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true}];
const fields=(title:string)=>({title,author:'Автор проверки',rubricSlug:'history',body:'Текст для проверки шагов.',rightsStatus:'own'});
async function shot(page:Page,target:Locator,name:string){
  const dir=process.env.REVIEW_FLOW_SHOTS;
  if(dir&&test.info().project.name==='chromium'){
    await page.evaluate(theme=>{document.documentElement.dataset.theme=theme;},process.env.REVIEW_FLOW_THEME??'light');
    await target.screenshot({path:dir+'/'+name+'.png'});
  }
}
async function submitted(req:APIRequestContext,title:string){
  const draft=(await (await req.post('/api/articles',{headers,data:fields(title)})).json()).article;
  return (await (await req.post('/api/articles/'+draft.id+'/submit',{headers,data:{version:draft.version}})).json()).article as {id:string;version:number};
}

// The database is shared with the later browsers, which expect the test author to have no drafts.
test.afterEach(async()=>{
  const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
  const own="(SELECT id FROM articles WHERE attributed_author_name='Автор проверки')";
  try{
    await db.batch(["DELETE FROM article_edit_media WHERE edit_id IN (SELECT id FROM article_edits WHERE article_id IN "+own+")",
      ...['article_edits','media_files','article_revisions','reviews','provenance','article_notice_reads'].map(table=>`DELETE FROM ${table} WHERE article_id IN ${own}`),
      'DELETE FROM articles WHERE id IN '+own],'write');
  }finally{db.close();}
});

test('the owner publishes a new text and then its edit with one button each',async({page,context})=>{
  test.setTimeout(90000);
  await context.addCookies(cookie(process.env.PRESENCE_TEST_OWNER_SESSION!));
  await page.setViewportSize({width:392,height:900});
  await page.goto('/cabinet/new');
  const publish=page.locator('[data-submit-article]'),rights=page.locator('input[name=rightsConfirmed]'),status=page.locator('[data-article-status]');
  await expect(publish).toHaveText('Опубликовать');
  await expect(publish).toBeEnabled();
  await page.locator('#article-title').fill('Сразу в архив');
  await page.locator('#article-author').fill('Автор проверки');
  await page.locator('#rubric').selectOption('history');
  await page.locator('#article-rights input[value="own"]').check();
  await page.locator('#article-text').fill('Первый текст.');
  const image=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=c.height=64;c.getContext('2d')!.fillRect(0,0,64,64);return c.toDataURL('image/webp').split(',')[1];});
  await page.locator('[data-media-upload]').setInputFiles({name:'photo.webp',mimeType:'image/webp',buffer:Buffer.from(image,'base64')});
  await expect(page.locator('[data-media-pending]')).toHaveCount(1);
  await publish.click();
  await expect(status).toHaveText('Подтверди, что права на публикацию проверены.');
  await rights.check();
  await publish.click();
  await expect(page).toHaveURL(/\/archive\/p\//);
  await expect(page.locator('h1')).toHaveText('Сразу в архив');
  await expect(page.locator('a[data-figure]')).toHaveCount(1);
  const id=page.url().split('/').pop()!;

  await page.goto('/cabinet/articles/'+id);
  await page.locator('[data-edit-action="open"]').click();
  await expect(page).toHaveURL(/\/cabinet\/new\?id=/);
  await expect(publish).toHaveText('Опубликовать правку');
  await expect(rights).toBeHidden();
  // The confirmation comes back only while the author, the source or the basis differs.
  const author=page.locator('#article-author');
  await author.fill('Другой автор');await expect(rights).toBeVisible();
  await author.fill('Автор проверки');await expect(rights).toBeHidden();
  await page.locator('#article-title').fill('Исправлено за один шаг');
  await shot(page,page.locator('.account-shell'),'editor');
  await publish.click();
  await expect(page).toHaveURL(new RegExp('/archive/p/'+id));
  await expect(page.locator('h1')).toHaveText('Исправлено за один шаг');
  expect(await (await page.request.get('/cabinet/moderation')).text()).not.toContain('Исправлено за один шаг');
});

test('a failed publication keeps the text and lets the owner try again',async({page,context})=>{
  await context.addCookies(cookie(process.env.PRESENCE_TEST_OWNER_SESSION!));
  const draft=(await (await page.request.post('/api/articles',{headers,data:{...fields('Без рубрики'),rubricSlug:null}})).json()).article;
  await page.goto('/cabinet/new?id='+draft.id);
  const publish=page.locator('[data-submit-article]'),text=page.locator('#article-text');
  await text.fill('Дописанный текст.');
  await page.locator('input[name=rightsConfirmed]').check();
  await publish.click();
  await expect(page.locator('[data-article-status]')).toContainText('рубрику');
  await expect(publish).toBeEnabled();
  await page.locator('#rubric').selectOption('history');
  await publish.click();
  await expect(page).toHaveURL(/\/archive\/p\//);
  await expect(page.locator('.case')).toContainText('Дописанный текст.');
});

test('only the owner has the button: others go through the queue',async({browser})=>{
  for(const session of [process.env.STAMP_TEST_SESSION!,process.env.PAGE_TEST_MOD_SESSION!,process.env.MEDIA_TEST_STAFF_SESSION!]){
    const own=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
    try{
      await own.addCookies(cookie(session));
      const draft=(await (await own.request.post('/api/articles',{headers,data:fields('Через очередь')})).json()).article;
      const page=await own.newPage();await page.goto('/cabinet/new?id='+draft.id);
      await expect(page.locator('[data-submit-article]')).toHaveText('Отправить на проверку');
      await expect(page.locator('input[name=rightsConfirmed]')).toHaveCount(0);
      expect((await own.request.post('/api/articles/'+draft.id+'/publish',{headers,data:{version:draft.version,rightsConfirmed:true}})).status()).toBe(403);
    }finally{await own.close();}
  }
});

test('review: opening changes nothing, the first input locks the text, approval needs no comment',async({page,context,browser})=>{
  const author=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
  try{
    await author.addCookies(cookie(process.env.STAMP_TEST_SESSION!));
    await context.addCookies(cookie(process.env.MEDIA_TEST_STAFF_SESSION!));
    let article=await submitted(author.request,'Чужой материал');
    const withdraw=(version:number)=>author.request.post('/api/articles/'+article.id+'/edit',{headers,data:{action:'withdrawArticle',version}});
    await page.setViewportSize({width:392,height:900});
    await page.goto('/cabinet/moderation?item='+article.id);
    const form=page.locator('[data-review-form]'),reason=form.locator('textarea[name=reason]');
    await expect(form.getByRole('button')).toHaveText(['Опубликовать','Вернуть на правки','Отклонить']);
    await shot(page,page.locator('.cabinet-master-detail__detail'),'review');
    // The author may still take back a text that was only opened.
    expect((await withdraw(article.version)).status()).toBe(200);
    // The reviewer learns about it instead of deciding on a text that is gone.
    await reason.fill('Ч');
    await expect(form.locator('[data-review-status]')).toContainText('Обнови страницу');

    article=await submitted(author.request,'Чужой материал ещё раз');
    await page.goto('/cabinet/moderation?item='+article.id);
    const taken=page.waitForResponse(r=>r.url().endsWith('/decision')&&r.request().postDataJSON().action==='take');
    await reason.fill('Чт');
    expect((await taken).status()).toBe(200);
    expect((await withdraw(article.version+1)).status()).toBe(409);
    await form.getByRole('button',{name:'Вернуть на правки'}).click();
    await expect(form.locator('[data-review-status]')).toContainText('Напиши автору причину');
    await expect(page).toHaveURL(/item=/);
    await reason.fill('');
    await form.locator('input[name=rightsConfirmed]').check();
    await form.getByRole('button',{name:'Опубликовать'}).click();
    await expect(page).toHaveURL(/done=approved/);
    expect((await author.request.get('/archive/p/'+article.id)).status()).toBe(200);
  }finally{await author.close();}
});

test('a decision made right after the first input waits for the lock',async({page,context,browser})=>{
  const author=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
  try{
    await author.addCookies(cookie(process.env.STAMP_TEST_SESSION!));
    await context.addCookies(cookie(process.env.MEDIA_TEST_STAFF_SESSION!));
    const article=await submitted(author.request,'Быстрое решение');
    await page.route('**/decision',async route=>{
      if(route.request().postDataJSON().action==='take')await new Promise(done=>setTimeout(done,700));
      await route.continue();
    });
    await page.goto('/cabinet/moderation?item='+article.id);
    await page.locator('input[name=rightsConfirmed]').check();
    await page.locator('[data-review-form]').getByRole('button',{name:'Опубликовать'}).click();
    await expect(page).toHaveURL(/done=approved/);
  }finally{await author.close();}
});
