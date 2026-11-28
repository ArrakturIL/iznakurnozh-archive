import { test, expect } from '@playwright/test';

test('theme choice survives refresh and client-side navigation in both directions',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.removeItem('iznakurnozh-theme'));
  await page.reload();
  const toggle=page.locator('[data-theme-toggle]');
  for(const chosen of ['dark','light'] as const){
    const current=await page.locator('html').getAttribute('data-theme');
    if(current!==chosen) await toggle.click();
    await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
    expect(await page.evaluate(()=>localStorage.getItem('iznakurnozh-theme'))).toBe(chosen);
    for(const path of ['/about','/cabinet','/archive','/']){
      const pageSwap=page.waitForEvent('framenavigated').catch(()=>null);
      await page.locator('a[href="'+path+'"]').first().click();
      await expect(page).toHaveURL(new RegExp(path==='/cabinet'?'/login
      await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
      await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed',String(chosen==='dark'));
      void pageSwap;
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
  }
});

test('incoming Astro documents carry theme before DOM swap',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('iznakurnozh-theme','dark'));
  await page.reload();
  await page.evaluate(()=>{
    (window as Window & { __themeSwapChecks?: boolean[] }).__themeSwapChecks=[];
    document.addEventListener('astro:before-swap',(event)=>{
      const next=(event as Event & {newDocument:Document}).newDocument;
      (window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks?.push(next.documentElement.dataset.theme==='dark');
    });
  });
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks)).toEqual([true]);
});
:path==='/'?'/
      await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
      await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed',String(chosen==='dark'));
      void pageSwap;
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
  }
});

test('incoming Astro documents carry theme before DOM swap',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('iznakurnozh-theme','dark'));
  await page.reload();
  await page.evaluate(()=>{
    (window as Window & { __themeSwapChecks?: boolean[] }).__themeSwapChecks=[];
    document.addEventListener('astro:before-swap',(event)=>{
      const next=(event as Event & {newDocument:Document}).newDocument;
      (window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks?.push(next.documentElement.dataset.theme==='dark');
    });
  });
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks)).toEqual([true]);
});
:path+'
      await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
      await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed',String(chosen==='dark'));
      void pageSwap;
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
  }
});

test('incoming Astro documents carry theme before DOM swap',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('iznakurnozh-theme','dark'));
  await page.reload();
  await page.evaluate(()=>{
    (window as Window & { __themeSwapChecks?: boolean[] }).__themeSwapChecks=[];
    document.addEventListener('astro:before-swap',(event)=>{
      const next=(event as Event & {newDocument:Document}).newDocument;
      (window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks?.push(next.documentElement.dataset.theme==='dark');
    });
  });
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks)).toEqual([true]);
});
));
      await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
      await expect(page.locator('[data-theme-toggle]')).toHaveAttribute('aria-pressed',String(chosen==='dark'));
      void pageSwap;
    }
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme',chosen);
  }
});

test('incoming Astro documents carry theme before DOM swap',async({page})=>{
  await page.goto('/');
  await page.evaluate(()=>localStorage.setItem('iznakurnozh-theme','dark'));
  await page.reload();
  await page.evaluate(()=>{
    (window as Window & { __themeSwapChecks?: boolean[] }).__themeSwapChecks=[];
    document.addEventListener('astro:before-swap',(event)=>{
      const next=(event as Event & {newDocument:Document}).newDocument;
      (window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks?.push(next.documentElement.dataset.theme==='dark');
    });
  });
  await page.locator('a[href="/about"]').first().click();
  await expect(page).toHaveURL(/\/about$/);
  expect(await page.evaluate(()=>(window as Window & {__themeSwapChecks?:boolean[]}).__themeSwapChecks)).toEqual([true]);
});
