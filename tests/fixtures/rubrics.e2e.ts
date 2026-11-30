import {test,expect} from '@playwright/test';

test('author files a rubric and the archive serves its index card',async({page,context,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  const origin='https://localhost:4322';
  await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:origin,secure:true,httpOnly:true}]);
  const fields={title:'Проверка рубрики',body:'Текст статьи',author:'Автор',rightsStatus:'own'};
  const request=page.request;
  const post=async(path:string,data:object)=>request.post(path,{headers:{origin},data});
  const created=await post('/api/articles',fields);
  expect(created.status()).toBe(201);
  const {article}=await created.json();
  const submit='/api/articles/'+article.id+'/submit';
  const missing=await post(submit,{version:1});
  expect(missing.status()).toBe(400);
  expect((await missing.json()).error).toBe('Выберите рубрику.');
  expect((await request.patch('/api/articles/'+article.id,{headers:{origin},data:{...fields,version:1,rubricSlug:'history'}})).status()).toBe(200);
  expect((await post(submit,{version:2})).status()).toBe(200);
  const unknown=await page.goto('/archive/r/unknown');
  expect(unknown?.status()).toBe(404);
  expect(unknown?.headers()['x-robots-tag']).toContain('noindex');
  for(const width of [375,1280]) {
    for(const theme of ['light','dark']){
      await page.setViewportSize({width,height:850});
      await page.addInitScript(value=>localStorage.setItem('iznakurnozh-theme',value),theme);
      await page.goto('/archive?year=2026&sort=old');
      await page.getByRole('link',{name:'История',exact:true}).click();
      expect(new URL(page.url()).searchParams.get('year')).toBe('2026');
      expect(new URL(page.url()).searchParams.get('sort')).toBe('old');
      await expect(page.locator('.rubric-tabs [aria-current]')).toHaveText('История');
      await page.screenshot({path:'test-results/screenshots/rubrics-'+width+'-'+theme+'.jpg',quality:72,scale:'css'});
      const response=await page.goto('/archive/r/history');
      expect(response?.status()).toBe(200);
      await expect(page.locator('h1')).toHaveText('История');
      await page.screenshot({path:'test-results/screenshots/rubric-page-'+width+'-'+theme+'.jpg',quality:72,scale:'css'});
    }
  }
});
