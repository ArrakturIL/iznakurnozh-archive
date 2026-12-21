import {test,expect,type Locator,type Page} from '@playwright/test';
import {crc32,deflateRawSync} from 'node:zlib';

const origin='https://localhost:4322';
const widths=[320,375,412,1280];
const source='https://www.facebook.com/groups/fixture/posts/990111';
const zipName='архив_с_фотографиями_и_очень_длинным_именем_для_проверки_переноса.zip';
const jsonName='выгрузка/публикации-с-фотографиями-и-длинным-именем-выгрузки-для-проверки-верстки.jsonl';
const pixel=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==','base64');
const owner=()=>({name:'__Host-izna_session',value:process.env.PRESENCE_TEST_OWNER_SESSION!,url:origin,secure:true,httpOnly:true});

function zip(entries:{name:string;data:Buffer}[]){
 const local:Buffer[]=[],central:Buffer[]=[];let offset=0;
 for(const {name,data} of entries){
  const filename=Buffer.from(name),packed=deflateRawSync(data),checksum=crc32(data);
  const head=Buffer.alloc(30);head.writeUInt32LE(0x04034b50,0);head.writeUInt16LE(20,4);head.writeUInt16LE(0x800,6);head.writeUInt16LE(8,8);head.writeUInt32LE(checksum,14);head.writeUInt32LE(packed.length,18);head.writeUInt32LE(data.length,22);head.writeUInt16LE(filename.length,26);
  const dir=Buffer.alloc(46);dir.writeUInt32LE(0x02014b50,0);dir.writeUInt16LE(20,4);dir.writeUInt16LE(20,6);dir.writeUInt16LE(0x800,8);dir.writeUInt16LE(8,10);dir.writeUInt32LE(checksum,16);dir.writeUInt32LE(packed.length,20);dir.writeUInt32LE(data.length,24);dir.writeUInt16LE(filename.length,28);dir.writeUInt32LE(offset,42);
  local.push(head,filename,packed);central.push(dir,filename);offset+=head.length+filename.length+packed.length;
 }
 const directory=Buffer.concat(central),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(entries.length,8);end.writeUInt16LE(entries.length,10);end.writeUInt32LE(directory.length,12);end.writeUInt32LE(offset,16);
 return Buffer.concat([...local,directory,end]);
}

function upload(count:number){
 const images=Array.from({length:count},(_,n)=>({file:'990111_'+(n+1)+'.png',caption:count===1?'Старая подпись':'Подпись '+(n+1)}));
 const payload={title:'Локальная визуальная проверка фотографий в архиве',author:'Вымышленный автор',body:'Синтетический текст.\n\nВторой абзац.',source_url:source,source_published_at:'2017-05-03',images,complete:true};
 return {name:zipName,mimeType:'application/zip',buffer:zip([{name:jsonName,data:Buffer.from(JSON.stringify(payload))},...images.map(i=>({name:'фото/'+i.file,data:pixel}))])};
}
async function noOverflow(page:Page){
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
}
async function atLeast44(control:Locator){
 const b=await control.boundingBox();
 expect(b?.height).toBeGreaterThanOrEqual(44);
}
async function checkSelected(page:Page,phase:string,checkThumbs=false){
 const row=page.locator('.import-file'),remove=row.getByRole('button',{name:'Убрать '+zipName});
 await expect(remove).toBeVisible();
 for(const width of widths){
  await page.setViewportSize({width,height:880});
  await noOverflow(page);
  const name=await row.locator('.import-file__name').boundingBox(),note=await row.locator('.import-file__note').boundingBox(),button=await remove.boundingBox();
  expect(name!.width).toBeGreaterThan(30);
  expect(button!.x).toBeGreaterThanOrEqual(0);
  expect(button!.x+button!.width).toBeLessThanOrEqual(width);
  expect(note!.x+note!.width).toBeLessThanOrEqual(button!.x);
  if(width<1024)await atLeast44(remove);
  if(checkThumbs){
   const thumbs=page.locator('.import-row__photos .import-thumb');
   await expect(thumbs).toHaveCount(7);
   const last=await thumbs.nth(6).boundingBox(),previous=await thumbs.nth(5).boundingBox();
   expect(last!.y).toBe(previous!.y);
   for(const chip of await page.locator('.import-filter').all())if(await chip.isVisible())await atLeast44(chip);
   await atLeast44(page.locator('.import-row__body summary'));
  }
  if(process.env.CABINET_LAYOUT_SHOTS)await page.screenshot({path:process.env.CABINET_LAYOUT_SHOTS+'/'+phase+'-'+width+'.jpg',fullPage:true,scale:'css',type:'jpeg',quality:72,animations:'disabled'});
 }
}

test('long UTF-8 ZIP stays inside the cabinet in new and replacement preview',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(45000);
 await context.addCookies([owner()]);
 await page.goto('/cabinet/import');
 const input=page.locator('[data-import-files]'),check=page.getByRole('button',{name:'Проверить'});
 await input.setInputFiles(upload(10));
 await expect(page.locator('.import-file')).toContainText('публикации-с-фотографиями');
 await checkSelected(page,'selected');
 await check.click();
 await expect(page.locator('[data-action=create]')).toContainText('10');
 await checkSelected(page,'create',true);
 await page.locator('.import-file__remove').click();
 await expect(page.locator('.import-file')).toHaveCount(0);
 await expect(check).toBeDisabled();

 await input.setInputFiles(upload(1));await check.click();
 await page.getByText('Есть разрешение автора / правообладателя').click();
 await page.locator('[data-import-commit]').click();
 await expect(page.locator('[data-run-now]')).toHaveText('› завершено');
 await page.goto('/cabinet/import');
 await input.setInputFiles(upload(10));await check.click();
 await expect(page.locator('[data-action=update]')).toContainText('Фото заменятся');
 await checkSelected(page,'replace',true);
});

test('mobile cabinet keeps all six management links in three rows and gives compact actions a touch target',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');
 await context.addCookies([owner()]);
 await page.setViewportSize({width:320,height:880});
 await page.goto('/cabinet/import');
 const activeSheet=page.locator('.cabinet-nav__mobile .cabinet-folders__sheet:visible');
 const links=activeSheet.getByRole('link');
 await expect(links).toHaveCount(6);
 const boxes=await Promise.all((await links.all()).map(async a=>{await atLeast44(a);return (await a.boundingBox())!;}));
 expect(new Set(boxes.map(b=>Math.round(b.y))).size).toBe(3);
 await noOverflow(page);
 await atLeast44(page.locator('.import-paste summary'));
 await atLeast44(page.locator('.import-format summary'));

 const seeded=await context.request.post('/api/contact',{headers:{origin},data:{name:'Тестовый отправитель для проверки',body:'Локальное синтетическое сообщение для проверки навигации.'}});
 expect(seeded.status()).toBe(202);
 await page.goto('/cabinet/inbox');
 await page.locator('[data-inbox-item]').first().click();
 await atLeast44(page.getByRole('link',{name:'Все сообщения'}));
 await page.goto('/cabinet/users');
 for(const summary of await page.locator('.cabinet-user-actions summary').all())await atLeast44(summary);
 await page.goto('/cabinet/articles/00000000-0000-4000-8000-000000000011');
 await atLeast44(page.getByText('Безвозвратное удаление',{exact:true}).locator('..'));
});

test('paper folders keep the compact mobile footprint and real menu hit targets',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(45000);
 await context.addCookies([owner()]);
 const active=page.locator('.cabinet-nav__mobile .cabinet-folders__sheet:visible');
 const tabs=page.locator('.cabinet-nav__mobile [data-folder-tab]');
 for(const width of [375,390,412]){
  await page.setViewportSize({width,height:844});
  await page.goto('/cabinet/audit');
  for(const theme of ['light','dark']){
   await page.evaluate(t=>{localStorage.setItem('iznakurnozh-theme',t);document.documentElement.dataset.theme=t;},theme);
   await page.evaluate(()=>document.fonts.ready);
   await expect(tabs).toHaveCount(3);
   await expect(active.getByRole('link')).toHaveCount(6);
   await expect(active.getByRole('link',{name:'Журнал действий',exact:true})).toHaveAttribute('aria-current','page');
   await expect(active.locator('.cabinet-folders__index[aria-hidden=true]')).toHaveCount(5);
   const switchLink=active.getByRole('link',{name:'Включить Алдан',exact:true});
   await expect(switchLink).toHaveAttribute('href','/cabinet/tech');
   await expect(switchLink).not.toHaveAttribute('aria-current','page');
   expect(await active.getByRole('link').last().getAttribute('href')).toBe('/cabinet/tech');
   const boxes=await Promise.all((await active.getByRole('link').all()).map(async link=>(await link.boundingBox())!));
   expect(new Set(boxes.map(b=>Math.round(b.y))).size).toBe(3);
   for(const box of boxes)expect(box.height).toBeGreaterThanOrEqual(44);
   for(const tab of await tabs.all())await atLeast44(tab);
   expect((await active.boundingBox())!.height).toBeLessThanOrEqual(155);
   await noOverflow(page);
   await switchLink.focus();
   await expect(switchLink).toBeFocused();
   await switchLink.press('Enter');
   await expect(page).toHaveURL(/\/cabinet\/tech$/);
   await expect(active.getByRole('link',{name:'Алдан включён',exact:true})).toHaveAttribute('aria-current','page');
   await page.goto('/cabinet/audit');
  }
 }
});
