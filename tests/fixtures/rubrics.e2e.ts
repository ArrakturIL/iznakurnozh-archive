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
      await expect(page.getByRole('main').getByRole('heading',{level:1})).toHaveText('История');
      await page.screenshot({path:'test-results/screenshots/rubric-page-'+width+'-'+theme+'.jpg',quality:72,scale:'css'});
    }
  }
});

test('catalogue dates agree with year filters and invalid rubric queries are explicit',async({page,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:850});
    await page.goto('/archive?year=2026');
    await expect(page.getByRole('textbox',{name:'Год оригинала'})).toHaveValue('2026');
    await expect(page.getByRole('group',{name:'Порядок поступления в архив'})).toBeVisible();
    const withSource=page.getByRole('link').filter({has:page.getByRole('heading',{name:'Иллюстрации для проверки'})});
    await expect(withSource.locator('time')).toHaveText('Источник: 29 ноября 2026');
    await expect(withSource.locator('time')).toHaveAttribute('datetime','2026-11-29');
    await page.goto('/archive?year=2026&q=Тестовый материал');
    await expect(page.locator('.post-card time')).toHaveText('В архиве с 2 января 2026');
  }
  const unknown=await page.goto('/archive?rubric=unknown');
  expect(unknown?.status()).toBe(200);
  await expect(page.getByRole('heading',{name:'Рубрика не найдена.'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Сбросить фильтры'})).toBeVisible();
  await page.goto('/cabinet/new');
  await expect(page.getByRole('link',{name:'Войти в архив'})).toHaveAttribute('href','/login');
  await expect(page.getByRole('textbox',{name:/Заголовок/})).toBeDisabled();
});
