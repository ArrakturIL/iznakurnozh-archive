import {expect,test,type Locator} from '@playwright/test';

async function placeholderContrast(input:Locator){
  return input.evaluate(el=>{
    const rgb=(value:string)=>(value.match(/[\d.]+/g)??[]).slice(0,3).map(Number);
    const light=(value:string)=>rgb(value).map(n=>n/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4)
      .reduce((total,n,i)=>total+n*[.2126,.7152,.0722][i],0);
    const a=light(getComputedStyle(el,'::placeholder').color),b=light(getComputedStyle(el).backgroundColor);
    return (Math.max(a,b)+.05)/(Math.min(a,b)+.05);
  });
}

test('search has a descriptive name and keyboard users can bypass the common header',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('searchbox',{name:'Поиск по архиву'})).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link',{name:'К основному содержанию'})).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
  await page.goto('/no-such-page');
  await expect(page.getByRole('searchbox',{name:'Поиск по архиву'})).toBeVisible();
});

test('empty archive and filtered empty results present different recovery actions',async({page})=>{
  await page.goto('/archive');
  await expect(page.getByRole('heading',{name:'Пока нет опубликованных материалов.'})).toBeVisible();
  await expect(page.getByText('По выбранным условиям публикаций не найдено.')).toHaveCount(0);
  await page.goto('/archive?q=проверка');
  await expect(page.getByRole('heading',{name:'Ничего не найдено.'})).toBeVisible();
  await page.getByRole('link',{name:'Сбросить фильтры'}).click();
  await expect(page).toHaveURL(/\/archive\/?$/);
});

test('shared input placeholders meet normal-text contrast at the reported surfaces',async({page})=>{
  await page.setViewportSize({width:375,height:900});
  await page.emulateMedia({colorScheme:'light'});
  await page.goto('/archive');
  expect(await placeholderContrast(page.locator('#live-query'))).toBeGreaterThanOrEqual(4.5);
  await page.emulateMedia({colorScheme:'dark'});
  await page.goto('/removal');
  expect(await placeholderContrast(page.locator('#r-contact'))).toBeGreaterThanOrEqual(4.5);
});

test('robots advertises canonical sitemap and authors index is discoverable',async({request})=>{
  const robots=await request.get('/robots.txt');
  expect(robots.ok()).toBe(true);
  expect(robots.headers()['content-type']).toContain('text/plain');
  expect(await robots.text()).toContain('Sitemap: '+new URL('/sitemap.xml',robots.url()).href);
  const sitemap=await request.get('/sitemap.xml');
  expect(await sitemap.text()).toContain('<loc>'+new URL('/authors',sitemap.url()).href+'</loc>');
});
