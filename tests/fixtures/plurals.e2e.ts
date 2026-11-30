import {test,expect} from '@playwright/test';
test('author cards agree with publication counts',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.goto('/authors');
 for(const [n,expected] of [[1,'1 публикация'],[3,'3 публикации'],[5,'5 публикаций']] as const){
  await expect(page.locator('.author-card').filter({has:page.getByText('Автор склонений '+n,{exact:true})})).toContainText(expected);
 }
});

test('public dossier and own profile preview agree with three publications',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.goto('/authors/stamp-test');
 await expect(page.locator('.profile-dossier__stats dd').first()).toHaveText('3 публикации');
 await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true}]);
 await page.goto('/cabinet/profile');
 await expect(page.locator('.profile-dossier__stats dd').first()).toHaveText('3 публикации');
});
