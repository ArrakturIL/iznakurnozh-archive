import {test,expect} from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// When auth is disabled in local CI, verify the actual restricted-state UI.
// Role-specific screenshots need an isolated authenticated test database.
test.setTimeout(180_000);
const routes=[
  {path:'/cabinet',name:'guest-sign-in',heading:'Вход в архив'},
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

/* The authenticated role navigation is supplied by the server. In offline CI,
   inject the same structure to exercise the actual mobile CSS and selector. */
test('cabinet mobile selector is compact and navigates, desktop sidebar remains',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/cabinet/new');
  await page.evaluate(()=>{
    const nav=document.createElement('nav');
    nav.className='cabinet-nav';
    nav.setAttribute('aria-label','Разделы кабинета');
    nav.innerHTML=`
      <div class="cabinet-nav__mobile">
        <div class="cabinet-nav__mobile-meta"><strong>Личный кабинет</strong><span>Тест · Автор</span></div>
        <label class="cabinet-nav__mobile-label" for="cabinet-section-select">Перейти в раздел</label>
        <select class="cabinet-nav__select" id="cabinet-section-select" data-cabinet-switch>
          <optgroup label="Моё">
            <option value="/cabinet">Мои материалы</option>
            <option value="/cabinet/new" selected>Новый материал</option>
          </optgroup>
        </select>
      </div>
      <div class="cabinet-nav__body"><div class="cabinet-nav__group">
        <div class="cabinet-nav__heading">Моё</div>
        <div class="cabinet-nav__links"><a class="cabinet-nav__link" href="/cabinet">Мои материалы</a>
        <a class="cabinet-nav__link" href="/cabinet/new" aria-current="page">Новый материал</a></div>
      </div></div>
      <div class="cabinet-nav__identity"><strong>Тест</strong><span>Автор</span>
        <form><button class="cabinet-nav__logout" type="button">Выйти</button></form>
      </div>`;
    document.querySelector('.cabinet-main')?.before(nav);
    document.dispatchEvent(new Event('astro:page-load'));
  });
  const nav=page.getByRole('navigation',{name:'Разделы кабинета'});
  const select=nav.getByRole('combobox',{name:'Перейти в раздел'});
  await expect(select).toBeVisible();
  await expect(select).toHaveValue('/cabinet/new');
  await expect(nav.locator('.cabinet-nav__body')).toBeHidden();
  await expect(nav.getByRole('button',{name:'Выйти'})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);
  await page.setViewportSize({width:768,height:900});
  await expect(select).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({width:1280,height:900});
  await expect(select).toBeHidden();
  await expect(nav.getByRole('link',{name:'Мои материалы'})).toBeVisible();
  await page.setViewportSize({width:375,height:812});
  await select.selectOption('/cabinet');
  await expect(page).toHaveURL(/\/login\/?$/);
  await expect(page.getByRole('heading',{name:'Вход в архив'})).toBeVisible();
});
