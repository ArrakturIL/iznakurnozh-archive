// Owner request 2026-12-25 and 2026-12-30: a gear with a panel, as on his other site, where any theme and any text size is chosen directly.
import {expect,test,type Page} from '@playwright/test';

const size=(page:Page,selector:string)=>page.locator(selector).first().evaluate(node=>parseFloat(getComputedStyle(node).fontSize));
const gear=(page:Page)=>page.getByRole('button',{name:'Вид: тема и размер текста'});
const option=(page:Page,group:string,name:string)=>page.getByRole('group',{name:group}).getByRole('button',{name,exact:true});
const chosen=(page:Page,group:string)=>page.getByRole('group',{name:group}).locator('[aria-pressed="true"]');

test('any text size is chosen directly, in any order, and enlarges text, not the layout',async({page})=>{
  await page.setViewportSize({width:1280,height:900});
  await page.goto('/about');
  const heading=await size(page,'main h1'),text=await size(page,'main p'),width=(await page.locator('main').boundingBox())!.width;
  const header=await size(page,'.site-header .nav__item');
  await gear(page).click();
  const sample=await size(page,'[data-text-size-choice="1"]');
  await expect(chosen(page,'Размер текста')).toHaveAccessibleName('Обычный');
  for(const [name,scale] of [['Очень крупный',1.4],['Крупный',1.2],['Очень крупный',1.4],['Обычный',1]] as const){
    await option(page,'Размер текста',name).click();
    await expect(chosen(page,'Размер текста')).toHaveCount(1);
    await expect(chosen(page,'Размер текста')).toHaveAccessibleName(name);
    expect(await size(page,'main h1')).toBeCloseTo(heading*scale,1);
    expect(await size(page,'main p')).toBeCloseTo(text*scale,1);
    expect(await size(page,'.site-header .nav__item')).toBeCloseTo(header*Math.min(scale,1.15),1);
    expect(await size(page,'[data-text-size-choice="1"]')).toBe(sample);
    expect((await page.locator('main').boundingBox())!.width).toBe(width);
  }
});

test('the panel stays open while choosing and closes with Escape, the gear or a click outside',async({page})=>{
  await page.goto('/about');
  const panel=page.locator('#display-settings-panel');
  await expect(panel).toBeHidden();
  await gear(page).click();
  await expect(gear(page)).toHaveAttribute('aria-expanded','true');
  await option(page,'Тема','Тёмная').click();
  await option(page,'Размер текста','Крупный').click();
  await expect(panel).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(panel).toBeHidden();
  await expect(gear(page)).toBeFocused();
  await expect(gear(page)).toHaveAttribute('aria-expanded','false');
  await gear(page).click();
  await page.locator('main h1').click();
  await expect(panel).toBeHidden();
  await gear(page).click();
  await gear(page).click();
  await expect(panel).toBeHidden();
});

test('the panel fits a small phone at every size',async({page})=>{
  for(const width of [320,375]){
    await page.setViewportSize({width,height:700});
    await page.goto('/about');
    await gear(page).click();
    for(const name of ['Обычный','Крупный','Очень крупный']){
      await option(page,'Размер текста',name).click();
      const found=await page.locator('#display-settings-panel').evaluate(panel=>{
        const box=panel.getBoundingClientRect();
        const spilled=[...panel.querySelectorAll('span')].filter(text=>{
          const range=document.createRange();range.selectNodeContents(text);
          const inner=range.getBoundingClientRect(),outer=text.closest('button')!.getBoundingClientRect();
          return inner.left<outer.left+1||inner.right>outer.right-1;
        }).map(text=>text.textContent);
        return {left:box.left>=0,right:box.right<=innerWidth,overflow:document.documentElement.scrollWidth-innerWidth,spilled};
      });
      expect(found,`${width}px ${name}`).toEqual({left:true,right:true,overflow:0,spilled:[]});
    }
  }
});

test('«Как на устройстве» follows the device at once and forgets the saved theme',async({page})=>{
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.goto('/about');
  const html=page.locator('html');
  await gear(page).click();
  await expect(chosen(page,'Тема')).toHaveAccessibleName('Как на устройстве');
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await expect(html).toHaveAttribute('data-theme','dark');
  await option(page,'Тема','Светлая').click();
  await expect(html).toHaveAttribute('data-theme','light');
  await page.emulateMedia({colorScheme:'light',reducedMotion:'reduce'});
  await page.emulateMedia({colorScheme:'dark',reducedMotion:'reduce'});
  await expect(html).toHaveAttribute('data-theme','light');
  await option(page,'Тема','Как на устройстве').click();
  await expect(html).toHaveAttribute('data-theme','dark');
  expect(await page.evaluate(()=>localStorage.getItem('iznakurnozh-theme'))).toBeNull();
});

test('a choice reaches another open tab',async({page,context})=>{
  await page.goto('/about');
  const other=await context.newPage();
  await other.goto('/about');
  await gear(page).click();
  await option(page,'Тема','Тёмная').click();
  await option(page,'Размер текста','Крупный').click();
  await expect(other.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(other.locator('html')).toHaveAttribute('data-text-size','1');
});

test('the choice works and survives navigation when the browser blocks storage',async({page})=>{
  await page.addInitScript(()=>Object.defineProperty(window,'localStorage',{get(){throw new DOMException('blocked','SecurityError');}}));
  await page.goto('/');
  await gear(page).click();
  await option(page,'Тема','Тёмная').click();
  await option(page,'Размер текста','Крупный').click();
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.locator('html')).toHaveAttribute('data-theme','dark');
  await expect(page.locator('html')).toHaveAttribute('data-text-size','1');
});

test('the chosen text size survives navigation and refresh and is set before the page is drawn',async({page})=>{
  await page.goto('/');
  await gear(page).click();
  await option(page,'Размер текста','Крупный').click();
  await page.evaluate(()=>document.addEventListener('astro:before-swap',event=>{
    (window as Window&{incoming?:string}).incoming=(event as Event&{newDocument:Document}).newDocument.documentElement.dataset.textSize;
  }));
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window&{incoming?:string}).incoming)).toBe('1');
  await expect(page.locator('html')).toHaveAttribute('data-text-size','1');
  await gear(page).click();
  await expect(chosen(page,'Размер текста')).toHaveAccessibleName('Крупный');
  // Without the page's modules only the script in <head> can set it.
  await page.route('**/*.{js,ts}*',route=>route.abort());
  await page.reload({waitUntil:'commit'});
  await expect(page.locator('html')).toHaveAttribute('data-text-size','1');
});

test('a broken saved value means the usual size and the device theme',async({page})=>{
  await page.addInitScript(()=>{localStorage.setItem('iznakurnozh-text-size','7');localStorage.setItem('iznakurnozh-theme','pink');});
  await page.goto('/about');
  await expect(page.locator('html')).not.toHaveAttribute('data-text-size');
  await gear(page).click();
  await expect(chosen(page,'Размер текста')).toHaveAccessibleName('Обычный');
  await expect(chosen(page,'Тема')).toHaveAccessibleName('Как на устройстве');
});
