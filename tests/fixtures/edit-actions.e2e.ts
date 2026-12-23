import {test,expect,type Page,type Locator} from '@playwright/test';
const origin='https://localhost:4322';
const cookie=(value:string)=>[{name:'__Host-izna_session',value,url:origin,secure:true,httpOnly:true}];
const box=async(target:Locator)=>{const b=await target.boundingBox();expect(b).not.toBeNull();return b!;};
const middle=(b:{y:number;height:number})=>b.y+b.height/2;
async function shot(page:Page,target:Locator,name:string){
  const dir=process.env.EDIT_ACTIONS_SCREENSHOT_DIR;
  if(dir&&test.info().project.name==='chromium')await target.screenshot({path:dir+'/'+name+'-'+page.viewportSize()!.width+'.png'});
}
const fields=(title:string)=>({title,author:'Автор кнопок',rubricSlug:'history',body:'Текст для проверки кнопок.',rightsStatus:'own'});

test('edit of a published article: one row in the editor, every decision in review',async({page,context})=>{
  test.setTimeout(90000);
  await context.addCookies(cookie(process.env.PRESENCE_TEST_OWNER_SESSION!));
  const req=page.request,headers={origin};
  let article=(await (await req.post('/api/articles',{headers,data:fields('Правка владельца')})).json()).article;
  const id=article.id;
  article=(await (await req.post('/api/articles/'+id+'/submit',{headers,data:{version:article.version}})).json()).article;
  expect((await req.post('/api/moderation/'+id+'/decision',{headers,data:{version:article.version,action:'approved',reason:'Права подтверждены.',rightsConfirmed:true}})).status()).toBe(200);

  await page.goto('/cabinet/articles/'+id);
  await page.locator('[data-edit-action="open"]').click();
  await expect(page).toHaveURL(/\/cabinet\/new\?id=/);
  const actions=page.locator('[data-edit-actions]'),discard=page.getByRole('button',{name:'Отменить правку'});
  // The link would lead to the page the author is already on.
  await expect(page.getByRole('link',{name:'Открыть правку'})).toHaveCount(0);
  for(const width of [360,375,392,1280]){
    await page.setViewportSize({width,height:900});
    const label=await box(actions.locator('p')),button=await box(discard),panel=await box(page.locator('.cabinet-editor'));
    expect(Math.abs(middle(label)-middle(button)),'status and button share a row at '+width).toBeLessThanOrEqual(2);
    expect(panel.y-(button.y+button.height),'gap before the editor at '+width).toBeGreaterThanOrEqual(12);
  }
  await page.setViewportSize({width:392,height:900});await shot(page,page.locator('.account-shell'),'editor');

  // On the article page the link is needed; the buttons stand under the status in one row, or as an even stack on the narrowest phones.
  await page.goto('/cabinet/articles/'+id);
  const open=page.getByRole('link',{name:'Открыть правку'});
  for(const width of [360,392,1280]){
    await page.setViewportSize({width,height:900});
    const label=await box(actions.locator('p')),first=await box(open),second=await box(discard);
    const oneRow=Math.abs(first.y-second.y)<=1,evenStack=Math.abs(first.x-second.x)<=1&&Math.abs(first.width-second.width)<=1;
    expect(width===360?oneRow||evenStack:oneRow,'buttons are aligned at '+width).toBe(true);
    expect(first.y).toBeGreaterThanOrEqual(label.y+label.height);
  }
  await page.setViewportSize({width:392,height:900});await shot(page,page.locator('.account-panel').first(),'card');

  await page.goto('/cabinet/new?id='+id);
  const editId=await page.locator('[data-article-editor]').getAttribute('data-edit-id');
  const version=Number(await page.locator('[data-article-editor]').getAttribute('data-article-version'));
  expect((await req.post('/api/articles/'+id+'/edit',{headers,data:{action:'submit',editId,version}})).status()).toBe(200);
  await page.goto('/cabinet/moderation?item='+editId);
  await expect(page.locator('[data-review-form]')).toBeVisible();
  const form=page.locator('[data-review-form]');
  await expect(form.getByRole('button')).toHaveText(['Одобрить правку','Взять на проверку','Вернуть на правки','Отклонить']);
  await page.setViewportSize({width:392,height:900});await shot(page,form,'review');
  await page.setViewportSize({width:1280,height:900});await shot(page,form,'review');
  await form.locator('textarea[name=reason]').fill('Правка проверена, права подтверждены.');
  await form.locator('input[name=rightsConfirmed]').check();
  await form.getByRole('button',{name:'Одобрить правку'}).click();
  await expect(page).toHaveURL(/done=approved/);
});

test('someone else’s article can still be taken into review',async({page,context,browser})=>{
  const author=await browser.newContext({ignoreHTTPSErrors:true,baseURL:origin});
  try{
    await author.addCookies(cookie(process.env.STAMP_TEST_SESSION!));
    await context.addCookies(cookie(process.env.MEDIA_TEST_STAFF_SESSION!));
    const headers={origin};
    let article=(await (await author.request.post('/api/articles',{headers,data:fields('Чужой материал')})).json()).article;
    const id=article.id;
    article=(await (await author.request.post('/api/articles/'+id+'/submit',{headers,data:{version:article.version}})).json()).article;
    await page.setViewportSize({width:392,height:900});
    await page.goto('/cabinet/moderation?item='+id);
    const take=page.getByRole('button',{name:'Взять на проверку'});
    await expect(page.locator('[data-review-form]').getByRole('button')).toHaveCount(4);
    await shot(page,page.locator('.cabinet-master-detail__detail'),'take');
    await take.click();
    await expect(take).toHaveCount(0);
    await expect(page.locator('.cabinet-master-detail__detail .cabinet-chip')).toHaveText('На проверке');
    // Once taken, the author can no longer pull the text back.
    expect((await author.request.post('/api/articles/'+id+'/edit',{headers,data:{action:'withdrawArticle',version:article.version+1}})).status()).toBe(409);
  }finally{await author.close();}
});
