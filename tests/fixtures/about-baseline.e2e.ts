import {test} from '@playwright/test';
import {join} from 'node:path';
test('original about screenshots',async({page})=>{
 for(const width of [375,1280])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});await page.goto('/about');
  await page.evaluate(value=>{localStorage.setItem('iznakurnozh-theme',value);document.documentElement.dataset.theme=value;},theme);
  for(const quality of [65,45,30,15]){
   const image=await page.locator('main').screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR!,'pages-before-'+width+'-'+theme+'.jpg'),quality,scale:'css'});
   if(image.length<=300000)break;
   if(quality===15)throw Error('Screenshot exceeds 300 KB');
  }
 }
});
