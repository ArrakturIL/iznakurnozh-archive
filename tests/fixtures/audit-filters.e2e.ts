import {expect,test} from '@playwright/test';
import {createClient} from '@libsql/client';
import {join} from 'node:path';

test('phone: find old history by categories and a name without knowing the login',async({page,context,browserName})=>{
  test.setTimeout(90000);
  const db=createClient({url:process.env.STAMP_TEST_DB!});
  try{
    const seed=Array.from({length:20},(_,i)=>({
      id:'audit-demo-'+i,name:i===19?'Рябина':'Агент '+String(i+1).padStart(2,'0'),
    }));
    for(const person of seed){
      await db.execute({sql:"INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,'fixture','admin')",
        args:[person.id,person.id,person.id+'@example.invalid']});
      await db.execute({sql:'INSERT INTO profiles(user_id,slug,display_name) VALUES (?,?,?)',
        args:[person.id,person.id,person.name]});
    }
    await db.batch([
      ...seed.map(({id},i)=>({
        sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES(?,?,'profile.updated','user',?,'2026-12-19T10:00:00.000Z')",
        args:['audit-demo-profile-'+i,id,id],
      })),
      ...Array.from({length:64},(_,i)=>({
        sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES(?,'media-staff','article.imported','article',?,'2099-01-01T00:00:00.000Z')",
        args:['audit-demo-import-'+i,'missing-title'],
      })),
      {sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES('audit-demo-facebook','audit-demo-19','facebook_link.updated','user','audit-demo-19','2026-12-20T18:10:00.000Z')"},
      {sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description,created_at) VALUES('audit-demo-about','audit-demo-19','page.updated','site_page','about','Версия 2','2026-12-20T14:04:00.000Z')"},
    ],'write');
    await page.setViewportSize({width:375,height:740});
    await page.addInitScript(()=>localStorage.setItem('iznakurnozh-theme','dark'));
    await page.goto('/cabinet/audit');
    await expect(page.getByText('Нужны права администратора.')).toBeVisible();
    await expect(page.locator('[data-audit-row]')).toHaveCount(0);
    await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
    await page.reload();
    const rows=page.locator('[data-audit-row]');
    const who=page.getByRole('button',{name:/^Кто/});
    const actions=page.getByRole('button',{name:/^Действие/});
    await expect(rows).toHaveCount(50);
    await expect(rows.first()).toContainText('импортировал');
    await expect(page.getByRole('button',{name:'Администрация'})).toBeHidden();
    const noOverflow=async()=>expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBe(375);
    await noOverflow();
    await who.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button',{name:'Пользователи'})).toBeVisible();
    await expect(page.getByRole('button',{name:'Авторы',exact:true})).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(who).toBeFocused();
    await who.click();
    await page.getByRole('button',{name:'Администрация',exact:true}).click();
    const search=page.getByRole('searchbox',{name:'Найти человека'});
    const list=page.getByRole('region',{name:'Имена: Администрация'});
    const names=list.locator('[data-audit-person]');
    await expect(names.first()).toHaveText('Агент 01');
    expect((await names.allTextContents()).map(name=>name.trim()).indexOf('Рябина')).toBeGreaterThan(18);
    const menu=await page.locator('#audit-actor-menu').boundingBox();
    expect(menu).not.toBeNull();
    expect(menu!.y).toBeGreaterThanOrEqual(0);
    expect(menu!.y+menu!.height).toBeLessThanOrEqual(740);
    const before=await search.boundingBox();
    const hasInternalScroll=await list.evaluate(el=>{el.scrollTop=el.scrollHeight;return el.scrollTop>0;});
    expect(hasInternalScroll).toBe(true);
    const after=await search.boundingBox();
    expect(after?.y).toBe(before?.y);
    await expect(search).toBeVisible();
    if(process.env.STAMP_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-audit-name-scroll.png'),style:'.cat-intro{visibility:hidden!important}'});
    await search.fill('РЯБ');
    await expect(names.filter({visible:true})).toHaveCount(1);
    await list.getByRole('link',{name:'Рябина'}).click();
    await expect(rows).toHaveCount(3);
    await expect(rows.filter({hasText:'указал ссылку на профиль в Facebook'})).toHaveCount(1);
    await expect(rows.getByRole('link',{name:'О проекте'})).toHaveAttribute('href','/cabinet/pages/about');
    if(process.env.STAMP_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-audit-older-results.png'),style:'.cat-intro{visibility:hidden!important}'});
    await actions.click();
    const categories=page.locator('#audit-action-menu');
    await expect(categories.getByRole('link',{name:'Прочее'})).toBeVisible();
    await categories.getByRole('link',{name:'Facebook и авторство'}).click();
    await expect(rows).toHaveCount(1);
    await expect(rows.first()).toContainText('указал ссылку на профиль в Facebook');
    await expect(who).toContainText('Рябина');
    await noOverflow();
    await page.getByRole('link',{name:'Сбросить фильтры'}).click();
    await page.getByRole('link',{name:'Более ранние'}).click();
    await expect(rows.first()).toBeVisible();
    await expect(page.getByRole('link',{name:'Более поздние'})).toBeVisible();
  } finally {
    await db.execute("DELETE FROM audit_events WHERE id GLOB 'audit-demo-*'");
    await db.execute("DELETE FROM users WHERE id GLOB 'audit-demo-*'");
    db.close();
  }
});
