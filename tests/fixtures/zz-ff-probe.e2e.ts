import {test} from '@playwright/test';
import {createClient} from '@libsql/client';
const css:Record<string,string>={
  baseline:'',
  'no-gutter':'.audit-menu__scroll{scrollbar-gutter:auto!important}',
  'no-overscroll':'.audit-menu__scroll{overscroll-behavior:auto!important}',
  'no-inner-scroll':'.audit-menu__names{overflow:visible!important;max-height:none!important}',
  'no-menu-clip':'.audit-menu{overflow:visible!important}',
  'no-colormix':'.audit-choice,.audit-menu__header{background:none!important}',
  'no-shadow':'.audit-menu{box-shadow:none!important}',
  'no-anywhere':'.audit-choice{overflow-wrap:normal!important}',
  'no-outline':'*{outline:none!important}',
  'no-scrollintoview':'',
};
test.beforeAll(async()=>{
  const db=createClient({url:process.env.STAMP_TEST_DB!});
  for(let i=0;i<20;i++){
    const id='probe-'+i;
    await db.execute({sql:"INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,'fixture','admin')",args:[id,id,id+'@example.invalid']});
    await db.execute({sql:'INSERT INTO profiles(user_id,slug,display_name) VALUES (?,?,?)',args:[id,id,'Агент '+i]});
    await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES(?,?,'profile.updated','user',?,'2026-12-19T10:00:00.000Z')",args:['probe-e-'+i,id,id]});
  }
  db.close();
});
type Step='reload'|'dark'|'kbd'|'role'|'nofit';
const all:Step[]=['reload','dark','kbd','role'];
const cases:[string,Step[],string][]=[
  ['none',[],''],['reload',['reload'],''],['dark',['dark'],''],['kbd',['kbd'],''],['role',['role'],''],['all',all,''],
  ...all.map(s=>['all-minus-'+s,all.filter(x=>x!==s),''] as [string,Step[],string]),
  ['all nofit',[...all,'nofit'],''],
  ...Object.entries(css).filter(([,v])=>v).map(([k,v])=>['all '+k,all,v] as [string,Step[],string]),
];
for(const [name,steps,style] of cases)test(name,async({page,context})=>{
  const has=(s:Step)=>steps.includes(s);
  let result='ok',at='start';
  page.on('crash',()=>{result='CRASH';});
  const cookie=()=>context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
  try{
    await page.setViewportSize({width:375,height:740});
    if(has('dark'))await page.addInitScript(()=>localStorage.setItem('iznakurnozh-theme','dark'));
    if(has('nofit'))await page.addInitScript(()=>{Element.prototype.scrollIntoView=()=>{};});
    if(has('reload')){await page.goto('/cabinet/audit');await cookie();await page.reload();}
    else{await cookie();await page.goto('/cabinet/audit');}
    if(style)await page.addStyleTag({content:style});
    const who=page.getByRole('button',{name:/^Кто/});
    if(has('kbd')){at='kbd';await who.focus();await page.keyboard.press('Enter');await page.getByRole('button',{name:'Пользователи'}).waitFor();await page.keyboard.press('Escape');}
    at='open';await who.click();
    await page.getByRole('button',{name:'Администрация',exact:true}).click();
    at='list';
    const list=has('role')?page.getByRole('region',{name:'Имена: Администрация'}):page.locator('[data-audit-panel=staff]');
    await list.locator('[data-audit-person]').first().waitFor();
    for(let i=0;i<5;i++){await list.locator('[data-audit-person]').allTextContents();await page.waitForTimeout(200);}
  }catch(error){if(result==='ok')result='ERR '+String(error).split('\n')[0];}
  console.log('PROBE '+name+' => '+result+' at '+at);
});
