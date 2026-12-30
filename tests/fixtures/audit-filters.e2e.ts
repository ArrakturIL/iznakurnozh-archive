import {expect,test} from '@playwright/test';
import {createClient} from '@libsql/client';
import {join} from 'node:path';

test('phone: find old history by categories and a name without knowing the login',async({page,context,browser,browserName})=>{
  test.setTimeout(90000);
  const db=createClient({url:process.env.STAMP_TEST_DB!,timeout:5000});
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
      ...Array.from({length:54},(_,i)=>({
        sql:"INSERT INTO audit_events(id,event_type,target_type,target_id,created_at) VALUES(?,'fixture.misc','user','media-staff','2080-01-01T00:00:00.000Z')",
        args:['audit-demo-other-'+i],
      })),
      ...[0,1,2].map(i=>({
        sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description,created_at) VALUES(?,'media-staff','article.purged','article_deleted',?,?,?)",
        args:['audit-demo-delete-'+i,'012abc'+i+'a01','Причина удаления '+i,'2099-02-01T12:00:0'+i+'.000Z'],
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
    const deletion=rows.first();
    await expect(deletion).toContainText('Безвозвратное удаление статей');
    await expect(deletion).toContainText('3 записи');
    await expect(deletion.locator('[data-audit-detail]')).toHaveCount(0);
    await deletion.getByRole('link',{name:/Показать записи/}).focus();
    await page.keyboard.press('Enter');
    await expect(deletion.getByRole('link',{name:/Свернуть группу/})).toBeFocused();
    await expect(deletion.locator('[data-audit-detail]')).toHaveCount(3);
    await expect(deletion.locator('time').first()).toHaveAttribute('datetime','2099-02-01T12:00:02.000Z');
    await expect(deletion.locator('[data-audit-detail]').first()).toContainText('Причина удаления 2');
    await expect(deletion.locator('[data-audit-detail]').last()).toContainText('Причина удаления 0');
    if(process.env.STAMP_SCREENSHOT_DIR)await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-audit-expanded.png'),style:'.cat-intro{visibility:hidden!important}'});
    await deletion.getByRole('link',{name:/Свернуть группу/}).click();
    await expect(deletion.locator('[data-audit-detail]')).toHaveCount(0);
    const imported=rows.nth(1);
    await expect(imported).toContainText('импортировал');
    await expect(imported).toContainText('64 записи');
    await imported.getByRole('link',{name:/Показать записи/}).click();
    await expect(imported.locator('[data-audit-detail]')).toHaveCount(20);
    await imported.getByRole('link',{name:'Раньше в группе →'}).click();
    await expect(imported.getByRole('link',{name:'← Позднее в группе'})).toBeVisible();
    await imported.getByRole('link',{name:/Свернуть группу/}).click();
    await expect(imported.locator('[data-audit-detail]')).toHaveCount(0);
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
    // Not getByRole: computing the region's name kills the Firefox content process (SIGSEGV) under Playwright; the page itself is fine.
    const list=page.locator('[role="region"][aria-label="Имена: Администрация"]');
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
    const plain=await browser.newContext({javaScriptEnabled:false,storageState:{cookies:[],origins:[]},ignoreHTTPSErrors:true,viewport:{width:375,height:950},colorScheme:'light'});
    try{
      await plain.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
      const accessible=await plain.newPage();
      await accessible.goto('https://localhost:4322/cabinet/audit?category=publications');
      const run=accessible.locator('[data-audit-run]').first();
      await expect(run).toContainText('3 записи');
      if(process.env.STAMP_SCREENSHOT_DIR)await accessible.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-audit-collapsed-light.png'),fullPage:true,style:'.cat-intro{visibility:hidden!important}'});
      await run.getByRole('link',{name:/Показать записи/}).click();
      await expect(run.locator('[data-audit-detail]')).toHaveCount(3);
      await expect(accessible.getByText('Публикации и правки',{exact:true}).first()).toBeVisible();
      if(process.env.STAMP_SCREENSHOT_DIR)await accessible.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-audit-expanded-light.png'),fullPage:true,style:'.cat-intro{visibility:hidden!important}'});
      await run.getByRole('link',{name:/Свернуть группу/}).click();
      await expect(run.locator('[data-audit-detail]')).toHaveCount(0);
    }finally{await plain.close();}
  } finally {
    await db.execute("DELETE FROM audit_events WHERE id GLOB 'audit-demo-*'");
    await db.execute("DELETE FROM users WHERE id GLOB 'audit-demo-*'");
    db.close();
  }
});
