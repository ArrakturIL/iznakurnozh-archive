import {test,expect,type Page} from '@playwright/test';
import {join} from 'node:path';
const shot=(name:string)=>join(process.env.STAMP_SCREENSHOT_DIR!,name);

test('home stays short and the catalogue pages through every post',async({page,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:850});
    await page.goto('/');
    await expect(page.locator('.archive-card-grid .post-card')).toHaveCount(6);
    const more=page.getByRole('link',{name:/^Весь архив: \d+ документ/});
    await expect(more).toHaveAttribute('href','/archive');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await more.scrollIntoViewIfNeeded();
    await page.screenshot({path:shot(`home-${width}.jpg`),quality:70,scale:'css'});

    await page.goto('/archive');
    const cards=page.locator('.archive-card-grid .post-card');
    await expect(cards).toHaveCount(24);
    const summary=page.locator('#archive-results-summary');
    await expect(summary).toHaveText(/^Публикаций найдено: (\d+) · страница 1 из 2$/);
    const total=Number((await summary.textContent())!.match(/\d+/)![0]);
    expect(total).toBeGreaterThan(24);
    const pager=page.getByRole('navigation',{name:'Страницы каталога'});
    await expect(pager.getByRole('link',{name:'Страница 1'})).toHaveAttribute('aria-current','page');
    await expect(pager.getByRole('link',{name:/Назад/})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await pager.getByRole('link',{name:/Дальше/}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/archive' && url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2`);
    await expect(cards).toHaveCount(total-24);
    await expect(page.getByRole('navigation',{name:'Страницы каталога'}).getByRole('link',{name:'Страница 2'})).toHaveAttribute('aria-current','page');
    await expect(page.locator('#archive-results')).toBeFocused();
    await page.getByRole('navigation',{name:'Страницы каталога'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:shot(`archive-page2-${width}.jpg`),quality:70,scale:'css'});

    await cards.last().click();
    await page.getByRole('link',{name:'Вернуться к результатам'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2`);
  }
  // Filtering starts over from the first page; a page past the end shows the last one.
  await page.goto('/archive?page=2');
  const picker=page.locator('[data-archive-rubrics]');
  if (await picker.getAttribute('open') === null) await picker.locator('summary').click();
  await page.getByRole('link',{name:'История',exact:true}).click();
  await expect(page).toHaveURL(url=>!url.searchParams.has('page'));
  await page.goto('/archive?page=99');
  await expect(page.locator('#archive-results-summary')).toHaveText(/страница 2 из 2$/);
});

async function snapshot(page:Page,name:string){
 const dir=process.env.PUBLIC_LAYOUT_EVIDENCE??process.env.STAMP_SCREENSHOT_DIR;
 if(dir)await page.screenshot({path:join(dir,'public-layout-'+name+'.png'),fullPage:!name.startsWith('archive-'),scale:'css',animations:'disabled'});
}

for(const width of [375,412,1363])test('public layout stays consistent at '+width,async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 test.setTimeout(90_000);
 await page.setViewportSize({width,height:936});
 for(const config of [
  {url:'/contact',name:'contact',field:'#c-name',button:'[data-contact-controls] button[type=submit]'},
  {url:'/removal',name:'removal',field:'#r-note',button:'[data-removal-controls] button[type=submit]'},
  {url:'/removal/appeal',name:'status',field:'#claim-code',button:'[data-claim-check]'}
 ]){
  await page.goto(config.url);
  const control=page.locator(config.button);
  await expect(control).toBeEnabled();
  await snapshot(page,config.name+'-'+width);
  const [field,button]=await Promise.all([page.locator(config.field).boundingBox(),control.boundingBox()]);
  if(!field||!button)throw new Error(config.name+' controls not rendered');
  expect.soft(button.y-field.y-field.height,config.name+' action gap').toBeGreaterThanOrEqual(12);
  expect.soft(button.height,config.name+' action height').toBeGreaterThanOrEqual(44);
  if(width<641)expect.soft(Math.abs(button.width-field.width),config.name+' mobile action width').toBeLessThan(1);
  if(config.name==='contact'&&width<641){
   const jump=page.getByRole('link',{name:'К форме сообщения'});
   await expect.soft(jump).toBeVisible({timeout:1000});
   if(await jump.isVisible()){
    await jump.click();
    await expect(page).toHaveURL(/#contact-h$/);
    await expect(page.locator('#contact-h')).toBeInViewport();
   }
  }
 }
 await page.goto('/archive');
 await expect(page.locator('.post-card').first()).toBeVisible();
 await snapshot(page,'archive-'+width);
 await expect.soft(page.locator('#live-query')).toHaveAttribute('placeholder','Название, текст, автор',{timeout:1000});
 if(width===1363){
  const rows=await page.locator('.archive-rubrics__tabs a').evaluateAll(tabs=>tabs.map(tab=>Math.round(tab.getBoundingClientRect().top)));
  expect.soft(new Set(rows).size,'all catalogue tabs fit on one desktop row').toBe(1);
 }
 const footerLinks=await page.locator('footer a').evaluateAll(links=>links.map(a=>Math.round(a.getBoundingClientRect().top)));
 expect.soft(new Set(footerLinks).size,'footer actions stay together').toBe(1);
 expect.soft(await page.evaluate(()=>document.documentElement.scrollWidth),'archive fits mobile width').toBeLessThanOrEqual(width);
 await page.goto('/authors/stamp-test');
 await expect(page.locator('.profile-publications__item').first()).toBeVisible();
 await snapshot(page,'authors-'+width);
 const rubric=page.locator('.profile-publications__item small').first();
 const rubricOwnLine=await rubric.evaluate(el=>el.getBoundingClientRect().top>=el.previousElementSibling!.getBoundingClientRect().bottom+3);
 expect.soft(rubricOwnLine,'rubric separated from title').toBe(true);
 await page.goto('/404');
 await snapshot(page,'404-'+width);
 const [query,go]=await Promise.all([page.locator('.terminal input').boundingBox(),page.locator('.terminal button[type=submit]').boundingBox()]);
 if(!query||!go)throw new Error('404 search controls not rendered');
 expect.soft(Math.abs(query.y+query.height/2-go.y-go.height/2),'404 search aligns on one row').toBeLessThan(4);
});

test('public dossiers and the About contact block retain their section spacing',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 for(const width of [375,412,800,1280]){
  await page.setViewportSize({width,height:900});
  await page.goto('/about');
  const body=page.locator('[data-about-body]');
  const paragraph=body.locator('p, ul').last();
  const contact=page.locator('.about-actions .request').first();
  const [bodyBox,paragraphBox,cardBox]=await Promise.all([body.boundingBox(),paragraph.boundingBox(),contact.boundingBox()]);
  if(!bodyBox||!paragraphBox||!cardBox)throw new Error('About sections not rendered');
  if(width<928){
   expect.soft(Math.round(cardBox.y-paragraphBox.y-paragraphBox.height),width+' About mobile gap').toBe(24);
  }else{
   expect.soft(Math.round(cardBox.y-bodyBox.y),'desktop card stays aligned with the text column').toBe(0);
  }
  await page.goto('/authors');
  const publicPath=await page.locator('.author-card').filter({has:page.getByText('Архивный Автор',{exact:true})}).getAttribute('href');
  if(!publicPath)throw new Error('Archived author fixture missing');
  for(const path of [publicPath,'/authors/stamp-test']){
   await page.goto(path);
   const [crumb,dossier]=await Promise.all([page.locator('.crumbs').boundingBox(),page.locator('.profile-dossier').boundingBox()]);
   if(!crumb||!dossier)throw new Error('Dossier not rendered: '+path);
   expect.soft(Math.round(dossier.y-crumb.y-crumb.height),width+' dossier breadcrumb gap '+path).toBe(16);
  }
 }
});

test('illustrated home cards do not stretch their text-only neighbors',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.setViewportSize({width:1280,height:900});
 await page.goto('/');
 const cards=page.locator('.archive-card-grid .post-card');
 await expect(cards).toHaveCount(6);
 expect(await cards.locator('.post-card__photo').count()).toBeGreaterThan(0);
 const blank=await cards.evaluateAll(list=>list.map(card=>{
  const meta=card.querySelector('.post-card__excerpt')!;
  return Math.round(card.getBoundingClientRect().bottom-meta.getBoundingClientRect().bottom);
 }));
 expect(Math.max(...blank)).toBeLessThanOrEqual(54);
});

test('catalogue date and direction change result order and survive return',async({page,browserName})=>{
  test.skip(browserName!=='chromium');
  for(const width of [320,375,1024,1280]){
    await page.setViewportSize({width,height:900});
    await page.goto('/archive?q='+encodeURIComponent('Пост из группы'));
    const cards=page.locator('.archive-card-grid .post-card');
    await expect(cards.first()).toContainText('Пост из группы 2');
    const details=page.locator('[data-archive-extra]');
    if(await details.getAttribute('open')===null)await details.locator('summary').click();
    await page.getByRole('radio',{name:'Дате оригинала'}).check();
    await page.locator('.archive-search button[type="submit"]').click();
    await expect(page).toHaveURL(url=>url.searchParams.get('date')==='original');
    await expect(cards.first()).toContainText('Пост из группы 1');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await details.scrollIntoViewIfNeeded();
    await page.screenshot({path:shot('archive-order-'+width+'.png'),scale:'css',style:'.cat-intro{visibility:hidden!important}'});
    await page.getByRole('radio',{name:'Сначала старые'}).check();
    await page.locator('.archive-search button[type="submit"]').click();
    await expect(cards.first()).toContainText('Пост из группы 2');
    await cards.first().click();
    await page.getByRole('link',{name:'Вернуться к результатам'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('date')==='original'&&url.searchParams.get('sort')==='old');
    await expect(cards.first()).toContainText('Пост из группы 2');
  }
});
