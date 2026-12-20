import {test,expect} from '@playwright/test';
const origin='https://localhost:4322';
const auth=(value:string)=>({name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true});
const first='00000000-0000-4000-8000-0000000000c1',second='00000000-0000-4000-8000-0000000000c2';
test('group posts: alternate profile link finds imported posts, «Моё» moves the signature, «Не моё» keeps it',async({page,context,browser,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 const previous=await page.request.get('/authors/archive-group-posts-legacy',{maxRedirects:0});
 expect(previous.status()).toBe(302);
 expect(previous.headers().location).toMatch(/^\/authors\/archive-.*-imcard$/);
 await page.goto(previous.headers().location);
 await expect(page.getByRole('link',{name:/Пост из группы 1/})).toBeVisible();
 await expect(page.getByRole('link',{name:/Пост из группы 2/})).toBeVisible();
 await page.goto('/archive/p/'+first);
 await expect(page.getByText('Архивный Автор').first()).toBeVisible();
 await context.addCookies([auth(process.env.CLAIM_TEST_SESSION!)]);
 await page.goto('/cabinet');
 await expect(page.locator('[data-claim-note]')).toHaveCount(0);
 await page.locator('.cabinet-nav__body').getByRole('link',{name:'Посты из группы',exact:true}).click();
 await expect(page).toHaveURL(/\/cabinet\/group-posts$/);
 const field=page.getByLabel('Ссылка на профиль');
 await field.fill('https://www.facebook.com/groups/iznakurnozh');
 await page.getByRole('button',{name:'Найти мои посты'}).click();
 await expect(page.locator('#group-facebook-url-error')).toContainText('не ссылка на личный профиль');
 await expect(field).toHaveAttribute('aria-invalid','true');
 await field.fill('m.facebook.com/profile.php?id=999000111222333&ref=bookmarks');
 await page.getByRole('button',{name:'Найти мои посты'}).click();
 await expect(page.locator('[data-group=pending] [data-claim-item]')).toHaveCount(2);
 await expect(field).toHaveValue('https://www.facebook.com/profile.php?id=999000111222333');
 await page.goto('/cabinet');
 await expect(page.locator('[data-claim-note]')).toContainText('2 поста ждут');
 await page.goto('/cabinet/group-posts');
 for(const width of [375,1280]){await page.setViewportSize({width,height:900});expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);}
 await page.locator(`[data-claim-item="${first}"]`).getByRole('button',{name:'Моё',exact:true}).click();
 await expect(page.locator(`[data-group=mine] [data-claim-item="${first}"]`)).toBeVisible();
 await page.locator(`[data-claim-item="${second}"]`).getByRole('button',{name:'Не моё'}).click();
 await expect(page.locator(`[data-group=notMine] [data-claim-item="${second}"]`)).toBeVisible();
 await expect(page.locator('[data-group=pending]')).toBeHidden();
 const guest=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 try{
  const g=await guest.newPage();
  await g.goto('/archive/p/'+first);
  await expect(g.getByText('claim-user').first()).toBeVisible();
  await g.goto('/archive/p/'+second);
  await expect(g.getByText('Архивный Автор').first()).toBeVisible();
  expect((await guest.request.post('/api/profile/group-posts',{headers:{origin},data:{facebookUrl:'facebook.com/x'}})).status()).toBe(401);
 }finally{await guest.close();}
 const other=await browser.newContext({baseURL:origin,ignoreHTTPSErrors:true});
 try{
  await other.addCookies([auth(process.env.STAMP_TEST_SESSION!)]);
  expect((await other.request.post('/api/profile/group-posts',{headers:{origin:'https://evil.example'},data:{facebookUrl:'facebook.com/archiveauthor'}})).status()).toBe(403);
  const taken=await other.request.post('/api/profile/group-posts',{headers:{origin},data:{facebookUrl:'facebook.com/archive.author'}});
  expect(taken.status()).toBe(409);
  expect((await other.request.post('/api/profile/group-posts',{headers:{origin},data:{articleId:second,decision:'mine'}})).status()).toBe(409);
 }finally{await other.close();}
 await page.locator(`[data-claim-item="${first}"]`).getByRole('button',{name:'Не моё'}).click();
 await expect(page.locator(`[data-group=notMine] [data-claim-item]`)).toHaveCount(2);
});
