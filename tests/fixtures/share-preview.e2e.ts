import {test,expect,type APIRequestContext} from '@playwright/test';
import {createClient} from '@libsql/client';
const id='00000000-0000-4000-8000-000000000011',rejected='00000000-0000-4000-8000-000000000012';
/** What a scraper sees: the raw HTML, no scripts. */
async function card(request:APIRequestContext,path:string){
  const response=await request.get(path),html=await response.text(),tags:Record<string,string>={};
  for(const [,key,value] of html.matchAll(/<meta (?:property|name)="((?:og|twitter):[^"]+)" content="([^"]*)"/g)){
    expect(tags[key],key+' is declared once').toBeUndefined();tags[key]=value;
  }
  return {status:response.status(),tags,html};
}
test('links carry a title, a description and a picture that opens',async({request,browserName,baseURL})=>{
  test.skip(browserName!=='chromium'||process.env.STAMP_BASELINE==='1');
  const db=createClient({url:process.env.STAMP_TEST_DB!});
  const common=baseURL+'/share-preview.png';
  for(const path of ['/','/archive','/archive?page=2','/archive/r/history','/authors','/about','/contact','/removal']){
    const {tags}=await card(request,path);
    expect(tags['og:site_name'],path).toBe('Изнакурнож');
    expect(tags['og:type'],path).toBe('website');
    expect(tags['og:title'],path).toBeTruthy();
    expect(tags['og:description'],path).toBeTruthy();
    expect(tags['og:image'],path).toBe(common);
  }
  // Without a canonical address the sent link itself stays the address of the card.
  expect((await card(request,'/archive?page=2')).tags['og:url']).toBeUndefined();
  const picture=await request.get(common);
  expect(picture.status()).toBe(200);expect(picture.headers()['content-type']).toBe('image/png');

  // Fixture photos are 32×32: too small for a card.
  expect((await card(request,'/archive/p/'+id)).tags['og:image']).toBe(common);
  const media='10000000-0000-4000-8000-000000000005';
  try{
    await db.execute({sql:'UPDATE media_files SET width=1200,height=800 WHERE id=?',args:[media]});
    const {tags}=await card(request,'/archive/p/'+id+'?from=%2Farchive%3Fpage%3D2');
    expect(tags['og:type']).toBe('article');
    expect(tags['og:title']).toBe('Иллюстрации для проверки');
    expect(tags['og:description']).toMatch(/^Штамп тест\. Первый абзац\. /);
    expect(tags['og:description']).not.toMatch(/\[\[|\*\*(?!38)|https?:/);
    expect(tags['og:url']).toBe(baseURL+'/archive/p/'+id);
    expect(tags['og:image']).toBe(baseURL+'/media/'+'5'.repeat(64)+'.webp');
    expect([tags['og:image:width'],tags['og:image:height']]).toEqual(['1200','800']);
    expect((await request.get(tags['og:image'])).status()).toBe(200);
    // Taken down: neither the page nor the picture gives anything away.
    await db.execute({sql:"UPDATE articles SET status='hidden' WHERE id=?",args:[id]});
    const hidden=await card(request,'/archive/p/'+id);
    expect(hidden.status).toBe(404);
    expect(hidden.tags['og:image']).toBe(common);
    expect(hidden.tags['og:url']).toBeUndefined();
    expect(hidden.html).not.toContain('Иллюстрации для проверки');
    expect((await request.get(tags['og:image'])).status()).toBe(404);
  }finally{
    await db.execute({sql:"UPDATE articles SET status='published' WHERE id=?",args:[id]});
    await db.execute({sql:'UPDATE media_files SET width=32,height=32 WHERE id=?',args:[media]});
    db.close();
  }
  const closed=await card(request,'/archive/p/'+rejected);
  expect(closed.status).toBe(404);expect(closed.html).not.toContain('Отклонённый материал');
});
