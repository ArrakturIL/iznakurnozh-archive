import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// When auth is disabled in local CI, verify the actual restricted-state UI.
// Role-specific screenshots need an isolated authenticated test database.
test.setTimeout(180_000);
const routes=[
  {path:'/cabinet',name:'my-articles',heading:'Мои материалы'},
  {path:'/cabinet/new',name:'editor',heading:'Новый материал'},
  {path:'/cabinet/admin',name:'overview',heading:'Сводка редакции'},
  {path:'/cabinet/moderation',name:'moderation',heading:'На проверке'},
  {path:'/cabinet/removals',name:'removals',heading:'Изъятия'},
  {path:'/cabinet/users',name:'users',heading:'Пользователи'},
  {path:'/cabinet/audit',name:'audit',heading:'Журнал действий'},
  {path:'/cabinet/appeals',name:'appeals',heading:'Обжалования'},
  {path:'/cabinet/articles/11111111-1111-4111-8111-111111111111',name:'article-case',heading:'Материал недоступен'},
] as const;

for (const width of [375,768,1280]) {
  for (const theme of ['light','dark'] as const) {
    test('cabinet restricted-state UI: '+width+'px / '+theme,async({page})=>{
      await page.setViewportSize({width,height:900});
      for (const route of routes) {
        await page.goto(route.path);
        await page.evaluate(value=>{
          localStorage.setItem('iznakurnozh-theme',value);
          document.documentElement.setAttribute('data-theme',value);
        },theme);
        await page.reload();
        await expect(page.getByRole('heading',{name:route.heading,exact:true})).toBeVisible();
        await page.evaluate(()=>document.fonts.ready);
        expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
        const result=await new AxeBuilder({page}).analyze();
        expect(result.violations.filter(v=>['serious','critical'].includes(v.impact??'')),
          route.name+' '+width+'px '+theme+' accessibility').toEqual([]);
        await page.screenshot({
          path:'test-results/screenshots/cabinet-'+route.name+'-'+width+'-'+theme+'.png',
          fullPage:true,animations:'disabled'
        });
      }
    });
  }
}

/* The CI guest session cannot display a real role menu. Insert its actual
   class structure to regression-test responsive styles and the enhancer. */
test('cabinet mobile menu opens, closes and stays usable across viewports',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/cabinet');
  await page.evaluate(()=>{
    const nav=document.createElement('nav');
    nav.className='cabinet-nav';
    nav.setAttribute('aria-label','Разделы кабинета');
    nav.dataset.menuOpen='false';
    nav.innerHTML=`
      <button class="cabinet-nav__toggle" type="button" aria-expanded="false" aria-controls="cabinet-nav-sections">
        <span><strong>Разделы кабинета</strong></span>
        <span class="cabinet-nav__toggle-symbol" aria-hidden="true">☰</span>
      </button>
      <div class="cabinet-nav__body" id="cabinet-nav-sections">
        <div class="cabinet-nav__group"><div class="cabinet-nav__heading">Моё</div>
          <div class="cabinet-nav__links">
            <a class="cabinet-nav__link" href="/cabinet" aria-current="page">Мои материалы</a>
            <a class="cabinet-nav__link" href="/cabinet/new">Новый материал</a>
          </div>
        </div>
      </div>`;
    document.querySelector('.cabinet-main')?.before(nav);
    document.dispatchEvent(new Event('astro:page-load'));
  });
  const nav=page.getByRole('navigation',{name:'Разделы кабинета'});
  const toggle=nav.getByRole('button',{name:'Разделы кабинета'});
  const links=nav.locator('.cabinet-nav__body');
  await expect(toggle).toBeVisible();
  await expect(links).toBeHidden();
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-expanded','true');
  await expect(links).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await toggle.press('Escape');
  await expect(toggle).toHaveAttribute('aria-expanded','false');
  await expect(links).toBeHidden();
  await expect(toggle).toBeFocused();
  await page.setViewportSize({width:768,height:900});
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(links).toBeVisible();
  await page.setViewportSize({width:1280,height:900});
  await expect(toggle).toBeHidden();
  await expect(links).toBeVisible();
});
