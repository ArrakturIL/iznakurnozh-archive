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
