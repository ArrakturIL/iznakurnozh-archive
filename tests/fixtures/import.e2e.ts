import {test,expect} from '@playwright/test';
const origin='https://localhost:4322';
const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
const G='https://www.facebook.com/groups/e2e-import/posts/';
const line=(n:number,extra:Record<string,unknown>={})=>JSON.stringify({n,title:'Импортный пост '+n,author:'Тестовый автор',body:'Абзац '+n+'.\n\nВторой абзац.',source_url:G+(500+n)+'/',source_published_at:'2017-05-0'+n,rubric_slug:'history',media:'нет',complete:true,note:null,...extra});
test('import: rights gate, preview with duplicates and errors, posts created once and published at once',async({page,context,browser,browserName})=>{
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
  const nav=page.locator('.cabinet-nav__body .cabinet-nav__group');
  await expect(nav.filter({has:page.getByRole('heading',{name:'Моё дело'})}).getByRole('link',{name:'Импорт',exact:true})).toHaveCount(0);
  await nav.filter({has:page.getByRole('heading',{name:'Управление'})}).getByRole('link',{name:'Импорт',exact:true}).click();
  await expect(page).toHaveURL(/\/cabinet\/import$/);
  const commit=page.locator('[data-import-commit]');
  await expect(commit).toBeDisabled();
  await expect(page.getByRole('button',{name:'Проверить'})).toBeDisabled();
  await page.getByText('Вставить текст выгрузки вручную').click();
  const text=['Порция 1: посты 1–3','```json',line(1),line(2,{title:'',complete:false,media:'2 фото'}),line(3,{author:''}),line(1,{source_url:'https://m.facebook.com/groups/e2e-import/posts/501?ref=x'}),'```'].join('\n');
  await page.locator('[name=text]').fill(text);
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.locator('[data-import-summary]')).toHaveText('Будет создано: 2 · пропуск: 1 · ошибки: 1');
  await expect(page.locator('[data-action=create]')).toHaveCount(2);
  await expect(page.locator('[data-action=skip]')).toContainText('Повтор записи со строки 3');
  await expect(page.locator('[data-action=error]')).toContainText('Не указан автор');
  await expect(page.locator('[data-action=create]').nth(1)).toContainText('Текст неполный');
  await expect(page.locator('[data-import-ignored]')).toContainText('Порция 1');
  await page.locator('[name=text]').press('End');await page.locator('[name=text]').pressSequentially(' ');
  await expect(commit).toBeDisabled();
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(commit).toBeEnabled();
  await commit.click();
  await expect(page.locator('[data-import-commit-status]')).toHaveText('Выбери основание для публикации.');
  await page.getByText('Нужно уточнить права').click();
  await expect(commit).toHaveText('Отправить на проверку: 2 поста');
  await page.getByText('Есть разрешение автора / правообладателя').click();
  await expect(commit).toHaveText('Опубликовать: 2 поста');
  await commit.click();
  await expect(page.locator('[data-run-title]')).toHaveText('Импорт: 2 поста');
  await expect(page.locator('[data-run-posts] li')).toHaveCount(2);
  await expect(page.locator('[data-run-note]')).toHaveText('Опубликовано: 2.');
  await expect(page.locator('.import-term__post').first().locator('.import-term__state')).toHaveText('✓');
  await expect(page.locator('[data-run-now]')).toHaveText('› завершено');
  await expect(page.locator('[data-run-count]')).toHaveText('2/2');
  expect(await page.locator('[data-run-posts]').evaluate(e=>getComputedStyle(e).overflowY)).toBe('auto');
  await expect(page.locator('[data-import-submit-all]')).toHaveCount(0);
  for(const width of [375,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
  await page.locator('[data-run-posts] a').nth(1).click();
  await expect(page.locator('[data-imported-note]')).toHaveCount(0);
  await expect(page.locator('h1.account-title')).toHaveText('Абзац 2');
  await expect(page.getByText('импортировал материал из выгрузки')).toBeVisible();
  const again=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'preview',text}});
  expect((await again.json()).preview.counts).toEqual({create:0,update:0,skip:3,error:1});
  const stale=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'commit',text,rightsStatus:'permission',expectedCreate:2}});
  expect(stale.status()).toBe(409);

  await page.goto('/cabinet/import');
  await page.getByText('Вставить текст выгрузки вручную').click();
  await page.locator('[name=text]').fill([line(1),line(2,{title:'Исправленный заголовок',title_generated:true})].join('\n'));
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(page.locator('[data-import-summary]')).toHaveText('Будет создано: 0 · обновится: 1 · пропуск: 1 · ошибки: 0');
  await expect(page.locator('[data-action=update]')).toContainText('заголовок: «Абзац 2» → «Исправленный заголовок»');
  await expect(page.locator('[data-action=skip]')).toContainText('без изменений');
  await expect(page.locator('[data-import-rights]')).toBeHidden();
  await expect(page.locator('[data-import-commit]')).toHaveText('Обновить 1');
  await page.locator('[data-import-commit]').click();
  await expect(page.locator('[data-run-note]')).toHaveText('Обновлено: 1.');
  await expect(page.locator('.import-term__post .import-term__state')).toHaveText('обновлён ✓');
  const fixedPage=await (await page.context().newPage());
  await fixedPage.goto(await page.locator('[data-run-posts] a').getAttribute('href') ?? '/');
  await expect(fixedPage.locator('h1.post__title')).toHaveText('Исправленный заголовок');
  await fixedPage.close();
  await page.goto('/cabinet');
  await expect(page.getByText('Абзац 2',{exact:true})).toHaveCount(0);
  await page.goto('/cabinet/import');
  await expect(page.locator('[data-import-submit-all]')).toHaveCount(0);
  await page.goto('/cabinet/moderation');
  await expect(page.getByText('Абзац 2')).toHaveCount(0);
  const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
  const g=await guest.newPage();await g.goto('/archive?q='+encodeURIComponent('Импортный пост'));
  await expect(g.getByText('Импортный пост 1').first()).toBeVisible();
  await guest.close();
 }finally{await admin.close();}
});

import {deflateRawSync,crc32} from 'node:zlib';
function zip(entries:{name:string;data:Buffer}[]){
 const locals:Buffer[]=[],central:Buffer[]=[];let offset=0;
 for(const {name,data} of entries){
  const n=Buffer.from(name),body=deflateRawSync(data),crc=crc32(data);
  const l=Buffer.alloc(30);l.writeUInt32LE(0x04034b50,0);l.writeUInt16LE(20,4);l.writeUInt16LE(8,8);l.writeUInt32LE(crc,14);l.writeUInt32LE(body.length,18);l.writeUInt32LE(data.length,22);l.writeUInt16LE(n.length,26);
  const c=Buffer.alloc(46);c.writeUInt32LE(0x02014b50,0);c.writeUInt16LE(20,4);c.writeUInt16LE(20,6);c.writeUInt16LE(8,10);c.writeUInt32LE(crc,16);c.writeUInt32LE(body.length,20);c.writeUInt32LE(data.length,24);c.writeUInt16LE(n.length,28);c.writeUInt32LE(offset,42);
  locals.push(l,n,body);central.push(c,n);offset+=30+n.length+body.length;
 }
 const cd=Buffer.concat(central),e=Buffer.alloc(22);e.writeUInt32LE(0x06054b50,0);e.writeUInt16LE(entries.length,8);e.writeUInt16LE(entries.length,10);e.writeUInt32LE(cd.length,12);e.writeUInt32LE(offset,16);
 return Buffer.concat([...locals,cd,e]);
}
test('import: one pick of export + ZIP; photos matched in the check; new posts and earlier drafts are published with photos',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const png2=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANBAEB3i1mGwAAAABJRU5ErkJggg==','base64');
 const archive=zip([{name:'фото/701_1.png',data:png},{name:'701_2.png',data:png2},{name:'__MACOSX/._701_1.png',data:Buffer.from('x')},{name:'readme.txt',data:Buffer.from('x')},{name:'999_1.png',data:png},{name:'902_1.png',data:png2}]);
 const old=line(7,{rubric_slug:null,source_url:G+'701',images:[{file:'701_1.png',caption:'Подпись к фото'},{file:'701_2.jpg',caption:null},{file:'701_3.png',caption:null}]});
 const fresh=line(9,{source_url:G+'902'});
 // An earlier import left a draft without photos (as before imports went straight to review).
 const made=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'commit',text:old,rightsStatus:'permission',expectedCreate:1}});
 expect(made.status()).toBe(200);
 const href='/cabinet/articles/'+encodeURIComponent((await made.json()).created[0].id);
 await page.goto('/cabinet/import');
 await expect(page.locator('.import-pending')).toContainText('не опубликованные: 1');
 const exportFile={name:'muse.jsonl',mimeType:'application/json',buffer:Buffer.from(old+'\n'+fresh)};
 const zipFile={name:'photos.zip',mimeType:'application/zip',buffer:archive};
 await page.locator('[data-import-files]').setInputFiles([exportFile,zipFile]);
 await expect(page.locator('.import-file')).toHaveCount(2);
 await expect(page.locator('.import-file').nth(0)).toContainText('muse.jsonl');
 await expect(page.locator('.import-file').nth(1)).toContainText('4 фото');
 const check=page.getByRole('button',{name:'Проверить'});
 await expect(check).toBeEnabled();
 await check.click();
 const earlier=page.locator('[data-action=skip]'),created=page.locator('[data-action=create]');
 await expect(earlier.locator('.import-thumb img')).toHaveCount(2);
 await expect(earlier).toContainText('Фото уйдут в уже созданный черновик.');
 await expect(earlier).toContainText('Нет в ZIP: 701_3.png');
 await expect(earlier).not.toContainText('Приложи ZIP');
 await expect(created.locator('.import-thumb img')).toHaveCount(1);
 await expect(page.locator('[data-import-unmatched]')).toContainText('Фото без поста: 1');
 await expect(page.locator('[data-import-summary]')).toContainText('фото к загрузке: 3 из 4');
 const commit=page.locator('[data-import-commit]');
 await expect(commit).toHaveText('Опубликовать: 1 пост, 3 фото');
 await page.getByText('Есть разрешение автора / правообладателя').click();
 await commit.click();
 await expect(page.locator('[data-run-note]')).toHaveText('Фото: 3 из 3. Опубликовано: 2.',{timeout:30000});
 await expect(page.locator('[data-run-count]')).toHaveText('2/2');
 await expect(page.locator('[data-run-photos]')).toHaveText('фото 3/3');
 await expect(page.locator('.import-term__post')).toHaveCount(2);
 await expect(page.locator('.import-term__post').nth(0)).toContainText('Импортный пост 7✓');
 await expect(page.locator('.import-term__post').nth(1)).toContainText('Импортный пост 9✓');
 await expect(page.locator('.import-pending')).toHaveCount(0);
 await expect(page.locator('.import-file')).toHaveCount(0);
 for(const width of [375,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.goto(href);
 await expect(page.locator('.cabinet-prose figure, .cabinet-prose img').first()).toBeVisible();
 await expect(page.getByText('Подпись к фото').first()).toBeVisible();
 // Drafts left behind by an earlier import are published with one button.
 const left=await context.request.post('/api/admin/import',{headers:{origin},data:{mode:'commit',text:line(8,{source_url:G+'801'}),rightsStatus:'permission',expectedCreate:1}});
 expect(left.status()).toBe(200);
 await page.goto('/cabinet/import');
 await page.locator('[data-import-submit-all]').click();
 await expect(page.locator('[data-import-status]')).toHaveText('Опубликовано: 1.');
 await expect(page.locator('.import-pending')).toHaveCount(0);
});
test('import: one ZIP with the export and photos inside is enough',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(60000);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const post=line(4,{source_url:G+'804',images:[{file:'804_1.png',caption:null}]});
 await page.goto('/cabinet/import');
 const input=page.locator('[data-import-files]'),check=page.getByRole('button',{name:'Проверить'});
 // Two exports in one archive: nothing is guessed, the owner is told to keep one.
 await input.setInputFiles([{name:'two.zip',mimeType:'application/zip',buffer:zip([{name:'a.jsonl',data:Buffer.from(post)},{name:'b.json',data:Buffer.from(post)}])}]);
 await expect(page.locator('[data-import-status]')).toContainText('two.zip: в архиве несколько выгрузок (a.jsonl, b.json)');
 await expect(check).toBeDisabled();
 await expect(page.locator('.import-file')).toHaveCount(0);
 await input.setInputFiles([{name:'muse-export.zip',mimeType:'application/zip',buffer:zip([{name:'выгрузка/posts.jsonl',data:Buffer.from(post)},{name:'фото/804_1.png',data:png},{name:'readme.txt',data:Buffer.from('x')}])}]);
 await expect(page.locator('.import-file')).toHaveCount(1);
 await expect(page.locator('.import-file')).toContainText('выгрузка posts.jsonl (записей: 1) · 1 фото');
 await expect(page.locator('[data-import-status]')).toHaveText('Готово к проверке.');
 await check.click();
 await expect(page.locator('[data-action=create] .import-thumb img')).toHaveCount(1);
 await expect(page.locator('[data-import-summary]')).toContainText('фото к загрузке: 1 из 1');
 // Removing the archive takes its export away too.
 await page.locator('.import-file').getByRole('button',{name:'Убрать muse-export.zip'}).click();
 await expect(page.locator('.import-file')).toHaveCount(0);
 await expect(check).toBeDisabled();
});

test('published import replaces matched photos in place without editing the publication',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 await page.setViewportSize({width:375,height:820});
 const old=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGP4z8AAAAMBAQDJ/pLvAAAAAElFTkSuQmCC','base64');
 const fixed=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGNkYPjPwMDAxMDAwMDAAAALHwEDmIWXfgAAAABJRU5ErkJggg==','base64');
 const link=G+'9075';
 const uploaded=(image:Buffer,caption:string)=>({name:'corrected.zip',mimeType:'application/zip',buffer:zip([
  {name:'export.jsonl',data:Buffer.from(line(3,{title:'Публикация для замены фото',source_url:link,images:[{file:'9075_1.png',caption}]}))},
  {name:'9075_1.png',data:image},
 ])});
 const form=page.locator('[data-import-files]'),check=page.getByRole('button',{name:'Проверить'}),commit=page.locator('[data-import-commit]');
 await page.goto('/cabinet/import');
 await form.setInputFiles([uploaded(old,'Старое фото')]);
 await check.click();
 await page.getByText('Есть разрешение автора / правообладателя').click();
 await commit.click();
 await expect(page.locator('[data-run-now]')).toHaveText('› завершено');
 const path=await page.locator('[data-run-posts] a').first().getAttribute('href');
 const id=path?.split('/').at(-1);expect(id).toBeTruthy();
 const publicPage=await context.newPage();
 const publicUrl='/archive/p/'+id;
 await publicPage.goto(publicUrl);
 await expect(publicPage.locator('article figcaption').filter({hasText:'Старое фото'})).toBeVisible();
 const textBlocks=publicPage.locator('article .article-body__text');
 await expect(textBlocks.first()).toContainText('Абзац 3.');
 const originalText=await textBlocks.allTextContents();
 const oldUrl=await publicPage.locator('article figure img').first().getAttribute('src');
 expect(oldUrl).toBeTruthy();

 await page.goto('/cabinet/import');
 await form.setInputFiles([uploaded(Buffer.from('не фото'),'Битое фото')]);
 await check.click();
 await expect(page.locator('[data-action=update]')).toContainText('Фото заменятся');
 await expect(page.locator('[data-import-summary]')).toContainText('фото к загрузке: 1 из 1');
 await commit.click();
 await expect(page.locator('[data-run-errors]')).toContainText('Публикация для замены фото');
 await publicPage.reload();
 await expect(publicPage.locator('article figcaption').filter({hasText:'Старое фото'})).toBeVisible();

 await page.goto('/cabinet/import');
 await form.setInputFiles([uploaded(fixed,'Правильное фото')]);
 await check.click();
 await expect(page.locator('[data-import-rights]')).toBeHidden();
 await expect(commit).toHaveText('Заменить 1 фото');
 await commit.click();
 await expect(page.locator('[data-run-note]')).toContainText('Галереи проверены и обновлены: 1.');
 await publicPage.reload();
 await expect(publicPage.locator('h1.post__title')).toHaveText('Публикация для замены фото');
 expect(await textBlocks.allTextContents()).toEqual(originalText);
 await expect(publicPage.locator('article figure img')).toHaveCount(1);
 await expect(publicPage.locator('article figure img').first()).not.toHaveAttribute('src',oldUrl!);
 await expect(publicPage.locator('article figcaption').filter({hasText:'Правильное фото'})).toBeVisible();
 await expect(publicPage.locator('article figcaption').filter({hasText:'Старое фото'})).toHaveCount(0);
 await page.goto('/cabinet/import');
 await form.setInputFiles([uploaded(fixed,'Правильное фото')]);
 await check.click();
 await expect(page.locator('[data-import-summary]')).toContainText('фото к загрузке: 0 из 1');
 await expect(page.locator('[data-action=skip]')).toContainText('Такие же фото уже опубликованы');
 await expect(commit).toHaveText('Отправлять нечего');
 await expect(commit).toBeDisabled();
 await publicPage.close();
});
test('import: a post deleted for good is skipped and comes back only by its own button',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 const text=[line(7,{source_url:G+'577',body:'Удаляемый текст 7.'}),line(8,{source_url:G+'578',body:'Удаляемый текст 8.'})].join('\n');
 const api=(data:Record<string,unknown>)=>context.request.post('/api/admin/import',{headers:{origin},data});
 const purge=async(id:string)=>{const r=await context.request.post('/api/admin/articles/'+id+'/purge',{headers:{origin},data:{version:1,confirmation:'УДАЛИТЬ',reason:'Не научная статья'}});expect(r.status()).toBe(200);};
 const made=await (await api({mode:'commit',text,rightsStatus:'permission',expectedCreate:2})).json();
 for(const a of made.created)await purge(a.id);

 await page.setViewportSize({width:375,height:900});
 await page.goto('/cabinet/import');
 await page.getByText('Вставить текст выгрузки вручную').click();
 await page.locator('[name=text]').fill(text);
 await page.getByRole('button',{name:'Проверить'}).click();
 const summary=page.locator('[data-import-summary]'),commit=page.locator('[data-import-commit]');
 expect((await page.locator('#import-summary-heading').boundingBox())!.height).toBeLessThan(2);
 await expect(summary).toHaveText('Будет создано: 0 · пропуск: 2 · ошибки: 0');
 await expect(page.locator('[data-action=skip]').first()).toContainText('Этот пост удалён навсегда');
 await expect(page.locator('[data-action=skip]').first()).toContainText('Причина: Не научная статья');
 await expect(commit).toBeDisabled();
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 if(process.env.IMPORT_SHOT)await page.locator('[data-import-result]').screenshot({path:process.env.IMPORT_SHOT});

 await page.getByRole('button',{name:'Вернуть пост: Импортный пост 7'}).click();
 await expect(summary).toHaveText('Будет создано: 1 · пропуск: 1 · ошибки: 0');
 const undo=page.getByRole('button',{name:'Не возвращать: Импортный пост 7'});
 await expect(undo).toBeFocused();
 await undo.click();
 await expect(summary).toHaveText('Будет создано: 0 · пропуск: 2 · ошибки: 0');
 await page.getByRole('button',{name:'Вернуть пост: Импортный пост 8'}).click();
 await expect(commit).toBeEnabled();
 await page.getByText('Есть разрешение автора / правообладателя').click();
 await commit.click();
 await expect(page.locator('[data-run-note]')).toHaveText('Опубликовано: 1.');
 const again=await (await api({mode:'preview',text})).json();
 expect(again.preview.rows.map((r:{purged:string|null})=>r.purged)).toEqual(['kept',null]);
 const back=again.preview.rows[1].duplicate.id as string;
 const version=Number(await (async()=>{await page.goto('/cabinet/articles/'+back);return page.locator('form[data-dangerous] [name=version]').inputValue();})());
 expect((await context.request.post('/api/admin/articles/'+back+'/purge',{headers:{origin},data:{version,confirmation:'УДАЛИТЬ',reason:'Уборка после теста'}})).status()).toBe(200);
});
