import {test,expect} from '@playwright/test';
// Permanent, inexpensive geometry guard. No credentials or live database required.
for(const path of ['/','/archive','/archive/r/history','/authors','/about','/login','/register','/removal','/cabinet/new','/nonexistent-overflow-check']){
 test(`375px horizontal overflow: ${path}`,async({page})=>{
  await page.setViewportSize({width:375,height:900});await page.goto(path);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  const overflow=await page.locator('.cabinet-tabs,.ui-folder__tabs,.ui-segmented__options').evaluateAll(rows=>rows.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.className));
  expect(overflow).toEqual([]);
 });
}
