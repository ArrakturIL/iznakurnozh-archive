import {test,expect} from '@playwright/test';
import {join} from 'node:path';
const shot=(name:string)=>join(process.env.STAMP_SCREENSHOT_DIR!,name);

test('home stays short and the catalogue pages through every post',async({page,browserName})=>{
  test.skip(browserName !== 'chromium' || process.env.STAMP_BASELINE==='1');
  for(const width of [375,1280]){
    await page.setViewportSize({width,height:850});
    await page.goto('/');
    await expect(page.locator('.archive-card-grid .post-card')).toHaveCount(6);
    const more=page.getByRole('link',{name:/^Весь архив: \d+ документ/});
    await expect(more).toHaveAttribute('href','/archive');
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await more.scrollIntoViewIfNeeded();
    await page.screenshot({path:shot(`home-${width}.jpg`),quality:70,scale:'css'});

    await page.goto('/archive');
    const cards=page.locator('.archive-card-grid .post-card');
    await expect(cards).toHaveCount(24);
    const summary=page.locator('#archive-results-summary');
    await expect(summary).toHaveText(/^Публикаций найдено: (\d+) · страница 1 из 2$/);
    const total=Number((await summary.textContent())!.match(/\d+/)![0]);
    expect(total).toBeGreaterThan(24);
    const pager=page.getByRole('navigation',{name:'Страницы каталога'});
    await expect(pager.getByRole('link',{name:'Страница 1'})).toHaveAttribute('aria-current','page');
    await expect(pager.getByRole('link',{name:/Назад/})).toHaveCount(0);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);

    await pager.getByRole('link',{name:/Дальше/}).click();
    await expect(page).toHaveURL(url=>url.pathname==='/archive' && url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2`);
    await expect(cards).toHaveCount(total-24);
    await expect(page.getByRole('navigation',{name:'Страницы каталога'}).getByRole('link',{name:'Страница 2'})).toHaveAttribute('aria-current','page');
    await expect(page.locator('#archive-results')).toBeFocused();
    await page.getByRole('navigation',{name:'Страницы каталога'}).scrollIntoViewIfNeeded();
    await page.screenshot({path:shot(`archive-page2-${width}.jpg`),quality:70,scale:'css'});

    await cards.last().click();
    await page.getByRole('link',{name:'Вернуться к результатам'}).click();
    await expect(page).toHaveURL(url=>url.searchParams.get('page')==='2');
    await expect(summary).toHaveText(`Публикаций найдено: ${total} · страница 2 из 2`);
  }
  // Filtering starts over from the first page; a page past the end shows the last one.
  await page.goto('/archive?page=2');
  const picker=page.locator('[data-archive-rubrics]');
  if (await picker.getAttribute('open') === null) await picker.locator('summary').click();
  await page.getByRole('link',{name:'История',exact:true}).click();
  await expect(page).toHaveURL(url=>!url.searchParams.has('page'));
  await page.goto('/archive?page=99');
  await expect(page.locator('#archive-results-summary')).toHaveText(/страница 2 из 2$/);
});
