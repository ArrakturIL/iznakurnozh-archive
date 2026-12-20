import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
for(const theme of ['light','dark'])for(const width of [375,768,1280]){
 test(`component showcase ${theme} ${width}`,async({page},testInfo)=>{
  await page.setViewportSize({width,height:900});
  await page.addInitScript(t=>localStorage.setItem('iznakurnozh-theme',t),theme);
  await page.goto('/dev/components');
  await expect(page.getByRole('heading',{name:'Компоненты интерфейса'})).toBeVisible();
  await expect(page.getByRole('main').locator('.ui-button')).toHaveCount(18);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const result=await new AxeBuilder({page}).analyze();
  expect(result.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);
  await page.getByRole('textbox',{name:'Заголовок (обязательно)'}).focus();
  await expect(page.locator('#example-title')).toBeFocused();
  const path=`test-results/design-foundation/components-${width}-${theme}.jpg`;
  await page.screenshot({path,fullPage:true,quality:45});await testInfo.attach('components',{path,contentType:'image/jpeg'});
 });
}
