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
   inject the same markup CabinetNav renders for a staff account to exercise the
   real mobile CSS and the folder script. */
test('cabinet mobile folders stay visible, switch in place and navigate; desktop sidebar remains',async({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.goto('/cabinet/new');
  await page.evaluate(()=>{
    const nav=document.createElement('nav');
    nav.className='cabinet-nav';
    nav.setAttribute('aria-label','Разделы кабинета');
    nav.innerHTML=`
      <div class="cabinet-nav__mobile" data-cabinet-folders>
        <div class="cabinet-nav__mobile-meta"><strong>Личный кабинет</strong><span>Тест · Редактор</span></div>
        <div class="cabinet-folders__tabs">
          <a class="cabinet-folders__tab" href="/cabinet/profile" data-folder-tab="mine" aria-controls="cabinet-folder-mine" aria-expanded="true">Моё дело</a>
          <a class="cabinet-folders__tab" href="/cabinet/admin" data-folder-tab="editorial" aria-controls="cabinet-folder-editorial" aria-expanded="false">Редакция</a>
        </div>
        <div class="cabinet-folders__sheet" id="cabinet-folder-mine" data-folder-sheet="mine" role="group" aria-label="Моё дело">
          <a class="cabinet-folders__link" href="/cabinet/profile">Профиль</a>
          <a class="cabinet-folders__link" href="/cabinet">Мои материалы</a>
          <a class="cabinet-folders__link" href="/cabinet/new" aria-current="page">Новый материал</a>
        </div>
        <div class="cabinet-folders__sheet" id="cabinet-folder-editorial" data-folder-sheet="editorial" role="group" aria-label="Редакция" hidden>
          <a class="cabinet-folders__link" href="/cabinet/admin">Сводка</a>
          <a class="cabinet-folders__link" href="/cabinet/moderation">На проверке</a>
          <a class="cabinet-folders__link" href="/cabinet/removals">Изъятия</a>
        </div>
      </div>
      <div class="cabinet-nav__body"><div class="cabinet-nav__group">
        <div class="cabinet-nav__heading">Моё дело</div>
        <div class="cabinet-nav__links"><a class="cabinet-nav__link" href="/cabinet">Мои материалы</a>
        <a class="cabinet-nav__link" href="/cabinet/new" aria-current="page">Новый материал</a></div>
      </div></div>
      <div class="cabinet-nav__identity"><strong>Тест</strong><span>Редактор</span>
        <form><button class="cabinet-nav__logout" type="button">Выйти</button></form>
      </div>`;
    document.querySelector('.cabinet-main')?.before(nav);
    document.dispatchEvent(new Event('astro:page-load'));
  });
  const nav=page.getByRole('navigation',{name:'Разделы кабинета'});
  const mobile=nav.locator('.cabinet-nav__mobile');
  await expect(nav.locator('select')).toHaveCount(0);
  await expect(mobile.getByRole('link',{name:'Новый материал'})).toHaveAttribute('aria-current','page');
  await expect(mobile.getByRole('link',{name:'Сводка'})).toBeHidden();
  await expect(nav.locator('.cabinet-nav__body')).toBeHidden();
  await expect(nav.getByRole('button',{name:'Выйти'})).toBeVisible();
  for (const link of await mobile.locator('a:visible').all()) {
    expect((await link.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(40);
  }
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(375);

  // A folder spine opens its sheet in place, without leaving the page.
  await mobile.getByRole('link',{name:'Редакция'}).click();
  await expect(page).toHaveURL(/\/cabinet\/new\/?$/);
  await expect(mobile.getByRole('link',{name:'Редакция'})).toHaveAttribute('aria-expanded','true');
  await expect(mobile.getByRole('link',{name:'Моё дело'})).toHaveAttribute('aria-expanded','false');
  await expect(mobile.getByRole('link',{name:'Сводка'})).toBeVisible();
  await expect(mobile.getByRole('link',{name:'Профиль'})).toBeHidden();
  const result=await new AxeBuilder({page}).include('.cabinet-nav').analyze();
  expect(result.violations.filter(v=>['serious','critical'].includes(v.impact??''))).toEqual([]);

  await page.setViewportSize({width:768,height:900});
  await expect(mobile).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(768);
  await page.setViewportSize({width:1280,height:900});
  await expect(mobile).toBeHidden();
  await expect(nav.locator('.cabinet-nav__body').getByRole('link',{name:'Мои материалы'})).toBeVisible();

  // Section links are ordinary navigation.
  await page.setViewportSize({width:375,height:812});
  await mobile.getByRole('link',{name:'Сводка'}).click();
  await expect(page).toHaveURL(/\/cabinet\/admin\/?$/);
});
