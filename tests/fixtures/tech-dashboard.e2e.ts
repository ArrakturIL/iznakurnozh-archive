import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
// The fixture applies every migration; the dashboard shows the newest one.
const latestMigration=readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort().pop()!.replace(/\.sql$/,'');

const site='https://localhost:4322';

test('only the owner can open the technical dashboard; figures are legible on mobile',async ({browser,page})=>{
  const guest=await page.goto('/cabinet/tech');
  expect(guest?.status()).toBe(403);
  await expect(page.locator('[data-tech-snapshot]')).toHaveCount(0);
  for(const token of [
    'MEDIA_TEST_STAFF_SESSION','PAGE_TEST_MOD_SESSION','STAMP_TEST_SESSION','PRESENCE_TEST_OWNER_SESSION',
  ]){
    const context=await browser.newContext({baseURL:site,ignoreHTTPSErrors:true,viewport:{width:375,height:844}});
    const fixture = token==='PRESENCE_TEST_OWNER_SESSION' ? createClient({url:process.env.STAMP_TEST_DB!,timeout:5000}) : null;
    try {
      if(fixture){
        const timestamp=new Date().toISOString();
        await fixture.execute({sql:"INSERT INTO server_errors(day,route,kind,message,count,first_at,last_at) VALUES(?,'/archive','HttpError','Тестовый сервис не ответил',2,?,?)",
          args:[timestamp.slice(0,10),timestamp,timestamp]});
      }
      await context.addCookies([{name:'__Host-izna_session',value:process.env[token]!,url:site,secure:true,httpOnly:true,sameSite:'Lax'}]);
      const view=await context.newPage();
      const result=await view.goto('/cabinet/tech');
      expect(result?.headers()['cache-control']).toBe('private, no-store');
      expect(result?.headers()['x-robots-tag']).toContain('noindex');
      const snapshot=view.locator('[data-tech-snapshot]');
      if(token==='PRESENCE_TEST_OWNER_SESSION'){
        expect(result?.status()).toBe(200);
        await expect(snapshot).toBeVisible();
        const overview=snapshot.getByRole('region',{name:'Сводка'});
        await expect(overview).toBeVisible();
        const nav=snapshot.getByRole('navigation',{name:'Экраны Алдана'});
        await expect(nav.getByRole('link',{name:'Сводка'})).toHaveAttribute('aria-current','location');
        await expect(snapshot.locator('[data-aldan-screen]:visible')).toHaveCount(1);
        await expect(overview.getByRole('link',{name:'Ошибки сегодня (UTC)'})).toHaveAttribute('href','#tech-errors');
        await expect(overview.getByText('Нет данных',{exact:true})).toHaveCount(2);
        if(process.env.STAMP_SCREENSHOT_DIR&&test.info().project.name==='chromium'){
          await view.addStyleTag({content:'astro-dev-toolbar,.cat-intro{display:none!important}'});
          await view.evaluate(()=>document.fonts.ready);
          await view.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,'aldan-375-svodka.png'),fullPage:true,scale:'css'});
        }
        const errorsLink=overview.getByRole('link',{name:'Ошибки сегодня (UTC)'});
        await errorsLink.focus();
        await view.keyboard.press('Enter');
        await expect(view).toHaveURL(/#tech-errors$/);
        const errors=snapshot.getByRole('region',{name:'Ошибки сайта'});
        await expect(errors.getByRole('heading')).toBeFocused();
        await expect(errors.getByText('Сегодня (UTC)',{exact:true})).toBeVisible();
        await expect(errors.getByText('HttpError: Тестовый сервис не ответил')).toBeVisible();
        await expect(errors.getByRole('link',{name:'Журнал Vercel за последний час'})).toHaveAttribute('href','https://vercel.com/nemo-3e05/iznakurnozh-archive/logs');
        await expect(nav.getByRole('link',{name:'Ошибки'})).toHaveAttribute('aria-current','location');
        if(process.env.STAMP_SCREENSHOT_DIR&&test.info().project.name==='chromium'){
          await view.setViewportSize({width:390,height:844});
          await view.evaluate(()=>{
            document.documentElement.dataset.theme='dark';
            if(document.activeElement instanceof HTMLElement)document.activeElement.blur();
            window.scrollTo(0,0);
          });
          await view.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,'aldan-390-oshibki.png'),fullPage:true,scale:'css'});
        }
        await view.goBack();
        await expect(overview).toBeVisible();
        await nav.getByRole('link',{name:'Посещения'}).click();
        await expect(snapshot.getByRole('heading',{name:'Посетители'})).toBeVisible();
        await view.goto('/cabinet/tech#tech-turso');
        await expect(nav.getByRole('link',{name:'База и лимиты'})).toHaveAttribute('aria-current','location');
        await expect(snapshot.getByRole('heading',{name:'База данных'})).toBeVisible();
        await expect(snapshot.getByText(latestMigration,{exact:true})).toBeVisible();
        const turso=snapshot.getByRole('region',{name:'Turso: расход базы архива'});
        await expect(turso.getByText('Нет данных',{exact:true})).toHaveCount(3);
        await expect(turso.getByText('Доступ на чтение не настроен.',{exact:true})).toBeVisible();
        await snapshot.getByText('Строки в таблицах базы',{exact:true}).click();
        await expect(snapshot.getByText('users',{exact:true})).toBeVisible();
        await nav.getByRole('link',{name:'Выкладки'}).click();
        await expect(snapshot.getByText('Тестовый сайт',{exact:true})).toBeVisible();
        await expect(snapshot.getByRole('link',{name:'a'.repeat(40)})).toBeVisible();
        const vercel=snapshot.getByRole('region',{name:'Vercel',exact:true});
        await expect(vercel.getByText('Доступ на чтение не настроен',{exact:true})).toBeVisible();
        await expect(vercel.getByRole('link',{name:'Расход в Vercel'})).toHaveAttribute('href',/^https:\/\/vercel\.com\/d\?to=%2F%5Bteam%5D%2F%7E%2Fusage/);
        const mobileNav=view.locator('.cabinet-nav__mobile');
        const running=mobileNav.getByRole('link',{name:'Алдан включён',exact:true});
        await expect(running).toBeVisible();
        await expect(running).toHaveAttribute('href','/cabinet/tech');
        await expect(running).toHaveAttribute('aria-current','page');
        for(const width of [320,375,390]){
          await view.setViewportSize({width,height:844});
          expect(await view.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        }
        await view.setViewportSize({width:320,height:844});

        await view.goto('/cabinet/import');
        const idle=mobileNav.getByRole('link',{name:'Включить Алдан',exact:true});
        await expect(idle).toBeVisible();
        await expect(idle).toHaveAttribute('href','/cabinet/tech');
        await expect(idle).not.toHaveAttribute('aria-current','page');
      }else{
        expect(result?.status()).toBe(403);
        await expect(snapshot).toHaveCount(0);
        await expect(view.locator('a[href="/cabinet/tech"]')).toHaveCount(0);
      }
    }finally{
      await context.close();
      if(fixture){
        try{await fixture.execute("DELETE FROM server_errors WHERE route='/archive' AND message='Тестовый сервис не ответил'");}
        finally{fixture.close();}
      }
    }
  }
});

test('legacy fragments and all technical details remain available without JavaScript',async({browser})=>{
  // Firefox cannot seed the config's localStorage without scripts: newContext() hangs until the test times out.
  const context=await browser.newContext({storageState:{cookies:[],origins:[]},baseURL:site,ignoreHTTPSErrors:true,javaScriptEnabled:false,viewport:{width:375,height:844}});
  try{
    await context.addCookies([{name:'__Host-izna_session',value:process.env.PRESENCE_TEST_OWNER_SESSION!,url:site,secure:true,httpOnly:true}]);
    const page=await context.newPage();
    await page.goto('/cabinet/tech#tech-errors');
    const snapshot=page.locator('[data-tech-snapshot]');
    await expect(snapshot.locator('[data-aldan-screen]:visible')).toHaveCount(5);
    await expect(snapshot.getByRole('heading',{name:'Ошибки сайта'})).toBeInViewport();
    await snapshot.getByRole('navigation',{name:'Экраны Алдана'}).getByRole('link',{name:'База и лимиты'}).click();
    await expect(page).toHaveURL(/#tech-db$/);
    await expect(snapshot.getByRole('heading',{name:'База данных'})).toBeInViewport();
  }finally{await context.close();}
});
