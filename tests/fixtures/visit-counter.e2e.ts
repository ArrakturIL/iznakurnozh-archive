import {test,expect,type Browser} from '@playwright/test';
import {join} from 'node:path';
// Headless Chromium says "HeadlessChrome" and is never counted, so the other e2e suites don't move the
// counter; this test opens pages as ordinary browsers and checks the differences it caused itself.
const origin='https://localhost:4322';
const desktop='Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const phone='Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';
const person=(browser:Browser,userAgent:string,width=1280)=>browser.newContext({baseURL:origin,ignoreHTTPSErrors:true,userAgent,viewport:{width,height:900}});
async function footerCount(page:import('@playwright/test').Page){
 const line=page.locator('[data-visit-counter]');
 await expect(line).toBeVisible();
 const [today,total]=(await line.locator('b').allInnerTexts()).map(text=>Number(text.replace(/\D/g,'')));
 return {today,total,text:await line.innerText()};
}
test('footer counter: one person a day, robots and the cabinet are not counted, owner sees days',async({browser,browserName,context})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 const a=await person(browser,desktop),b=await person(browser,phone,375),bot=await person(browser,'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)');
 try{
  const pa=await a.newPage();await pa.goto('/');
  const first=await footerCount(pa);
  expect(first.text).toMatch(/^Учёт посетителей: сегодня \d+ · всего \d+$/);
  expect(first.today).toBeGreaterThanOrEqual(1);
  await pa.goto('/archive');await pa.goto('/about');
  expect((await footerCount(pa)).today).toBe(first.today);

  const pb=await b.newPage();await pb.goto('/authors');
  const second=await footerCount(pb);
  expect(second.today).toBe(first.today+1);
  expect(second.total).toBe(first.total+1);
  expect(await pb.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await pb.locator('.site-footer').screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR!,'visit-counter-footer-375.jpg'),quality:85,scale:'css'});

  const pbot=await bot.newPage();await pbot.goto('/');
  expect((await footerCount(pbot)).today).toBe(second.today);
  const fresh=await person(browser,desktop.replace('131.0','130.0'));
  try{
   const prefetch=await fresh.request.get('/archive',{headers:{'sec-purpose':'prefetch'}});
   expect(prefetch.status()).toBe(200);
   await pa.reload();
   expect((await footerCount(pa)).today).toBe(second.today);
  }finally{await fresh.close();}

  await context.addCookies([{name:'__Host-izna_session',value:process.env.PRESENCE_TEST_OWNER_SESSION!,url:origin,secure:true,httpOnly:true}]);
  const owner=await context.newPage();await owner.goto('/cabinet/tech#tech-visits');
  const panel=owner.locator('[data-tech-visits]');
  await expect(panel.getByRole('heading',{name:'Посетители'})).toBeVisible();
  await expect(panel.locator('dd').first()).toHaveText(new RegExp('^'+second.today+' · просмотров \\d+$'));
  await panel.getByText('По дням за 14 суток: посетители · просмотры').click();
  await expect(panel.locator('details dl > div')).toHaveCount(14);
  await panel.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR!,'visit-counter-tech-1280.jpg'),quality:85,scale:'css'});
 }finally{await Promise.all([a.close(),b.close(),bot.close()]);}
});
