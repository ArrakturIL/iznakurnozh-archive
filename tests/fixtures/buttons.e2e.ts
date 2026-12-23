// Owner rule 2026-12-23: buttons look and line up the same on every page of the site, for every role and state.
// New page: add its address to `pages`. New state with its own buttons: seed it in `beforeAll`.
import {expect,test,type Browser,type Page} from '@playwright/test';
import {createClient,type Client} from '@libsql/client';
import {mkdirSync} from 'node:fs';

const origin='https://localhost:4322',published='00000000-0000-4000-8000-000000000011';
const session={guest:undefined,author:process.env.STAMP_TEST_SESSION,claimer:process.env.CLAIM_TEST_SESSION,moderator:process.env.PAGE_TEST_MOD_SESSION,admin:process.env.MEDIA_TEST_STAFF_SESSION,owner:process.env.PRESENCE_TEST_OWNER_SESSION};
type Role=keyof typeof session;
const prefix='00000000-0000-4000-8000-b0770';
const names=['draft','submitted','under-review','hidden','edit-draft','edit-submitted','edit-returned','edit-draft-edit','edit-submitted-edit','edit-returned-edit','appeal','removal','removal-rejected','removal-appeal','message'];
/** Article pages accept only UUIDs. */
const own=(name:string)=>{if(!names.includes(name))throw new Error(name);return prefix+String(names.indexOf(name)+1).padStart(7,'0');};
const pages:Record<Role,string[]>={
  guest:['/','/archive','/archive?page=2','/archive?q=нетакогослова','/archive/r/history','/archive/p/'+published,'/authors','/authors/stamp-test','/about','/contact','/login','/register','/removal','/removal/appeal','/nope'],
  author:['/cabinet','/cabinet/new','/cabinet/new?id='+own('draft'),'/cabinet/new?id='+own('edit-draft'),'/cabinet/new?id='+own('edit-submitted'),'/cabinet/new?id='+own('submitted'),
    '/cabinet/articles/'+own('draft'),'/cabinet/articles/'+own('edit-draft'),'/cabinet/articles/'+own('edit-submitted'),'/cabinet/articles/'+own('edit-returned'),'/cabinet/articles/'+own('submitted'),'/cabinet/articles/'+own('hidden'),'/cabinet/profile','/cabinet/group-posts'],
  claimer:['/cabinet/group-posts'],
  moderator:['/cabinet','/cabinet/moderation?item='+own('submitted'),'/cabinet/moderation?item='+own('edit-submitted-edit')],
  admin:['/cabinet/admin','/cabinet/users','/cabinet/moderation?item='+own('under-review'),'/cabinet/articles/'+own('submitted'),'/cabinet/appeals?item='+own('appeal'),'/cabinet/removals?item='+own('removal'),'/cabinet/audit','/authors/stamp-test'],
  owner:['/cabinet','/cabinet/admin','/cabinet/users','/cabinet/audit','/cabinet/tech','/cabinet/inbox?item='+own('message'),'/cabinet/import','/cabinet/removals?item='+own('removal'),'/cabinet/appeals?item='+own('appeal'),'/cabinet/pages','/cabinet/pages/about',
    '/cabinet/moderation?item='+own('submitted'),'/cabinet/moderation?item='+own('edit-submitted-edit'),'/cabinet/articles/'+own('hidden')],
};

/** States that appear only after an action on the page. */
const actions:Record<string,(page:Page)=>Promise<void>>={
  '/cabinet/import':async page=>{
    await page.locator('[name=text]').fill([1,2].map(n=>JSON.stringify({title:'Запись '+n,author:n===1?'Автор кнопок':'',body:'Текст записи '+n,source_url:'https://www.facebook.com/groups/buttons-check/posts/'+n+'/'})).join('\n'));
    await page.getByRole('button',{name:'Проверить',exact:true}).click();
    await expect(page.locator('[data-import-filters]')).toBeVisible();
  },
  '/cabinet/profile':async page=>{
    await page.locator('[data-profile-edit]').click();
    await expect(page.locator('[data-profile-save]')).toBeVisible();
  },
};

let db:Client;
async function clean(){
  await db.execute("DELETE FROM facebook_links WHERE user_id='claim-user'");
  for(const sql of ["DELETE FROM removal_appeals WHERE id LIKE '00000000-0000-4000-8000-b0770%'","DELETE FROM removal_requests WHERE id LIKE '00000000-0000-4000-8000-b0770%'","DELETE FROM contact_messages WHERE id LIKE '00000000-0000-4000-8000-b0770%'","DELETE FROM article_appeals WHERE id LIKE '00000000-0000-4000-8000-b0770%'","DELETE FROM article_edits WHERE id LIKE '00000000-0000-4000-8000-b0770%'","DELETE FROM articles WHERE id LIKE '00000000-0000-4000-8000-b0770%'"])await db.execute(sql);
}
test.beforeAll(async()=>{
  db=createClient({url:process.env.STAMP_TEST_DB!});
  await clean();
  for(const [name,status] of [['draft','draft'],['submitted','submitted'],['under-review','under_review'],['hidden','hidden'],['edit-draft','published'],['edit-submitted','published'],['edit-returned','published']])
    await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rubric_slug,rights_verified_at,rights_verified_by,published_at,submitted_at) VALUES(?,'stamp-user',?,'Автор кнопок','Текст для проверки кнопок','own',?,'history','2024-01-01','media-staff','2024-01-02','2024-01-01')",args:[own(name),'Кнопки: '+name,status]});
  for(const [name,status,reason] of [['edit-draft','draft',null],['edit-submitted','submitted',null],['edit-returned','changes_requested','Уточни, пожалуйста, источник второй цитаты и дату.']])
    await db.execute({sql:"INSERT INTO article_edits(id,article_id,created_by,base_version,title,attributed_author_name,body,rubric_slug,rights_status,status,reason,submitted_at) SELECT ?,id,submitter_id,version,title,attributed_author_name,'Новый текст правки',rubric_slug,rights_status,?,?,'2024-01-03' FROM articles WHERE id=?",args:[own(name!+'-edit'),status,reason,own(name!)]});
  await db.execute({sql:"INSERT INTO article_appeals(id,article_id,appellant_id,article_version,original_actor_id,explanation) VALUES(?,?,'stamp-user',1,'page-moderator','Прошу посмотреть решение ещё раз')",args:[own('appeal'),own('hidden')]});
  for(const [name,status] of [['removal','pending'],['removal-rejected','rejected']])
    await db.execute({sql:"INSERT INTO removal_requests(id,article_id,reason,requester_contact,status) VALUES(?,?,'Прошу убрать мой текст из архива','mail@example.invalid',?)",args:[own(name),published,status]});
  await db.execute({sql:"INSERT INTO removal_appeals(id,request_id,explanation) VALUES(?,?,'Отказ не учитывает мои права')",args:[own('removal-appeal'),own('removal-rejected')]});
  await db.execute("INSERT INTO facebook_links(user_id,facebook_url) VALUES('claim-user','https://www.facebook.com/archiveauthor')");
  await db.execute({sql:"INSERT INTO contact_messages(id,name,contact,body) VALUES(?,'Читатель','mail@example.invalid','Сообщение для проверки кнопок')",args:[own('message')]});
});
test.afterAll(async()=>{await clean();db.close();});

/** Runs in the page: geometry and look of every button that a person can see. */
function inspect(){
  const problems:string[]=[],looks:Record<string,string>={};
  const phone=innerWidth<=640,round=(n:number)=>Math.round(n*10)/10;
  // Buttons joined to a field, a picture, a table row or a pager have their own shared block.
  const joined='.ui-button-row,.pager,.terminal,.search-terminal,.archive-search,.authors-search,.cabinet-table__actions,.figure-viewer,.media-panel,.cabinet-nav__identity,.audit-filters,.import-filters,.profile-dossier,.profile-staff,.profile-moderation__header,.ui-state,.back-to-top,[data-page-history]';
  const label=(e:Element)=>'«'+(e.textContent?.trim().replace(/\s+/g,' ')||e.getAttribute('aria-label')||'')+'»';
  const visible=(e:Element)=>e.checkVisibility()&&e.getClientRects().length>0;
  const modal=[...document.querySelectorAll('dialog[open]')].at(-1);
  const buttons=[...(modal??document).querySelectorAll<HTMLElement>('.ui-button')].filter(visible);
  for(const button of buttons){
    const r=button.getBoundingClientRect(),style=getComputedStyle(button),name=label(button);
    if(r.height<(innerWidth<=767?44:40)-.1)problems.push(name+' ниже нормы: '+round(r.height));
    if(r.left<-.5||r.right>innerWidth+.5)problems.push(name+' выходит за край');
    if(button.scrollWidth>button.clientWidth+1)problems.push(name+' не вмещает подпись');
    if(!button.closest(joined))problems.push(name+' стоит вне общего ряда кнопок');
    if(button.matches('.back-to-top,.media-tile__delete,.audit-trigger'))continue;
    const size=button.classList.contains('ui-button--sm')?'sm':'md';
    looks[size+' '+[style.fontFamily,style.fontSize,style.fontWeight,style.letterSpacing,style.textTransform,style.borderRadius,style.paddingInline].join(' | ')]??=location.pathname+' '+name;
  }
  const placed=buttons.filter(b=>!b.matches('.back-to-top,.media-tile__delete'));
  for(const [i,a] of placed.entries())for(const b of placed.slice(i+1)){
    const p=a.getBoundingClientRect(),q=b.getBoundingClientRect();
    const x=Math.max(p.left,q.left)-Math.min(p.right,q.right),y=Math.max(p.top,q.top)-Math.min(p.bottom,q.bottom);
    if(Math.max(x,y)<7.5)problems.push(label(a)+' и '+label(b)+' слиплись: '+round(Math.max(x,y)));
  }
  for(const row of (modal??document).querySelectorAll<HTMLElement>('.ui-button-row')){
    const inRow=[...row.children].filter(e=>e.matches('.ui-button')&&visible(e)).map(e=>({name:label(e),r:e.getBoundingClientRect()}));
    if(!inRow.length)continue;
    const box=row.getBoundingClientRect(),style=getComputedStyle(row),lines:(typeof inRow)[]=[];
    for(const item of inRow){const line=lines.find(l=>Math.abs(l[0].r.top+l[0].r.height/2-item.r.top-item.r.height/2)<item.r.height/2);if(line)line.push(item);else lines.push([item]);}
    for(const line of lines){
      const names=line.map(i=>i.name).join(' ');
      if(line.some(i=>Math.abs(i.r.height-line[0].r.height)>1||Math.abs(i.r.top-line[0].r.top)>1))problems.push(names+' разной высоты или не на одной линии');
      if(phone&&!row.classList.contains('ui-button-row--fit')){
        const left=box.left+parseFloat(style.paddingLeft),right=box.right-parseFloat(style.paddingRight);
        if(Math.abs(line[0].r.left-left)>1.5||Math.abs(line.at(-1)!.r.right-right)>1.5)problems.push(names+' не занимают всю ширину ряда');
      }
    }
  }
  return {problems:[...new Set(problems)],looks};
}
async function open(browser:Browser,role:Role,width:number){
  const context=await browser.newContext({viewport:{width,height:900},ignoreHTTPSErrors:true,reducedMotion:'reduce',deviceScaleFactor:1});
  if(session[role])await context.addCookies([{name:'__Host-izna_session',value:session[role]!,url:origin,secure:true,httpOnly:true}]);
  return {context,page:await context.newPage()};
}
for(const role of Object.keys(pages) as Role[])for(const width of [360,392,768,1280])
  test(`buttons follow one design: ${role} ${width}px`,async({browser,browserName})=>{
    test.setTimeout(120_000);
    const {context,page}=await open(browser,role,width),looks:Record<string,string>={};
    const shots=browserName==='chromium'&&process.env.BUTTON_SHOTS;
    for(const path of pages[role]){
      const response=await page.goto(origin+path);
      if(path!=='/nope')expect.soft(response?.status(),path).toBe(200);
      // A page that did not open has no buttons to check and must not pass.
      expect.soft(await page.getByText(/^(Материал недоступен|Доступ ограничен|Раздел недоступен|Очередь пуста)/).count(),path+' opened').toBe(0);
      await page.addStyleTag({content:'.cat-intro,astro-dev-toolbar{display:none!important}'});
      // Hidden states of the same page count too: folded blocks here, dialogs below.
      await page.evaluate(()=>document.querySelectorAll('details').forEach(item=>{item.open=true;}));
      const found=await page.evaluate(inspect);
      expect.soft(found.problems,path).toEqual([]);
      for(const [look,where] of Object.entries(found.looks))looks[look]??=where;
      if(shots){mkdirSync(shots,{recursive:true});await page.screenshot({path:`${shots}/${role}${path.replace(prefix+'00000','').replace(/[^\w-]+/g,'_')}-${width}.png`,fullPage:true});}
      if(actions[path]){
        await actions[path](page);
        expect.soft((await page.evaluate(inspect)).problems,path+' after an action').toEqual([]);
        if(shots)await page.screenshot({path:`${shots}/after${path.replace(/[^\w-]+/g,'_')}-${width}.png`,fullPage:true});
      }
      const dialogs=await page.locator('dialog').count();
      for(let i=0;i<dialogs;i++){
        await page.evaluate(n=>{document.querySelectorAll('dialog')[n].showModal();},i);
        expect.soft((await page.evaluate(inspect)).problems,path+' dialog '+(i+1)).toEqual([]);
        await page.evaluate(n=>{document.querySelectorAll('dialog')[n].close();},i);
      }
    }
    // One font, one corner radius and one padding per size, whatever the page.
    for(const size of ['sm','md'])expect(Object.entries(looks).filter(([look])=>look.startsWith(size)).length,JSON.stringify(looks,null,1)).toBeLessThanOrEqual(1);
    await context.close();
  });
