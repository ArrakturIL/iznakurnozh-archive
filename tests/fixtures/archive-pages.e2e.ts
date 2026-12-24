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
    await expect(summary).toHaveText(/^Публикаций найдено: (\d+) · страница 1 из 2 Сначала недавно поступившие$/);
    const total=Number((await summary.textContent())!.match(/\d+/)![0]);
    expect(total).toBeGreaterThan(24);
    const pager=page.getByRole('navigation',{name:'Страницы каталога'});
    await expect(pager.getByRole('link',{name:'Страница 1'})).toHaveAttribute('aria-current','page');
    await expect(pager.getByRole('link',{name:/Назад/})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await pager.getByRole('link',{name:/Дальше/}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/archive' && url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2 Сначала недавно поступившие`);
    await expect(cards).toHaveCount(total-24);
    await expect(page.getByRole('navigation',{name:'Страницы каталога'}).getByRole('link',{name:'Страница 2'})).toHaveAttribute('aria-current','page');
    await expect(page.locator('#archive-results')).toBeFocused();
    await page.getByRole('navigation',{name:'Страницы каталога'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:shot(`archive-page2-${width}.jpg`),quality:70,scale:'css'});

    await cards.last().click();
    await page.getByRole('link',{name:'Вернуться к результатам'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2 Сначала недавно поступившие`);
  }
  // Filtering starts over from the first page; a page past the end shows the last one.
  await page.goto('/archive?page=2');
  const picker=page.locator('[data-archive-rubrics]');
  if (await picker.getAttribute('open') === null) await picker.locator('summary').click();
  await page.getByRole('link',{name:'История',exact:true}).click();
  await expect(page).toHaveURL(url=>!url.searchParams.has('page'));
  await page.goto('/archive?page=99');
  await expect(page.locator('#archive-results-summary')).toHaveText(/страница 2 из 2 Сначала недавно поступившие$/);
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

test('cards in a row share one height and the ruled lines run unbroken under the text',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 for(const path of ['/','/archive'])for(const width of [375,820,1280]){
  await page.setViewportSize({width,height:900});
  await page.goto(path);
  const cards=page.locator('.archive-card-grid .post-card');
  expect(await cards.count()).toBeGreaterThan(1);
  expect(await cards.locator('.post-card__photo').count()).toBeGreaterThan(0);
  await page.evaluate(()=>document.fonts.ready);
  const seen=await cards.evaluateAll(list=>list.map(card=>{
   const box=card.getBoundingClientRect(),rule=parseFloat(getComputedStyle(card,'::before').backgroundSize.split(' ')[1]);
   const top=box.top+card.clientTop+parseFloat(getComputedStyle(card,'::before').top);
   const parts=[...card.querySelectorAll('.post-card__head,small,.post-card__title,.post-card__excerpt')].filter(part=>part.getBoundingClientRect().height>0);
   return {
    top:Math.round(box.top),height:box.height,
    // An opaque plate behind the words would cut the lines off at the text edge.
    plates:parts.filter(part=>getComputedStyle(part).backgroundColor!=='rgba(0, 0, 0, 0)').map(part=>part.className||part.tagName),
    // Every text block starts and ends on a line, so a line never crosses the letters.
    drift:parts.flatMap(part=>{const r=part.getBoundingClientRect();return [r.top-top,r.bottom-top]}).map(y=>Math.abs(y-Math.round(y/rule)*rule)),
   };
  }));
  const rows=Map.groupBy(seen,card=>card.top);
  for(const row of rows.values()){
   const heights=row.map(card=>card.height);
   expect(Math.max(...heights)-Math.min(...heights),`${path} ${width}`).toBeLessThan(1);
  }
  expect(seen.flatMap(card=>card.plates),`${path} ${width}`).toEqual([]);
  expect(Math.max(...seen.flatMap(card=>card.drift)),`${path} ${width}`).toBeLessThan(1);
 }
});

test('a browser that darkens pages by force leaves both site themes as designed',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 await page.setViewportSize({width:1280,height:900});
 const cdp=await page.context().newCDPSession(page);
 for(const theme of ['light','dark']){
  await page.goto('/');
  await page.evaluate(value=>localStorage.setItem('iznakurnozh-theme',value),theme);
  await page.reload();
  await page.evaluate(()=>document.fonts.ready);
  const card=page.locator('.archive-card-grid .post-card').first();
  await card.scrollIntoViewIfNeeded();
  await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:false});
  const plain=await card.screenshot({scale:'css'});
  await cdp.send('Emulation.setAutoDarkModeOverride',{enabled:true});
  const forced=await card.screenshot({scale:'css'});
  expect(forced.equals(plain),theme).toBe(true);
 }
});

test('authors: searchable beyond the old cap with a side alphabet and place restored after a dossier',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 const {createClient}=await import('@libsql/client');
 const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
 const tag='authors-index-fixture-';
 const people=[
   ...Array.from({length:103},(_,i)=> 'Тестовый Артёмов '+String(i+1).padStart(3,'0')),
   'Тестовый Белов','Тестовый Бочаров','Последний Ёлкин','Тестовый Яковлев',
 ];
 try{
  await db.batch(people.flatMap((name,index)=>{
   const id=tag+String(index).padStart(3,'0');
   return [
    {sql:'INSERT INTO authors(id,display_name) VALUES(?,?)',args:[id,name]},
    {sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,?,?,'Текст','own','published','2026-01-01','stamp-user','2026-01-02')",args:[id,id,'Публикация '+name,name]},
   ];
  }),'write');
  await page.setViewportSize({width:375,height:800});
  await page.goto('/authors');
  const search=page.getByRole('searchbox',{name:'Поиск по участникам'});
  const cards=page.locator('.author-grid > li:visible');
  const index=page.getByRole('navigation',{name:'Алфавит участников'});
  await search.fill('елкин');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText('Последний Ёлкин');
  await search.fill('тестовый');
  await index.getByRole('link',{name:'Б',exact:true}).click();
  await expect(cards).toHaveCount(2);
  await expect(cards.first()).toContainText('Белов');
  await index.getByRole('link',{name:'А',exact:true}).click();
  await expect(cards).toHaveCount(103);
  const target=page.getByRole('link',{name:/Тестовый Артёмов 075/});
  await target.evaluate(el=>el.scrollIntoView({block:'center'}));
  const y=await page.evaluate(()=>scrollY);
  expect(y).toBeGreaterThan(900);
  await expect(index).toBeInViewport();
  // Playwright may scroll an element into view while preparing the click.
  // The return contract preserves the position when the user actually opens the card.
  await target.evaluate(link=>link.addEventListener('click',()=>{
   sessionStorage.setItem('playwright:author-click-top',String(link.getBoundingClientRect().top));
  },{capture:true,once:true}));
  await target.click();
  const anchorTop=await page.evaluate(()=>Number.parseFloat(sessionStorage.getItem('playwright:author-click-top')??''));
  expect(Number.isFinite(anchorTop)).toBe(true);

  await expect(page).toHaveURL(/\/authors\/.+/);
  await expect(page.getByRole('heading',{name:'Тестовый Артёмов 075'})).toBeVisible();
  await page.goBack();
  await expect(search).toHaveValue('тестовый');
  await expect(cards).toHaveCount(103);
  await expect.poll(async()=>Math.abs(((await target.boundingBox())?.y??-1000)-anchorTop)).toBeLessThan(28);
  await target.click();
  await page.locator('.crumbs').getByRole('link',{name:'Журнал учёта П.',exact:true}).click();
  await expect(search).toHaveValue('тестовый');
  await expect(target).toBeInViewport();
  for(const width of [375,1280]){
   await page.setViewportSize({width,height:850});
   await page.goto('/authors?q=тестовый&letter=Б');
   await expect(cards).toHaveCount(2);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   if(process.env.AUTHORS_INDEX_SHOTS)await page.screenshot({path:process.env.AUTHORS_INDEX_SHOTS+'/authors-'+width+'.png',scale:'css',animations:'disabled',style:'.cat-intro,astro-dev-toolbar{visibility:hidden!important}'});
  }
 }finally{
  await db.batch([{sql:'DELETE FROM articles WHERE id LIKE ?',args:[tag+'%']},{sql:'DELETE FROM authors WHERE id LIKE ?',args:[tag+'%']}],'write');
  db.close();
 }
});

test('register: two-line navigation, four filters, and a public dossier with zero articles',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 const {createClient}=await import('@libsql/client');
 const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
 try{
  await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('register-test-unpublished','участник-проверка','not-public@example.test','fixture')");
  for(const width of [375,1280]){
   await page.setViewportSize({width,height:850});
   await page.goto('/');
   const button=page.getByRole('link',{name:'Журнал учёта П.',exact:true});
   const [main,initial]=await button.locator(':scope > span').all();
   const [a,b]=await Promise.all([main.boundingBox(),initial.boundingBox()]);
   expect(b!.y).toBeGreaterThanOrEqual(a!.y+a!.height-1);
   expect(a!.height).toBeLessThan(22);
   expect(Math.abs(a!.x+a!.width/2-b!.x-b!.width/2)).toBeLessThan(2);
   await button.click();
   const group=page.getByRole('group',{name:'Кого показать'});
   const record=()=>page.locator('.author-grid > li:visible').filter({hasText:'участник-проверка'});
   await expect(group.getByRole('link')).toHaveCount(4);
   await expect(record()).toHaveCount(1);
   await group.getByRole('link',{name:'Авторы',exact:true}).click();
   await expect(record()).toHaveCount(0);
   await group.getByRole('link',{name:'Администрация',exact:true}).click();
   await expect(record()).toHaveCount(0);
   await group.getByRole('link',{name:'Пользователи',exact:true}).click();
   await expect(record()).toHaveCount(1);
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
   await record().getByRole('link').click();
   await expect(page.getByRole('heading',{name:'участник-проверка'})).toBeVisible();
   await expect(page.getByText('Опубликованных материалов пока нет.')).toBeVisible();
   await expect(page.getByRole('button',{name:'Показать почту'})).toHaveCount(0);
  }
 }finally{
  await db.execute("DELETE FROM users WHERE id='register-test-unpublished'");
  db.close();
 }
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

test('authors: the side index always names the alphabet of the letters in view',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 const {createClient}=await import('@libsql/client');
 const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
 const tag='authors-alphabet-fixture-';
 const people=[...'АБВГКМНОПСТ'].map(l=>'Тест '+l+'ров').concat([...'ABCDEFGHKMOPT'].map(l=>'Test '+l+'rown'));
 try{
  await db.batch(people.flatMap((name,index)=>{
   const id=tag+index;
   return [
    {sql:'INSERT INTO authors(id,display_name) VALUES(?,?)',args:[id,name]},
    {sql:"INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,?,?,'Текст','own','published','2026-01-01','stamp-user','2026-01-02')",args:[id,id,'Публикация '+name,name]},
   ];
  }),'write');
  const index=page.getByRole('navigation',{name:'Алфавит участников'});
  const russian=index.getByRole('group',{name:'Русские буквы'}),english=index.getByRole('group',{name:'Английские буквы'});
  for(const [width,height] of [[375,667],[1280,800]]){
   await page.setViewportSize({width,height});
   await page.goto('/authors');
   await expect(russian.getByRole('link',{name:'В',exact:true})).toBeVisible();
   await expect(english.getByRole('link',{name:'B',exact:true})).toBeVisible();
   // At any scroll position every letter fully in view belongs to the nearest mark above it.
   const wrong=await index.evaluate(async rail=>{
    const bad:string[]=[];
    for(let top=0;top<=rail.scrollHeight-rail.clientHeight;top+=20){
     rail.scrollTop=top;
     const box=rail.getBoundingClientRect();
     const marks=[...rail.querySelectorAll('.author-alphabet__mark')].map(el=>({text:el.textContent,y:el.getBoundingClientRect().top}));
     for(const link of rail.querySelectorAll<HTMLElement>('[data-author-letter]')){
      const letter=link.dataset.authorLetter!,r=link.getBoundingClientRect();
      if(!/\p{L}/u.test(letter)||r.top<box.top||r.bottom>box.bottom)continue;
      const mark=marks.filter(({y})=>y>=box.top-1&&y<=r.top+1).pop()?.text;
      if(mark!==(/\p{Script=Cyrillic}/u.test(letter)?'Рус':'Eng'))bad.push(top+':'+letter+':'+mark);
     }
    }
    return bad;
   });
   expect(wrong).toEqual([]);
   // Deep in the list the «Наверх» button shares the corner with the rail and must not take its last letter.
   await page.evaluate(()=>window.scrollTo({top:900,behavior:'instant'}));
   await expect(page.locator('[data-back-to-top]')).toBeVisible();
   expect(await index.evaluate(rail=>{
    rail.scrollTop=rail.scrollHeight;
    const last=[...rail.querySelectorAll('[data-author-letter]')].pop()!,r=last.getBoundingClientRect();
    return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)===last;
   }),'last letter at '+width).toBe(true);
   if(process.env.AUTHORS_INDEX_SHOTS)for(const theme of ['light','dark']){
    await index.evaluate((rail,to)=>{
     document.documentElement.dataset.theme=to;
     rail.scrollTop=rail.querySelectorAll<HTMLElement>('.author-alphabet__group')[2].offsetTop-250;
    },theme);
    await page.screenshot({path:process.env.AUTHORS_INDEX_SHOTS+'/alphabet-'+width+'-'+theme+'.png',animations:'disabled',style:'.cat-intro,astro-dev-toolbar{visibility:hidden!important}'});
   }
   await english.getByRole('link',{name:'B',exact:true}).click();
   await expect(page.locator('.author-grid > li:visible')).toHaveText([/Test Brown/]);
   await expect(english.getByRole('link',{name:'B',exact:true})).toHaveAttribute('aria-current','true');
   expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
 }finally{
  await db.batch([{sql:'DELETE FROM articles WHERE id LIKE ?',args:[tag+'%']},{sql:'DELETE FROM authors WHERE id LIKE ?',args:[tag+'%']}],'write');
  db.close();
 }
});
