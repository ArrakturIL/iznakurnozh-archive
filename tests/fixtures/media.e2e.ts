import {test,expect,type Page,type Locator} from '@playwright/test';
import {MEDIA_MAX_BYTES} from '../../src/lib/media';
async function capture(target:Page|Locator,path:string){
  for(const quality of [65,45,30,15]){
    const bytes=await target.screenshot({path,quality,scale:'css'});
    if(bytes.length<=300_000)return;
  }
  throw new Error('Screenshot exceeds 300 KB');
}
test('editor compresses JPEG, uploads, inserts two figures and publishes through staff',async({page,context,browser,browserName})=>{
  test.skip(browserName!=='chromium'||process.env.STAMP_BASELINE==='1');
  test.setTimeout(120000);
  const origin='https://localhost:4322';
  await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
  await page.setViewportSize({width:375,height:900});
  await page.goto('/cabinet/new');
  // Layout: card fields above the text, illustrations right under the text, save buttons last.
  const top=async(sel:string)=>(await page.locator(sel).boundingBox())!.y;
  expect(await top('#article-author')).toBeLessThan(await top('#article-text'));
  expect(await top('#article-rights')).toBeLessThan(await top('#article-text'));
  expect(await top('[data-media-panel]')).toBeGreaterThan(await top('#article-text'));
  expect(await top('[data-save-draft]')).toBeGreaterThan(await top('[data-media-panel]'));
  const jpeg=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=3000;c.height=2000;const ctx=c.getContext('2d')!;
    ctx.fillStyle='#445566';ctx.fillRect(0,0,c.width,c.height);
    ctx.fillStyle='#e9b775';ctx.fillRect(300,250,1900,1100);
    ctx.fillStyle='#203a55';ctx.font='240px serif';ctx.fillText('ARCHIVE',450,950);
    const first=c.toDataURL('image/jpeg',.92).split(',')[1];
    ctx.fillStyle='#f3ecdd';ctx.fillRect(500,500,1300,600);
    return [first,c.toDataURL('image/jpeg',.92).split(',')[1]];
  });
  // Photos first, on an empty form: they stay in the browser and go into the text right away.
  let api='';
  page.on('response',r=>{if(/\/api\/articles\/[^/]+\/media$/.test(r.url())&&r.request().method()==='POST'){api=new URL(r.url()).pathname;expect(r.status()).toBe(201);}});
  await page.locator('[data-media-upload]').setInputFiles(jpeg.map((base64,i)=>({name:'archive-'+i+'.jpg',mimeType:'image/jpeg',buffer:Buffer.from(base64,'base64')})));
  await expect(page.locator('[data-media-pending]')).toHaveCount(2);
  await expect(page.locator('[data-media-status]')).toContainText('вместе с черновиком');
  await expect(page.locator('#article-text')).toHaveValue('[[рис. 1]]\n[[рис. 2]]\n');
  await expect(page.locator('[data-media-marker]')).toHaveText(['рис. 1','рис. 2']);
  expect(api).toBe('');
  await page.locator('[data-media-id]').first().locator('.media-tile__open').click();
  await page.locator('[data-media-caption]').fill('Подпись 1');
  await page.locator('[data-media-caption]').press('Enter');
  await expect(page.locator('[data-media-saved]')).toHaveText('Запомнено, уйдёт с черновиком');
  await expect(page.locator('#article-text')).toHaveValue(/\[\[рис\. 1 — Подпись 1\]\]/);
  await expect(page.locator('[data-media-marker]').first()).toHaveText('рис. 1');
  await page.locator('[data-media-caption]').fill('');
  await page.locator('[data-media-caption]').press('Enter');
  await expect(page.locator('#article-text')).toHaveValue('[[рис. 1]]\n[[рис. 2]]\n');
  await page.locator('[data-media-caption]').fill('Подпись 1');
  await page.locator('[data-media-caption]').press('Enter');
  // A draft still needs its card: the save button names every missing field at once.
  await page.locator('[data-save-draft]').click();
  await expect(page.locator('[data-article-status]')).toHaveText('Для черновика не хватает: заголовок, автор, основание для публикации.');
  expect(new URL(page.url()).searchParams.get('id')).toBeNull();
  await page.locator('#article-title').fill('Иллюстрации тестового архива');
  await page.locator('#article-author').fill('Автор теста');
  await page.locator('#rubric').selectOption('history');
  await page.locator('#article-rights input[value="own"]').check();
  await page.locator('#article-text').fill('Первый абзац.\n[[рис. 1]]\n[[рис. 2]]\nВторой абзац.');
  // Hold the first upload response to prove submission cannot race the batch.
  let release!:()=>void;
  const held=new Promise<void>(resolve=>{release=resolve;});
  let intercepted=false;
  await page.route('**/api/articles/*/media',async route=>{
    if(route.request().method()==='POST'&&!intercepted){intercepted=true;await held;}
    await route.continue();
  });
  await page.locator('[data-save-draft]').click();
  try{
    await expect.poll(()=>intercepted).toBe(true);
    await expect(page.locator('[data-media-progress]')).toBeVisible();
    await expect(page.locator('[data-submit-article]')).toBeDisabled();
  }finally{release();}
  await expect(page.locator('[data-media-status]')).toHaveText('Иллюстрации сохранены вместе с черновиком.');
  await expect(page.locator('[data-media-progress]')).toBeHidden();
  await expect(page.locator('[data-submit-article]')).toBeEnabled();
  await expect(page.locator('[data-media-pending]')).toHaveCount(0);
  await expect(page.locator('[data-media-id]')).toHaveCount(2);
  await expect(page.locator('#article-text')).toHaveValue('Первый абзац.\n[[рис. 1 — Подпись 1]]\n[[рис. 2]]\nВторой абзац.');
  await expect(page.locator('[data-article-status]')).toContainText('Сохранено');
  const id=new URL(page.url()).searchParams.get('id')!;
  expect(id).toBeTruthy();
  expect(api).toBe('/api/articles/'+id+'/media');
  // Stored image: caption saves itself on the server.
  await page.locator('[data-media-id]').nth(1).locator('.media-tile__open').click();
  const patched=page.waitForResponse(r=>r.request().method()==='PATCH');
  await page.locator('[data-media-caption]').fill('Подпись 2');
  await page.locator('[data-media-caption]').press('Enter');
  expect((await patched).status()).toBe(200);
  await expect(page.locator('[data-media-saved]')).toHaveText('Сохранено');
  await expect(page.locator('.media-tile__caption')).toContainText(['Подпись 1','Подпись 2']);
  await expect(page.locator('#article-text')).toHaveValue(/\[\[рис\. 2 — Подпись 2\]\]/);
  await expect(page.locator('[data-media-marker]').nth(1)).toHaveText('рис. 2');
  await page.locator('[data-media-caption]').fill('');
  await page.locator('[data-media-caption]').press('Enter');
  await expect(page.locator('#article-text')).toHaveValue(/\[\[рис\. 2\]\]/);
  await expect(page.locator('[data-media-marker]').nth(1)).toHaveText('рис. 2');
  await page.locator('[data-media-caption]').fill('Подпись 2');
  await page.locator('[data-media-caption]').press('Enter');
  await expect(page.locator('#article-text')).toHaveValue(/\[\[рис\. 2 — Подпись 2\]\]/);
  // Removing the marks from the text offers «insert» again.
  await page.locator('#article-text').fill('Первый абзац.\nВторой абзац.');
  await expect(page.locator('[data-media-marker]').first()).toHaveText('рис. 1 · не в тексте');
  const text=page.locator('#article-text');
  await text.press('Control+Home');
  await text.press('End');
  for(const i of [0,1]){
    await page.locator('[data-media-id]').nth(i).locator('.media-tile__open').click();
    await page.locator('[data-media-insert]').click();
    await expect(text).toHaveValue([
      'Первый абзац.',
      '[[рис. 1 — Подпись 1]]',
      ...(i===1?['[[рис. 2 — Подпись 2]]']:[]),
      'Второй абзац.',
    ].join('\n'));
  }
  await expect(page.locator('[data-media-marker]')).toHaveText(['рис. 1','рис. 2']);
  expect((await page.request.get('/api/articles/'+id)).status()).toBe(200);
  const list=await page.request.get(api);expect(list.status()).toBe(200);
  const {items}=await list.json();expect(items).toHaveLength(2);
  for(const item of items){expect(item.width).toBeLessThanOrEqual(1600);expect(item.height).toBeLessThanOrEqual(1600);expect(item.bytes).toBeLessThanOrEqual(MEDIA_MAX_BYTES);expect(item.data).toBeUndefined();}
  const guest=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
  const staff=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
  await staff.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:origin,secure:true,httpOnly:true}]);
  const imageUrl='/media/'+items[0].sha256+'.webp';
  try{
    expect((await guest.request.get(imageUrl)).status()).toBe(404);
    expect((await page.request.get(imageUrl)).headers()['cache-control']).toBe('private, no-store');
    expect((await staff.request.get(imageUrl)).status()).toBe(200);
    expect((await staff.request.post(api,{headers:{origin,'content-type':'image/webp'},data:Buffer.from('bad')})).status()).toBe(404);
    expect((await page.request.post(api,{headers:{origin,'content-type':'image/webp'},data:Buffer.from('not-webp')})).status()).toBe(400);
    expect((await page.request.post(api,{headers:{origin,'content-type':'image/webp'},data:Buffer.alloc(MEDIA_MAX_BYTES+1)})).status()).toBe(413);
    for(const width of [375,1280])for(const theme of ['light','dark']){
      await page.setViewportSize({width,height:900});
      await page.evaluate(value=>{localStorage.setItem('iznakurnozh-theme',value);document.documentElement.dataset.theme=value;},theme);
      await capture(page.locator('[data-media-panel]'),'test-results/screenshots/media-editor-'+width+'-'+theme+'.jpg');
    }
    await page.locator('[data-save-draft]').click();
    await expect(page.locator('[data-submit-article]')).toBeEnabled();
    await page.locator('[data-submit-article]').click();
    await expect(page).toHaveURL(/\/cabinet\/?$/);
    const blocked=await page.request.post(api,{headers:{origin,'content-type':'image/webp'},data:Buffer.from('bad')});expect(blocked.status()).toBe(409);
    const staffPage=await staff.newPage();await staffPage.goto('/cabinet/moderation?item='+id);
    await expect(staffPage.locator('a[data-figure]')).toHaveCount(2);
    await staffPage.locator('textarea[name=reason]').fill('Права проверены в тестовой базе.');
    await staffPage.locator('input[name=rightsConfirmed]').check();
    await staffPage.getByRole('button',{name:'Опубликовать'}).click();
    await expect(staffPage).toHaveURL(/done=approved/);
    const publicPage=await guest.newPage();
    for(const width of [375,1280])for(const theme of ['light','dark']){
      await publicPage.setViewportSize({width,height:900});
      await publicPage.goto('/archive/p/'+id);
      await publicPage.evaluate(value=>{localStorage.setItem('iznakurnozh-theme',value);document.documentElement.dataset.theme=value;},theme);
      await expect(publicPage.locator('a[data-figure]')).toHaveCount(2);
      await expect(publicPage.locator('figure.article-figure figcaption')).toHaveText('Рис. 1–2 · 1 — Подпись 1; 2 — Подпись 2');
      await publicPage.locator('figure.article-figure').last().scrollIntoViewIfNeeded();
      await expect.poll(async()=>publicPage.locator('figure img').evaluateAll(imgs=>imgs.every(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
      await capture(publicPage.locator('article.case'),'test-results/screenshots/media-public-'+width+'-'+theme+'.jpg');
    }
    await publicPage.goto('/archive');
    const card=publicPage.locator('.post-card').filter({has:publicPage.locator('.post-card__photo')}).first();
    await expect(card.locator('.post-card__photo img')).toHaveAttribute('src',/^\/media\/[0-9a-f]{64}\.webp$/);
    await expect(card.locator('.post-card__photos')).toHaveText('2 фото');
    await expect.poll(async()=>card.locator('.post-card__photo img').evaluate(img=>(img as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
    await expect(publicPage.locator('.post-card__excerpt').filter({hasText:'[[рис'})).toHaveCount(0);
    const response=await guest.request.get(imageUrl);
    expect(response.status()).toBe(200);expect(response.headers()['cache-control']).toBe('public, max-age=3600');
    const article=(await (await page.request.get('/api/articles/'+id)).json()).article;
    expect((await staff.request.post('/api/moderation/'+id+'/decision',{headers:{origin},data:{version:article.version,action:'hidden',reason:'Тестовое изъятие иллюстраций'}})).status()).toBe(200);
    expect((await guest.request.get(imageUrl)).status()).toBe(404);
  }finally{await guest.close();await staff.close();}
});

test('media endpoint rejects dangling references, 21st file and rate overflow',async({page,context,browserName})=>{
  test.skip(browserName!=='chromium'||process.env.STAMP_BASELINE==='1');
  test.setTimeout(120000);
  const origin='https://localhost:4322';
  await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:origin,secure:true,httpOnly:true}]);
  await page.goto('/cabinet/new');
  const fields={title:'Проверка ограничений',author:'Тест',body:'Текст',rubricSlug:'history',rightsStatus:'own'};
  const request=page.request;
  let a=(await (await request.post('/api/articles',{headers:{origin},data:fields})).json()).article;
  const article='/api/articles/'+a.id,api=article+'/media';
  const upload=(data:Buffer)=>request.post(api,{headers:{origin,'content-type':'image/webp'},data});
  const images=await page.evaluate(()=>{
    const c=document.createElement('canvas');c.width=32;c.height=32;const ctx=c.getContext('2d')!;
    return Array.from({length:21},(_,i)=>{ctx.fillStyle='rgb('+i*11+',80,180)';ctx.fillRect(0,0,32,32);return c.toDataURL('image/webp',.95).split(',')[1];});
  });
  const first=Buffer.from(images[0],'base64');
  const created=await upload(first);expect(created.status(),await created.text()).toBe(201);
  const item=(await created.json()).item;
  const dupe=await upload(first);expect(dupe.status()).toBe(200);expect((await dupe.json()).item.id).toBe(item.id);
  for(const [body,error] of [['Текст\n[[рис:missing]]','недоступную иллюстрацию']]){
    const r=await request.patch(article,{headers:{origin},data:{...fields,body,version:a.version}});expect(r.status()).toBe(200);a=(await r.json()).article;
    const submit=await request.post(article+'/submit',{headers:{origin},data:{version:a.version}});
    expect(submit.status()).toBe(400);expect((await submit.json()).error).toContain(error);
  }
  for(const image of images.slice(1,20))expect((await upload(Buffer.from(image,'base64'))).status()).toBe(201);
  expect((await upload(Buffer.from(images[20],'base64'))).status()).toBe(409);
  // 22 attempts above, 8 more successful dedup requests, then the 31st is throttled.
  for(let i=0;i<8;i++)expect((await upload(first)).status()).toBe(200);
  const limited=await upload(first);expect(limited.status()).toBe(429);expect(Number(limited.headers()['retry-after'])).toBeGreaterThan(0);
});

test.describe('author can always caption, save and submit',()=>{
  const origin='https://localhost:4322';
  test.beforeEach(async({page,context,browserName})=>{
    test.skip(browserName!=='chromium'||process.env.STAMP_BASELINE==='1');
    await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
    await page.goto('/cabinet/new');
    await page.locator('#article-title').fill('Черновик с картинкой');
    await page.locator('#article-author').fill('Автор теста');
    await page.locator('#rubric').selectOption('history');
    await page.locator('#article-rights input[value="own"]').check();
    await page.locator('#article-text').fill('Текст.');
    const png=Buffer.from(await page.evaluate(()=>{const c=document.createElement('canvas');c.width=64;c.height=48;c.getContext('2d')!.fillRect(0,0,64,48);return c.toDataURL('image/png').split(',')[1];}),'base64');
    await page.locator('[data-media-upload]').setInputFiles({name:'a.png',mimeType:'image/png',buffer:png});
    await expect(page.locator('[data-media-pending]')).toHaveCount(1);
    await page.locator('[data-save-draft]').click();
    await expect(page.locator('[data-media-status]')).toHaveText('Иллюстрации сохранены вместе с черновиком.');
    await expect(page.locator('[data-submit-article]')).toBeEnabled();
  });

  // The database is shared with the later browsers, which expect the author to have no drafts.
  test.afterEach(async({browserName})=>{
    if(browserName!=='chromium'||process.env.STAMP_BASELINE==='1')return;
    const {createClient}=await import('@libsql/client');
    const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
    try{
      const own="(SELECT id FROM articles WHERE submitter_id='stamp-user' AND title IN ('Черновик с картинкой','Новый заголовок'))";
      await db.batch(['media_files','article_revisions','reviews','provenance'].map(table=>`DELETE FROM ${table} WHERE article_id IN ${own}`).concat(`DELETE FROM articles WHERE id IN ${own}`),'write');
    }finally{db.close();}
  });

  test('the middle of a picture opens its caption, not the delete question',async({page})=>{
    let asked=false;page.on('dialog',d=>{asked=true;void d.dismiss();});
    for(const width of [375,768,1280]){
      await page.setViewportSize({width,height:900});
      await page.locator('.media-tile__open').click();
      await expect(page.locator('[data-media-detail]')).toBeVisible();
      await page.locator('[data-media-close]').click();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)).toBeLessThanOrEqual(0);
    }
    expect(asked).toBe(false);
  });

  test('a file that did not open blocks submission only until the next save, and the page says so',async({page})=>{
    await page.locator('[data-media-upload]').setInputFiles({name:'bad.png',mimeType:'image/png',buffer:Buffer.from('not an image')});
    await expect(page.locator('[data-media-status]')).toContainText('bad.png');
    await expect(page.locator('[data-media-status]')).toContainText('Чтобы отправить материал без этого, сохрани черновик ещё раз.');
    await expect(page.locator('[data-submit-article]')).toBeDisabled();
    await page.locator('[data-save-draft]').click();
    await expect(page.locator('[data-submit-article]')).toBeEnabled();
    await expect(page.locator('[data-media-status]')).toHaveText('');
    await page.locator('[data-submit-article]').click();
    await expect(page).toHaveURL(origin+'/cabinet');
    await page.locator('.cabinet-table a',{hasText:'Черновик с картинкой'}).first().click();
    await expect(page.locator('h1')).toHaveText('Черновик с картинкой');
    await page.goto('/cabinet/new?id='+page.url().split('/').pop());
    await expect(page.locator('[data-article-status]')).toHaveText('Только просмотр');
  });

  test('a save pressed while pictures are loading is carried out afterwards',async({page})=>{
    let release!:()=>void;const held=new Promise<void>(resolve=>{release=resolve;});
    await page.route('**/api/articles/*/media',async route=>{await held;await route.continue();});
    await page.reload();
    await page.locator('#article-title').fill('Новый заголовок');
    await page.locator('[data-save-draft]').click();
    await expect(page.locator('[data-article-status]')).toHaveText('Сохраним, как только загрузятся иллюстрации…');
    release();
    await expect(page.locator('[data-article-status]')).toHaveText(/^Сохранено в /);
    await page.reload();
    await expect(page.locator('#article-title')).toHaveValue('Новый заголовок');
  });
});

test('profile address is checked by the browser with a valid pattern',async({page,context,browserName})=>{
  test.skip(browserName!=='chromium'||process.env.STAMP_BASELINE==='1');
  await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true}]);
  await page.goto('/cabinet/profile');
  const valid=(value:string)=>page.locator('#profile-slug').evaluate((el,v)=>{const input=el as HTMLInputElement;input.value=v;return input.checkValidity();},value);
  expect(await valid('Плохой адрес')).toBe(false);
  expect(await valid('-abc')).toBe(false);
  expect(await valid('good-address-2')).toBe(true);
});
