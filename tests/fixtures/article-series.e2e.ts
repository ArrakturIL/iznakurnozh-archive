import {test,expect} from '@playwright/test';
import {createClient} from '@libsql/client';
import {join} from 'node:path';

const id=(n:number)=>'00000000-0000-4000-8000-0000000005e'+n;
const db=()=>createClient({url:process.env.STAMP_TEST_DB!});
const first='Немного о любви. Как оно было в древней Греции (5-4 век до нашей эры). Часть 1';
const second='Немного о любви: как оно было в древней Греции. Часть 2';
test.beforeAll(async()=>{
 const client=db();
 const rows:[number,string,string][]=[
  [1,first,'Начало.'],
  [2,second,'первая часть здесь https://www.facebook.com/groups/iznakurnozh/permalink/900001/\n\nВ Элладе. Другой пост https://www.facebook.com/groups/iznakurnozh/permalink/900777/'],
  [3,'Немного о любви: как оно было в древней Греции. Часть 3','Конец.'],
 ];
 for(const [n,title,body] of rows)await client.execute({sql:"INSERT OR REPLACE INTO articles(id,submitter_id,title,attributed_author_name,body,source_url,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'stamp-user',?,'Автор частей',?,?,'own','published','2025-01-01','media-staff','2025-05-01')",args:[id(n),title,body,'https://www.facebook.com/groups/iznakurnozh/posts/90000'+n]});
 client.close();
});
test.afterAll(async()=>{const client=db();await client.execute("DELETE FROM articles WHERE attributed_author_name='Автор частей'");client.close();});

test('parts lead to each other and a quoted group post opens in the archive',async({page})=>{
 await page.setViewportSize({width:375,height:850});
 await page.goto('/archive/p/'+id(2));
 const body=page.locator('.article-body');
 const quoted=body.getByRole('link',{name:'Открыть в архиве: '+first,exact:true});
 await expect(quoted).toHaveAttribute('href','/archive/p/'+id(1));
 await expect(body.getByRole('link',{name:'Открыть ссылку · Facebook',exact:true})).toHaveAttribute('href','https://www.facebook.com/groups/iznakurnozh/permalink/900777/');
 const line=page.locator('nav[aria-label="Соседние части"]'),cards=page.locator('nav[aria-label="Другие части"]');
 await expect(line.getByRole('link')).toHaveText(['← Часть 1','Часть 3 →']);
 for(const link of await line.getByRole('link').all())expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44);
 await expect(cards.locator('.prevnext__title')).toHaveText([first,'Немного о любви: как оно было в древней Греции. Часть 3']);
 expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
 await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR!,'series-375.png'),fullPage:true,style:'astro-dev-toolbar{display:none}'});
 await page.setViewportSize({width:1280,height:900});
 await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR!,'series-1280.png'),fullPage:true,style:'astro-dev-toolbar{display:none}'});
 await line.getByRole('link',{name:'Часть 1'}).click();
 await expect(page.locator('.post__title')).toHaveText(first);
 await expect(line.getByRole('link')).toHaveText(['Часть 2 →']);
 await page.goto('/archive/p/00000000-0000-4000-8000-000000000001');
 await expect(page.locator('.series-line,.prevnext')).toHaveCount(0);
});
