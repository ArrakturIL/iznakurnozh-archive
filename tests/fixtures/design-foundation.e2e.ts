import {test,expect} from '@playwright/test';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
// Disposable SQLite only, on both revisions. No live accounts or credentials.
test('foundation before and after evidence',async({page})=>{
 const dir=process.env.STAMP_SCREENSHOT_DIR!;mkdirSync(dir,{recursive:true});
 const cases=[
  {id:'AU01',path:'/removal',selector:'.request__btn',width:375},
  {id:'P01',path:'/archive/p/00000000-0000-4000-8000-000000000011',selector:'.case__tab',width:375},
  {id:'H01',path:'/',selector:'.site-header',width:375},
  {id:'H02',path:'/',selector:'.site-header',width:1280},
  {id:'G01',path:'/archive',selector:'.post-card',width:375},
 ];
 for(const c of cases)for(const theme of ['light','dark']){
  await page.setViewportSize({width:c.width,height:900});await page.goto(c.path);
  await page.evaluate(t=>{localStorage.setItem('iznakurnozh-theme',t);document.documentElement.dataset.theme=t;},theme);
  await page.evaluate(()=>document.fonts.ready);
  const target=page.locator(c.selector).first();await expect(target).toBeVisible();
  await target.scrollIntoViewIfNeeded();if(c.id==='G01')await target.focus();
  const box=(await target.boundingBox())!;const viewport=page.viewportSize()!;
  const x=Math.max(0,box.x-6),y=Math.max(0,box.y-6);
  const clip={x,y,width:Math.min(viewport.width-x,box.width+12),height:box.height+12};
  for(const quality of [65,45,25]){
   const image=await page.screenshot({path:join(dir,`${c.id}-${theme}.jpg`),type:'jpeg',clip,quality,scale:'css',animations:'disabled'});
   if(image.length<=120000)break;
   if(quality===25)throw Error('Evidence image exceeds 120 KB');
  }
 }
});
