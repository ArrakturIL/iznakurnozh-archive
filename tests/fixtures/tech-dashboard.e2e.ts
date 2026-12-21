import { expect, test } from '@playwright/test';
import { readdirSync } from 'node:fs';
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
    const context=await browser.newContext({baseURL:site,ignoreHTTPSErrors:true,viewport:{width:320,height:820}});
    try {
      await context.addCookies([{name:'__Host-izna_session',value:process.env[token]!,url:site,secure:true,httpOnly:true,sameSite:'Lax'}]);
      const view=await context.newPage();
      const result=await view.goto('/cabinet/tech');
      expect(result?.headers()['cache-control']).toBe('private, no-store');
      expect(result?.headers()['x-robots-tag']).toContain('noindex');
      const snapshot=view.locator('[data-tech-snapshot]');
      if(token==='PRESENCE_TEST_OWNER_SESSION'){
        expect(result?.status()).toBe(200);
        await expect(snapshot).toBeVisible();
        const overview=snapshot.getByRole('region',{name:'Коротко'});
        await expect(overview).toBeInViewport();
        await expect(overview.getByRole('link',{name:'Ошибки сегодня (UTC)'})).toHaveAttribute('href','#tech-errors');
        await expect(overview.getByText('Нет данных',{exact:true})).toHaveCount(2);
        await expect(snapshot.getByRole('heading',{name:'База данных'})).toBeVisible();
        await expect(snapshot.getByText(latestMigration,{exact:true})).toBeVisible();
        await expect(snapshot.getByText('Тестовый сайт',{exact:true})).toBeVisible();
        await expect(snapshot.getByRole('link',{name:'a'.repeat(40)})).toBeVisible();
        const vercel=snapshot.getByRole('region',{name:'Vercel',exact:true});
        await expect(vercel.getByText('Доступ на чтение не настроен',{exact:true})).toBeVisible();
        await expect(vercel.getByRole('link',{name:'Расход в Vercel'})).toHaveAttribute('href',/^https:\/\/vercel\.com\/d\?to=%2F%5Bteam%5D%2F%7E%2Fusage/);
        const errors=snapshot.getByRole('region',{name:'Ошибки сайта'});
        await expect(errors.getByText('Сегодня (UTC)',{exact:true})).toBeVisible();
        await expect(errors.getByRole('link',{name:'Журнал Vercel за последний час'})).toHaveAttribute('href','https://vercel.com/nemo-3e05/iznakurnozh-archive/logs');
        const turso=snapshot.getByRole('region',{name:'Turso: расход базы архива'});
        await expect(turso.getByText('Нет данных',{exact:true})).toHaveCount(3);
        await expect(turso.getByText('Доступ на чтение не настроен.',{exact:true})).toBeVisible();
        await snapshot.getByText('Строки в таблицах базы',{exact:true}).click();
        await expect(snapshot.getByText('users',{exact:true})).toBeVisible();
        const mobileNav=view.locator('.cabinet-nav__mobile');
        const running=mobileNav.getByRole('link',{name:'Алдан включён',exact:true});
        await expect(running).toBeVisible();
        await expect(running).toHaveAttribute('href','/cabinet/tech');
        await expect(running).toHaveAttribute('aria-current','page');
        expect(await view.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);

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
    }finally{ await context.close(); }
  }
});
