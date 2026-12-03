import {test,expect} from '@playwright/test';
// Owner decision 2026-12-01: no visibly underlined links anywhere on the site.
for(const path of ['/','/archive','/archive/r/history','/authors','/about','/login','/register','/removal','/cabinet/new','/nonexistent-underline-check']){
 test(`no underlined links: ${path}`,async({page})=>{
  await page.goto(path);
  const underlined=await page.locator('a').evaluateAll(links=>links
    .filter(a=>(a as HTMLElement).offsetParent&&getComputedStyle(a).textDecorationLine.includes('underline'))
    .map(a=>a.textContent?.trim().slice(0,30)));
  expect(underlined).toEqual([]);
 });
}
