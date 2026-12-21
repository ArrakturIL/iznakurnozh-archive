import {test,expect,type Page} from '@playwright/test';
import {writeFileSync} from 'node:fs';
import {createClient} from '@libsql/client';

const origin='https://localhost:4322';
const articleId='00000000-0000-4000-8000-000000000011';
const owner=()=>({name:'__Host-izna_session',value:process.env.PRESENCE_TEST_OWNER_SESSION!,url:origin,secure:true,httpOnly:true});
const routes={
 materials:'/cabinet',new:'/cabinet/new',profile:'/cabinet/profile',groups:'/cabinet/group-posts',
 article:'/cabinet/articles/'+articleId,admin:'/cabinet/admin',moderation:'/cabinet/moderation',
 appeals:'/cabinet/appeals',removals:'/cabinet/removals',audit:'/cabinet/audit',import:'/cabinet/import',
 inbox:'/cabinet/inbox',pages:'/cabinet/pages','page-editor':'/cabinet/pages/about',tech:'/cabinet/tech',users:'/cabinet/users',
};
const widths=[320,375,412,1280];

async function measure(page:Page){
 return page.evaluate(()=>{
  const main=document.querySelector('.cabinet-main')!;
  // The terminal is the technology page's heading and body together.
  const terminal=main.querySelector('[data-tech-snapshot]');
  const h1=terminal??main.querySelector('h1')!,head=h1.closest('.account-head,.import-head')??h1;
  const crumb=main.querySelector('.account-crumbs'),nav=document.querySelector('.cabinet-nav')!;
  const intro=terminal?null:head.querySelector('p');let next=head.nextElementSibling;
  while(next&&(!next.getClientRects().length||['SCRIPT','STYLE'].includes(next.tagName)))next=next.nextElementSibling;
  const box=(e:Element)=>e.getBoundingClientRect();
  return {
   doc:document.documentElement.scrollWidth,navToContent:box(crumb??h1).top-box(nav).bottom,
   crumbToTitle:crumb?box(h1).top-box(crumb).bottom:null,
   titleToIntro:intro?box(intro).top-box(h1).bottom:null,
   headToBody:next?box(next).top-box(head).bottom:null,
   next:next?.className??null,
  };
 });
}

type Geometry=Awaited<ReturnType<typeof measure>>;
const rows:{name:string;width:number;theme:string;geometry:Geometry}[]=[];
async function capture(page:Page,name:string,width:number,theme:string,g:Geometry){
 if(!process.env.CABINET_SPACING_SHOTS)return;
 rows.push({name,width,theme,geometry:g});
 const matrix=test.info().title.includes('populated')?'populated':'routes';
 writeFileSync(process.env.CABINET_SPACING_SHOTS+'/geometry-'+matrix+'.json',JSON.stringify(rows,null,2));
 const fullPage=width===375&&['audit','import','new','profile','groups','tech','inbox-detail','moderation-filled','removals-filled','appeals-filled','page-editor'].includes(name);
 await page.screenshot({path:process.env.CABINET_SPACING_SHOTS+'/'+name+'-'+width+'-'+theme+'.jpg',fullPage,scale:'css',type:'jpeg',quality:67,animations:'disabled'});
}
function verify(name:string,width:number,g:Geometry){
 expect.soft(g.doc,name+' width '+width).toBeLessThanOrEqual(width);
 if(width<1024){
  expect.soft(g.navToContent,name+' nav to content at '+width).toBeGreaterThanOrEqual(20);
  expect.soft(g.navToContent,name+' nav to content at '+width).toBeLessThanOrEqual(28);
 }
 if(g.crumbToTitle!==null){
  expect.soft(g.crumbToTitle,name+' crumb to heading at '+width).toBeGreaterThanOrEqual(10);
  expect.soft(g.crumbToTitle,name+' crumb to heading at '+width).toBeLessThanOrEqual(22);
 }
 if(g.titleToIntro!==null){
  expect.soft(g.titleToIntro,name+' title to description at '+width).toBeGreaterThanOrEqual(6);
  expect.soft(g.titleToIntro,name+' title to description at '+width).toBeLessThanOrEqual(18);
 }
 if(g.headToBody!==null){
  expect.soft(g.headToBody,name+' heading to first content at '+width).toBeGreaterThanOrEqual(12);
  expect.soft(g.headToBody,name+' heading to first content at '+width).toBeLessThanOrEqual(30);
 }
}
async function atlas(page:Page,items:Record<string,string>){
 for(const width of widths){
  await page.setViewportSize({width,height:860});
  for(const [name,href] of Object.entries(items)){
   const res=await page.goto(href);
   expect(res?.status(),name).toBe(200);
   if(name==='audit'&&width<768){
    const explanation=page.locator('.audit-entry__note').first();
    await expect(explanation).toBeVisible();
    const box=await explanation.evaluate(el=>{
     const card=el.closest('[data-audit-row]')!;
     const action=card.querySelector('strong')!.getBoundingClientRect();
     const target=el.parentElement!.getBoundingClientRect();
     const note=el.getBoundingClientRect();
     const bounds=card.getBoundingClientRect();
     return {offset:Math.abs(target.left-action.left),gap:target.top-action.bottom,
       inline:note.left>=bounds.left-.5&&note.right<=bounds.right+.5&&note.bottom<=bounds.bottom+.5};
    });
    expect.soft(box.offset,'audit details align with the action at '+width).toBeLessThanOrEqual(1);
    expect.soft(box.gap,'audit details follow the action at '+width).toBeGreaterThanOrEqual(0);
    expect.soft(box.gap,'audit details stay near the action at '+width).toBeLessThanOrEqual(12);
    expect.soft(box.inline,'audit explanation stays inside its card at '+width).toBe(true);
   }
   for(const theme of ['light','dark']){
    await page.evaluate(t=>{localStorage.setItem('iznakurnozh-theme',t);document.documentElement.dataset.theme=t;},theme);
    await page.evaluate(()=>document.fonts.ready);
    const geometry=await measure(page);
    await capture(page,name,width,theme,geometry);
    verify(name,width,geometry);
   }
  }
 }
}
test('shared cabinet spacing at each of the sixteen route templates',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(120000);
 await context.addCookies([owner()]);
 await atlas(page,routes);
});
test('shared cabinet spacing remains consistent with populated queues and inbox details',async({page,context,browserName})=>{
 test.skip(browserName!=='chromium');test.setTimeout(90000);
 await context.addCookies([owner()]);
 const status=await context.request.post('/api/contact',{headers:{origin},data:{name:'Вымышленный посетитель с длинным именем',contact:'visual-fixture@example.invalid',body:'Синтетическое сообщение для проверки карточки и полей кабинета.'}});
 expect(status.status()).toBe(202);
 const fixtureUrl=process.env.STAMP_TEST_DB!;
 expect(fixtureUrl).toMatch(/^file:/);
 const db=createClient({url:fixtureUrl});
 const reason='Синтетическое объяснение, чтобы визуально проверить заполненную форму и переносы.';
 const ids=['00000000-0000-4000-8000-000000000021','00000000-0000-4000-8000-000000000022','00000000-0000-4000-8000-000000000023'];
 try{
  await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status) VALUES(?,'stamp-user','Вымышленная статья на проверке','Вымышленный автор',?,'own','submitted')",args:[ids[0],reason]});
  await db.execute({sql:"INSERT INTO removal_requests(id,article_id,source_url,reason,requester_contact) VALUES(?,?,'https://example.invalid/post',?,'qa@example.invalid')",args:[ids[1],articleId,reason]});
  await db.execute({sql:"INSERT INTO article_appeals(id,article_id,appellant_id,article_version,explanation) VALUES(?,'00000000-0000-4000-8000-000000000012','stamp-user',1,?)",args:[ids[2],reason]});
 }finally{db.close();}
 await page.goto('/cabinet/inbox');
 const message=await page.locator('[data-inbox-item]').first().getAttribute('href');
 expect(message).toBeTruthy();
 await atlas(page,{'moderation-filled':'/cabinet/moderation?item='+ids[0],'removals-filled':'/cabinet/removals?item='+ids[1],'appeals-filled':'/cabinet/appeals?item=article%3A'+ids[2],'inbox-detail':message!});
});
