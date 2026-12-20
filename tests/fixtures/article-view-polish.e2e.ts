import {test,expect,type Page,type Locator} from '@playwright/test';
import {mkdirSync} from 'node:fs';
const origin='https://localhost:4322',id='00000000-0000-4000-8000-000000000011',rejected='00000000-0000-4000-8000-000000000012';
async function capture(target:Page|Locator,name:string){
 mkdirSync('test-results/screenshots',{recursive:true});
 for(const quality of [65,45,25,10]){
  const bytes=await target.screenshot({path:'test-results/screenshots/polish-'+name+'.jpg',quality,scale:'css'});
  if(bytes.length<=300000)return;
 }
 throw Error('Screenshot exceeds 300 KB: '+name);
}
async function theme(page:Page,width:number,value:string){
 await page.setViewportSize({width,height:900});
 await page.evaluate(v=>{localStorage.setItem('iznakurnozh-theme',v);document.documentElement.dataset.theme=v;},value);
}
test('compact figures, gallery viewer and editorial cases',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 const staff=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 const cookie=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
 await context.addCookies([cookie(process.env.STAMP_TEST_SESSION!)]);
 await staff.addCookies([cookie(process.env.MEDIA_TEST_STAFF_SESSION!)]);
 try{
  const g=await guest.newPage(),s=await staff.newPage();
  for(const width of [375,1280])for(const mode of ['light','dark']){
   await g.goto('/archive/p/'+id);await theme(g,width,mode);
   await expect(g.locator('.staff-strip')).toHaveCount(0);
   await expect(g.locator('a[data-figure]')).toHaveCount(5);
   await expect(g.locator('.article-gallery__grid a')).toHaveCount(4);
   await expect(g.locator('.article-figure:not(.article-gallery) figcaption')).toHaveText('Рис. 1');
   await expect(g.locator('time').first()).toHaveText('30 ноября 2026');
   await expect.poll(async()=>g.locator('a[data-figure] img').evaluateAll(imgs=>imgs.every(img=>(img as HTMLImageElement).naturalWidth>0))).toBe(true);
   const height=await g.locator('.article-figure:not(.article-gallery) img').evaluate(el=>el.getBoundingClientRect().height);
   expect(height).toBeLessThanOrEqual(900*(width===375?.34:.60));
   if(width===375){
    const ys=await g.locator('.article-gallery__grid a').evaluateAll(els=>els.map(e=>e.getBoundingClientRect().top));
    expect(ys[0]).toBe(ys[2]);expect(ys[3]).toBeGreaterThan(ys[2]);
   }
   await capture(g.locator('article.case'),'article-'+width+'-'+mode);
   const second=g.locator('a[data-figure="2"]');
   await second.click();await expect(g.locator('dialog')).toBeVisible();await expect(g.locator('[data-viewer-number]')).toHaveText('Рис. 2 из 5');
   await capture(g,'viewer-'+width+'-'+mode);
   await g.locator('[data-viewer-next]').click();await expect(g.locator('[data-viewer-number]')).toHaveText('Рис. 3 из 5');
   await g.keyboard.press('ArrowLeft');await expect(g.locator('[data-viewer-number]')).toHaveText('Рис. 2 из 5');
   await g.keyboard.press('Escape');await expect(g.locator('dialog')).not.toBeVisible();await expect(second).toBeFocused();
   await capture(g.locator('.form'),'meta-guest-'+width+'-'+mode);
   await s.goto('/archive/p/'+id);await theme(s,width,mode);await expect(s.locator('.staff-strip')).toBeVisible();
   await capture(s.locator('.case__sheet'),'meta-staff-'+width+'-'+mode);
   await page.goto('/cabinet/articles/'+id);await theme(page,width,mode);
   await expect(page.getByRole('heading',{name:'История решений'})).toHaveCount(0);
   await expect(page.getByRole('heading',{name:'Обжалования'})).toHaveCount(0);
   await capture(page.locator('.account-shell'),'case-published-'+width+'-'+mode);
   await page.goto('/cabinet/articles/'+rejected);await theme(page,width,mode);
   await expect(page.getByRole('heading',{name:'История решений'})).toBeVisible();
   await expect(page.getByText('Причина отказа: требуется подтверждение прав.')).toBeVisible();
   await expect(page.getByRole('button',{name:'Оспорить решение'})).toBeVisible();
   const panels=await page.locator('.account-shell > .account-panel').evaluateAll(els=>els.map(e=>({top:e.getBoundingClientRect().top,bottom:e.getBoundingClientRect().bottom})));
   for(let i=1;i<panels.length;i++)expect(panels[i].top-panels[i-1].bottom).toBeGreaterThanOrEqual(12);
   await capture(page.locator('.account-shell'),'case-rejected-'+width+'-'+mode);
  }
  await page.goto('/archive/p/'+id);await expect(page.locator('.staff-strip')).toHaveCount(0);
  await s.goto('/cabinet/articles/'+id);await expect(s.getByRole('heading',{name:'История решений'})).toHaveCount(0);
  await expect(s.getByText('Технический журнал редакции',{exact:true})).toHaveCount(0);
  await expect(s.getByText('Иллюстрация добавлена',{exact:false})).toHaveCount(0);
  expect(await s.locator('.account-shell').innerText()).not.toMatch(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i);
 }finally{await guest.close();await staff.close();}
});

test('article links stay clickable and compact without altering figures or text',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.setViewportSize({width:375,height:850});
 await page.goto('/archive/p/'+id);
 const body=page.locator('.article-body');
 const href='https://example.org/papers/study(2024)?ref=archive&view=full#results';
 const link=body.getByRole('link',{name:'Источник · example.org',exact:true});
 await expect(link).toHaveAttribute('href',href,{timeout:2000});
 await expect(body.getByRole('link',{name:'Открыть ссылку · Wikipedia',exact:true})).toHaveAttribute('href','https://ru.wikipedia.org/wiki/Test');
 expect(await body.locator('.article-body__text').first().textContent()).toBe('Первый абзац.\nИсточник · example.org\nТакже: Открыть ссылку · Wikipedia.\nНовая строка: <strong>текст</strong>.');
 expect(await body.innerText()).not.toContain(href);
 await expect(body.locator('strong')).toHaveCount(0);
 await expect(body.locator('a[data-figure]')).toHaveCount(5);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
 await page.route('https://example.org/**',route=>route.fulfill({body:'External target fixture'}));
 await link.click();
 await expect(page).toHaveURL(href);
});
