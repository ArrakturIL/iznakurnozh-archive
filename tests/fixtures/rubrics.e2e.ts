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
  await expect(page.getByRole('link',{name:'Весь архив'})).toHaveAttribute('href','/archive');
  for(const width of [375,1280]) {
    for(const theme of ['light','dark']){
      await page.setViewportSize({width,height:850});
      await page.addInitScript(value=>localStorage.setItem('iznakurnozh-theme',value),theme);
      await page.goto('/archive?year=2026&sort=old');
      const picker=page.locator('[data-archive-rubrics]');
      if (await picker.getAttribute('open') === null) await picker.locator('summary').click();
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

test('archive explains invalid years and empty rubrics, then restores filtered results from an article',async({page,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  await page.setViewportSize({width:375,height:850});
  await page.goto('/archive?year=20xy');
  const year=page.getByRole('textbox',{name:'Год оригинала'});
  await expect(year).toHaveAttribute('aria-invalid','true');
  await expect(page.getByText('Укажи год четырьмя цифрами.')).toBeVisible();
  await expect(page.getByText(/Публикаций найдено:/)).toHaveCount(0);
  await page.goto('/archive');
  await page.getByText('Ещё: год оригинала и порядок').click();
  await year.fill('20xy');
  await page.getByRole('button',{name:'Искать'}).click();
  await expect(page).toHaveURL(url=>url.searchParams.get('year')==='20xy');
  await expect(year).toBeFocused();
  await expect(year).toHaveAccessibleDescription(/Укажи год четырьмя цифрами/);
  await page.goto('/archive/r/physics');
  await expect(page.getByRole('heading',{name:'В этой рубрике пока нет материалов.'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Весь архив'})).toHaveAttribute('href','/archive');
  const results='/archive?rubric=history&q=иллюстрации&year=2026&sort=old';
  await page.goto(results);
  await expect(page.getByRole('status').filter({hasText:'Публикаций найдено: 1'})).toBeVisible();
  await page.locator('.archive-card-grid .post-card').click();
  await expect(page.getByRole('heading',{name:'Иллюстрации для проверки'})).toBeVisible();
  await page.getByRole('link',{name:'Вернуться к результатам'}).click();
  await expect(page).toHaveURL(url=>url.pathname==='/archive' && url.searchParams.toString()===new URL('https://localhost:4322'+results).searchParams.toString());
  await expect(page.locator('#archive-results')).toBeFocused();
  await expect(page.locator('#archive-results')).toHaveAccessibleDescription('Публикаций найдено: 1');
  await page.getByRole('searchbox',{name:'Поиск'}).fill('нетсовпадений');
  await page.getByRole('button',{name:'Искать'}).click();
  await expect(page.locator('#archive-results')).toBeFocused();
  await expect(page.locator('#archive-results')).toHaveAccessibleDescription('Публикаций найдено: 0');
  await expect(page.getByRole('status').filter({hasText:'Публикаций найдено: 0'})).toBeVisible();
  const missing=await page.goto('/archive/p/00000000-0000-4000-8000-000000000404');
  expect(missing?.status()).toBe(404);
  await expect(page.getByText('Публикация не найдена либо была скрыта.')).toBeVisible();
});

test('rubrics use the archive button style and share a panel with search',async({page,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  for(const [width,theme] of [[320,'dark'],[375,'dark'],[412,'light'],[1363,'dark']] as const){
    await page.setViewportSize({width,height:850});
    await page.emulateMedia({colorScheme:theme});
    await page.goto('/archive');
    await expect(page.locator('html')).toHaveAttribute('data-theme',theme);
    const picker=page.locator('[data-archive-rubrics]');
    const summary=picker.locator('summary');
    if(width<641){
      await expect(picker).not.toHaveAttribute('open');
      await summary.focus();
      await summary.press('Enter');
    }
    await expect(picker).toHaveAttribute('open','');
    const links=picker.locator('.archive-rubrics__tabs a');
    await expect(links).toHaveCount(10);
    const active=picker.locator('a[aria-current="page"]');
    await expect(active).toHaveText('Все рубрики');
    const query=page.getByRole('button',{name:'Искать'});
    await expect(active).toHaveCSS('background-color',await query.evaluate(el=>getComputedStyle(el).backgroundColor));
    const sizes=await links.evaluateAll(items=>items.map(el=>{
      const style=getComputedStyle(el);
      return {label:el.textContent,height:el.getBoundingClientRect().height,bottom:parseFloat(style.borderBottomWidth),fits:el.scrollWidth<=el.clientWidth};
    }));
    expect(sizes.filter(size=>size.height<44||size.bottom<0.9||!size.fits),`rubrics at ${width}px`).toEqual([]);
    const block=await picker.evaluate(el=>{
      const panel=el.closest('.archive-folder')!;
      const content=panel.getBoundingClientRect();
      const nav=el.getBoundingClientRect();
      return {inset:nav.left-content.left,hasSearch:!!panel.querySelector('form.archive-search')};
    });
    expect(block.inset).toBeGreaterThanOrEqual(12);
    expect(block.hasSearch).toBe(true);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await summary.evaluate(el=>(el as HTMLElement).blur());
    await page.screenshot({path:`test-results/screenshots/rubrics-panel-${width}-${theme}.png`,scale:'css'});
  }
});
