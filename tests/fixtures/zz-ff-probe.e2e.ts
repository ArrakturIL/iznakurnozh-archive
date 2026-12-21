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
for(const [name,style] of Object.entries(css))for(const mode of ['css','dsf1'])test(name+' '+mode,async({browser})=>{
  const context=await browser.newContext({ignoreHTTPSErrors:true,deviceScaleFactor:mode==='dsf1'?1:3,viewport:{width:375,height:740}});
  let result='ok';
  try{
    await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
    const page=await context.newPage();
    page.on('crash',()=>{result='CRASH';});
    if(name==='no-scrollintoview')await page.addInitScript(()=>{Element.prototype.scrollIntoView=()=>{};});
    await page.goto('https://localhost:4322/cabinet/audit');
    if(style)await page.addStyleTag({content:style});
    await page.getByRole('button',{name:/^Кто/}).click();
    await page.getByRole('button',{name:'Администрация',exact:true}).click();
    for(let i=0;i<8;i++){await page.locator('[data-audit-person]').allTextContents();await page.waitForTimeout(250);}
  }catch(error){if(result==='ok')result='ERR '+String(error).split('\n')[0];}
  console.log('PROBE '+name+' '+mode+' => '+result);
  await context.close().catch(()=>{});
});
