import {test,expect} from '@playwright/test';
// Regression 2026-12-04: the global `.container{margin:0 auto}` reset the footer's top margin,
// so the footer line stuck to the last block of every page.
// Contents of a collapsed <details> still have a box, so only visible elements count.
for(const path of ['/','/archive','/authors','/about','/login','/register','/removal','/nonexistent-footer-check']){
 for(const width of [375,1280]){
  test(`footer keeps its distance from content: ${path} @${width}`,async({page})=>{
   await page.setViewportSize({width,height:900});
   await page.goto(path);
   const gap=await page.evaluate(()=>{
    const footer=document.querySelector('.site-footer')!,main=document.querySelector('main')!;
    const bottom=[...main.querySelectorAll('*')].filter(e=>(e as HTMLElement).offsetParent&&e.checkVisibility())
      .reduce((max,e)=>Math.max(max,e.getBoundingClientRect().bottom),main.getBoundingClientRect().top);
    return footer.getBoundingClientRect().top-bottom;
   });
   expect(gap).toBeGreaterThanOrEqual(48);
  });
 }
}
