import {test,expect,type Page} from '@playwright/test';
import {createClient} from '@libsql/client';

const origin='https://localhost:4322',signature='Автор подзаголовка';
const title='От чего зависит пол аллигатора',subtitle='Кипер-рептологист и квакодил';
const db=()=>createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
test.afterEach(async()=>{
 const client=db(),own=`(SELECT id FROM articles WHERE attributed_author_name='${signature}')`;
 try{
  await client.batch(["DELETE FROM article_edit_media WHERE edit_id IN (SELECT id FROM article_edits WHERE article_id IN "+own+")",
   ...['article_edits','article_revisions','reviews','provenance','article_notice_reads'].map(table=>`DELETE FROM ${table} WHERE article_id IN ${own}`),
   `DELETE FROM articles WHERE attributed_author_name='${signature}'`],'write');
 }finally{client.close();}
});
const size=(page:Page,selector:string)=>page.locator(selector).first().evaluate(el=>parseFloat(getComputedStyle(el).fontSize));
const cards=(page:Page)=>page.locator('.post-card').filter({hasText:signature});

test('a subtitle written in the editor stands under the title, smaller than it and larger than the text',async({page,context})=>{
 test.setTimeout(90000);
 await context.addCookies([{name:'__Host-izna_session',value:process.env.PRESENCE_TEST_OWNER_SESSION!,url:origin,secure:true,httpOnly:true}]);
 await page.goto('/cabinet/new');
 await expect(page.locator('form[data-article-ready=true]')).toBeVisible();
 await page.getByLabel('Заголовок',{exact:false}).first().fill(title);
 await page.locator('#article-subtitle').fill(subtitle);
 await page.locator('#article-author').fill(signature);
 await page.locator('#rubric').selectOption('biomed');
 await page.getByText('Я автор текста').click();
 await page.locator('#article-text').fill(subtitle+'\n\nПервый абзац статьи.');
 await page.locator('[data-publish-rights] input').check();
 await page.locator('[data-submit-article]').click();
 await expect(page).not.toHaveURL(/cabinet\/new/);
 const client=db();
 const id=String((await client.execute({sql:'SELECT id FROM articles WHERE attributed_author_name=?',args:[signature]})).rows[0].id);client.close();
 for(const width of [375,1280]){
  await page.setViewportSize({width,height:900});
  await page.goto('/archive/p/'+id);
  await expect(page.getByRole('heading',{level:1})).toHaveText(title);
  await expect(page.locator('.post__subtitle')).toHaveText(subtitle);
  await expect(page.locator('.article-body')).toHaveText(/^\s*Первый абзац статьи\.\s*$/);
  const [head,sub,text]=await Promise.all(['.post__title','.post__subtitle','.article-body'].map(selector=>size(page,selector)));
  expect(sub,width+' below the title').toBeLessThan(head);expect(sub,width+' above the text').toBeGreaterThan(text);
 }
 await page.goto('/cabinet/articles/'+id);
 await expect(page.getByText('Подзаголовок: '+subtitle)).toBeVisible();
});

test('catalogue cards carry only author, date, rubric, title and subtitle; the text opens with the article',async({page,browserName})=>{
 test.skip(browserName!=='chromium');
 const client=db();
 const long='Михаил Афанасьевич Булгаков и его бессмертный и бесконечный роман';
 for(const [n,name,sub,rubric] of [[1,title,subtitle,'biomed'],[2,'Кто такой Воланд и откуда это имя',long,null],[3,'Статья без подзаголовка',null,'history']] as const)
  await client.execute({sql:"INSERT INTO articles(id,submitter_id,title,subtitle,attributed_author_name,body,rubric_slug,rights_status,status,rights_verified_at,rights_verified_by,published_at,source_published_at) VALUES(?,'stamp-user',?,?,?,'Скрытый под катом текст',?,'own','published','2026-01-01','media-staff',?,'2017-03-12')",args:['00000000-0000-4000-8000-0000000006e'+n,name,sub,signature,rubric,'2030-01-0'+n]});
 client.close();
 for(const path of ['/','/archive'])for(const width of [320,375,820,1280]){
  await page.setViewportSize({width,height:900});await page.goto(path);
  await expect(cards(page)).toHaveCount(3);
  await page.evaluate(()=>document.fonts.ready);
  await expect(cards(page).nth(1).locator('.post-card__subtitle')).toHaveText(long);
  await expect(cards(page).nth(0).locator('.post-card__subtitle')).toHaveCount(0);
  expect(await cards(page).nth(2).evaluate(card=>[...card.children].map(part=>part.className))).toEqual(['post-card__head','post-card__rubric','post-card__title','post-card__subtitle']);
  await expect(cards(page).nth(2).locator('.post-card__rubric')).toHaveText('Биомед');
  await expect(cards(page).nth(1).locator('.post-card__rubric')).toHaveText('Без рубрики');
  await expect(page.locator('.post-card').filter({hasText:'Скрытый под катом текст'})).toHaveCount(0);
  const [head,sub,small]=await Promise.all(['.post-card__title','.post-card__subtitle','.post-card__head'].map(selector=>size(page,selector)));
  expect(sub).toBeLessThan(head);expect(sub).toBeGreaterThan(small);
  // Every text block starts and ends on a ruled line.
  const drift=await cards(page).evaluateAll(list=>list.flatMap(card=>{
   const lines=getComputedStyle(card,'::before'),rule=parseFloat(lines.backgroundSize.split(' ')[1]),top=card.getBoundingClientRect().top+card.clientTop+parseFloat(lines.top);
   return [...card.children].flatMap(part=>{const r=part.getBoundingClientRect();return [r.top-top,r.bottom-top];}).map(y=>Math.abs(y-Math.round(y/rule)*rule));
  }));
  expect(Math.max(...drift),`${path} ${width}`).toBeLessThan(1);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
 }
 await page.goto('/archive?q='+encodeURIComponent('КВАКОДИЛ'));
 await expect(page.locator('.post-card')).toHaveCount(1);
 await page.locator('.post-card').click();
 await expect(page.locator('.article-body')).toContainText('Скрытый под катом текст');
});
