// Owner request 2026-12-25: readers with weak sight choose the text size themselves, as on his other site.
import {expect,test,type Page} from '@playwright/test';

const size=(page:Page,selector:string)=>page.locator(selector).first().evaluate(node=>parseFloat(getComputedStyle(node).fontSize));

test('the text size button goes round three steps and enlarges text, not the layout',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/about');
  const button=page.locator('[data-text-size-toggle]');
  await expect(button).toHaveAccessibleName('Шрифт: обычный');
  const heading=await size(page,'main h1'),text=await size(page,'main p'),width=(await page.locator('main').boundingBox())!.width;
  for(const [name,scale] of [['крупный',1.2],['очень крупный',1.4],['обычный',1]] as const){
    await button.press('Enter');
    await expect(button).toHaveAccessibleName('Шрифт: '+name);
    expect(await size(page,'main h1')).toBeCloseTo(heading*scale,1);
    expect(await size(page,'main p')).toBeCloseTo(text*scale,1);
    expect((await page.locator('main').boundingBox())!.width).toBe(width);
  }
});

test('the chosen text size survives navigation and refresh and is set before the page is drawn',async({page})=>{
  await page.goto('/');
  await page.locator('[data-text-size-toggle]').click();
  await page.evaluate(()=>document.addEventListener('astro:before-swap',event=>{
    (window as Window&{incoming?:string}).incoming=(event as Event&{newDocument:Document}).newDocument.documentElement.dataset.textSize;
  }));
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window&{incoming?:string}).incoming)).toBe('1');
  await expect(page.locator('html')).toHaveAttribute('data-text-size','1');
  await expect(page.locator('[data-text-size-toggle]')).toHaveAccessibleName('Шрифт: крупный');
  // Without the page's modules only the script in <head> can set it.
  await page.route('**/*.{js,ts}*',route=>route.abort());
  await page.reload({waitUntil:'commit'});
  await expect(page.locator('html')).toHaveAttribute('data-text-size','1');
});

test('a broken saved value means the usual size',async({page})=>{
  await page.addInitScript(()=>localStorage.setItem('iznakurnozh-text-size','7'));
  await page.goto('/about');
  await expect(page.locator('html')).not.toHaveAttribute('data-text-size');
  await expect(page.locator('[data-text-size-toggle]')).toHaveAccessibleName('Шрифт: обычный');
});
