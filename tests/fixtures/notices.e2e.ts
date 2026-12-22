import {test,expect} from '@playwright/test';
const origin='https://localhost:4322';
const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
test('queue badges for editors and decision marks for the author',async({browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 const open=async(session:string,width:number)=>{const c=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true,viewport:{width,height:900}});await c.addCookies([auth(session)]);return c;};
 const author=await open(process.env.CLAIM_TEST_SESSION!,375),staff=await open(process.env.MEDIA_TEST_STAFF_SESSION!,375);
 const shot=async(page:import('@playwright/test').Page,name:string)=>{if(process.env.NOTICE_SHOTS)await page.screenshot({path:process.env.NOTICE_SHOTS+'/'+name+'.png',animations:'disabled',style:'.cat-intro,astro-dev-toolbar{visibility:hidden!important}'});};
 try{
  const s=await staff.newPage(),a=await author.newPage();
  const count=async(kind:string)=>Number(await s.locator(`.cabinet-nav__body [data-nav-badge=${kind}]`).getAttribute('data-count'));
  await s.goto('/cabinet/users');
  const review=await count('review'),removals=await count('removals'),tab=Number(await s.locator('[data-folder-tab=editorial] [data-nav-badge=tab]').getAttribute('data-count'));

  const created=await author.request.post('/api/articles',{headers:{origin},data:{title:'Текст для уведомления',author:'Автор уведомлений',body:'Тело текста для уведомления.',rightsStatus:'own',rubricSlug:'history'}});
  expect(created.status()).toBe(201);
  const article=(await created.json()).article;
  const sent=await author.request.post(`/api/articles/${article.id}/submit`,{headers:{origin},data:{version:article.version}});
  expect(sent.status()).toBe(200);
  const removal=await author.request.post('/api/removal',{headers:{origin},data:{sourceUrl:'https://example.org/notice-post',contact:'x@example.org'}});
  expect(removal.ok()).toBe(true);

  await s.reload();
  expect(await count('review')).toBe(review+1);
  expect(await count('removals')).toBe(removals+1);
  await expect(s.locator('[data-folder-tab=editorial] [data-nav-badge=tab]')).toHaveText(String(tab+2));
  expect(await s.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await s.locator('[data-folder-tab=editorial]').click();
  await expect(s.locator('.cabinet-folders__link[href="/cabinet/moderation"] [data-nav-badge=review]')).toBeVisible();
  await shot(s,'staff-375');

  const mark=a.locator(`[data-decision-mark="${article.id}"]`),badge=a.locator('.cabinet-folders__link[href="/cabinet"] [data-nav-badge=decisions]');
  await a.goto('/cabinet');
  await expect(a.getByRole('link',{name:'Текст для уведомления'})).toBeVisible();
  await expect(badge).toBeHidden();await expect(mark).toHaveCount(0);

  await s.goto('/cabinet/moderation?item='+article.id);
  const version=(await (await author.request.get('/api/articles/'+article.id)).json()).article.version;
  const decided=await staff.request.post('/api/moderation/'+article.id+'/decision',{headers:{origin},data:{version,action:'rejected',reason:'Недостаточно сведений об источнике'}});
  expect(decided.status()).toBe(200);
  await s.goto('/cabinet/users');expect(await count('review')).toBe(review);

  await a.reload();
  await expect(badge).toHaveText('1');
  await expect(mark).toHaveText('Новое: отклонено');
  expect(await a.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await shot(a,'author-375');
  // Hovering prefetches the page; that alone must not count as reading.
  const link=a.getByRole('link',{name:'Текст для уведомления'});
  await link.hover();await a.waitForTimeout(500);
  await a.reload();await expect(badge).toHaveText('1');
  await link.click();
  await expect(a).toHaveURL(new RegExp('/cabinet/articles/'+article.id));
  await expect(a.getByText('Недостаточно сведений об источнике')).toBeVisible();
  await expect(badge).toBeHidden();
  await a.goto('/cabinet');
  await expect(badge).toBeHidden();await expect(mark).toHaveCount(0);

  const seen=(data:object,headers:Record<string,string>={origin})=>author.request.post(`/api/articles/${article.id}/seen`,{headers,data});
  expect((await seen({through:'yesterday'})).status()).toBe(400);
  expect((await seen({through:'2026-01-01T00:00:00.000Z'},{origin:'https://evil.example'})).status()).toBe(403);
 }finally{await author.close();await staff.close();}
});
