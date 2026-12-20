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
  const nav=page.locator('.cabinet-nav__body .cabinet-nav__group');
  await expect(nav.filter({has:page.getByRole('heading',{name:'Моё дело'})}).getByRole('link',{name:'Импорт',exact:true})).toHaveCount(0);
  await nav.filter({has:page.getByRole('heading',{name:'Управление'})}).getByRole('link',{name:'Импорт',exact:true}).click();
  await expect(page).toHaveURL(/\/cabinet\/import$/);
  const commit=page.locator('[data-import-commit]');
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
  await page.locator('[name=text]').press('End');await page.locator('[name=text]').pressSequentially(' ');
  await expect(commit).toBeDisabled();
  await page.getByRole('button',{name:'Проверить'}).click();
  await expect(commit).toBeEnabled();
  await commit.click();
  await expect(page.locator('[data-import-commit-status]')).toHaveText('Выбери основание для публикации.');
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
  await page.goto('/cabinet');
  await expect(page.getByText('Абзац 2',{exact:true})).toHaveCount(0);
  await page.goto('/cabinet/import');
  await expect(page.locator('[data-import-drafts]')).toContainText('Абзац 2');
  await expect(page.locator('[data-import-drafts] .import-draft')).toHaveCount(2);
  const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
  const g=await guest.newPage();await g.goto('/archive?q='+encodeURIComponent('Импортный пост'));
  await expect(g.getByText('Импортный пост 1')).toHaveCount(0);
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
test('import photos from a ZIP: matched by post id, compressed, captioned, placed at the end; repeat adds nothing',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 await context.addCookies([auth(process.env.PRESENCE_TEST_OWNER_SESSION!)]);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
 const png2=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAIAAAD91JpzAAAAFklEQVR4nGP4z8DAwMDAxMDAwMDAAAANBAEB3i1mGwAAAABJRU5ErkJggg==','base64');
 const archive=zip([{name:'фото/701_1.png',data:png},{name:'701_2.png',data:png2},{name:'__MACOSX/._701_1.png',data:Buffer.from('x')},{name:'readme.txt',data:Buffer.from('x')},{name:'999_1.png',data:png}]);
 await page.goto('/cabinet/import');
 await page.locator('[name=text]').fill(line(7,{source_url:G+'701',images:[{file:'701_1.png',caption:'Подпись к фото'},{file:'701_2.jpg',caption:null},{file:'701_3.png',caption:null}]}));
 await page.locator('[data-import-photos]').setInputFiles({name:'photos.zip',mimeType:'application/zip',buffer:archive});
 await expect(page.locator('[data-import-photos-info]')).toContainText('Выбрано фото: 3');
 await expect(page.locator('[data-import-photos-info]')).toContainText('readme.txt: не картинка');
 await page.getByRole('button',{name:'Проверить'}).click();
 await expect(page.locator('[data-action=create]')).toContainText('Нет среди выбранных фото: 701_3.png');
 await expect(page.locator('[data-action=create]')).not.toContainText('701_2.jpg.');
 await page.getByText('Есть разрешение автора / правообладателя').click();
 await page.getByRole('button',{name:/^Создать( \d+)? черновик/}).click();
 await expect(page.locator('[data-import-photos-status]')).toHaveText('Фото загружено: 2, без пары: 1.',{timeout:30000});
 await expect(page.locator('[data-photo="999_1.png"]')).toContainText('Нет твоего материала');
 await page.locator('[data-import-created] a').first().click();
 await expect(page.locator('.cabinet-prose figure, .cabinet-prose img').first()).toBeVisible();
 await expect(page.getByText('Подпись к фото').first()).toBeVisible();
 await page.goto('/cabinet/import');
 await page.locator('[data-import-photos]').setInputFiles({name:'photos.zip',mimeType:'application/zip',buffer:archive});
 await page.getByRole('button',{name:'Привязать фото к черновикам'}).click();
 await expect(page.locator('[data-import-photos-status]')).toHaveText('Фото загружено: 2, без пары: 1.',{timeout:30000});
 await expect(page.locator('[data-photo="701_1.png"]')).toContainText('уже было, рис. 1');
});
