import {test,expect} from '@playwright/test';
test('author cards agree with publication counts',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.goto('/authors');
 for(const [n,expected] of [[1,'1 публикация'],[3,'3 публикации'],[5,'5 публикаций']] as const){
  await expect(page.locator('.author-card').filter({has:page.getByText('Автор склонений '+n,{exact:true})})).toContainText(expected);
 }
});
