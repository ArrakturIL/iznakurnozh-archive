import {test,expect} from '@playwright/test';
import {createClient} from '@libsql/client';
const id='00000000-0000-4000-8000-000000000077',title='Пиво из бочки или из бутылки?';
test('the «Наверх» button never covers the footer',async({page,browserName})=>{
  test.skip(browserName!=='chromium');
  for(const [width,height] of [[360,740],[375,667],[390,844],[768,1024],[1280,800]])for(const path of ['/','/archive','/authors']){
    await page.setViewportSize({width,height});
    await page.goto(path);
    await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
    const button=page.locator('[data-back-to-top]');
    await expect(button).toBeInViewport({ratio:1});
    await expect.poll(async()=>{
      const box=(await button.boundingBox())!;
      return page.locator('.site-footer').evaluate((footer,b)=>{
        const covered=[],walker=document.createTreeWalker(footer,NodeFilter.SHOW_TEXT),range=document.createRange();
        while(walker.nextNode()){
          if(!walker.currentNode.textContent!.trim())continue;
          range.selectNodeContents(walker.currentNode);
          for(const r of range.getClientRects())if(r.left<b.x+b.width&&r.right>b.x&&r.top<b.y+b.height&&r.bottom>b.y)covered.push(walker.currentNode.textContent);
        }
        return covered;
      },box);
    },{message:path+' at '+width}).toEqual([]);
  }
});
test('the archive says how it is ordered',async({page})=>{
  const order=page.locator('[data-archive-order]');
  for(const [query,label] of [['','Сначала недавно поступившие'],['?sort=old','Сначала давно поступившие'],['?date=original','Сначала новые по дате оригинала'],['?date=original&sort=old','Сначала старые по дате оригинала']]){
    await page.goto('/archive'+query);await expect(order).toHaveText(label);
  }
  await page.goto('/archive?q=ыывфыв');await expect(order).toHaveCount(0);
});
test('a title repeated by the text is shown once, a glued bracket keeps its word',async({page,browserName})=>{
  test.skip(browserName!=='chromium');
  const db=createClient({url:process.env.STAMP_TEST_DB!});
  try{
    await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,'Автор проверки',?,'own','published','2025-01-01','media-staff','2025-01-02')",args:[id,title,title+'\n\nПервый абзац. Базы Латвии (http://example.org/Latvia/)и другие.']});
    await page.goto('/archive/p/'+id);
    await expect(page.getByRole('heading',{level:1})).toHaveText(title);
    const text=page.locator('.article-body');
    await expect(text).not.toContainText(title);
    await expect(text).toContainText(/^\s*Первый абзац\. Базы Латвии \(.*\)и другие\./);
    await expect(text.locator('a[href="http://example.org/Latvia/"]')).toHaveCount(1);
    await page.goto('/archive?q='+encodeURIComponent(title));
    await expect(page.locator('.post-card__excerpt')).toHaveText(/^Первый абзац/);
  }finally{await db.execute({sql:'DELETE FROM articles WHERE id=?',args:[id]});db.close();}
});
test('the sign-in page text has no stray comma',async({page})=>{
  await page.goto('/login');
  await expect(page.getByText('собственных материалов в личном кабинете')).toBeVisible();
});
