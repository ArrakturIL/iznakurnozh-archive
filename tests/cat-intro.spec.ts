import { expect, test, type Page } from '@playwright/test';

// Other specs start with the cat already seen (playwright.config.ts storageState); here we are a first-time visitor.
test.use({ storageState: { cookies: [], origins: [] } });
test.describe.configure({ timeout: 90_000 });

const overlay = (page: Page) => page.locator('.cat-intro');
const bubble = (page: Page) => page.locator('.cat-intro__bubble');

async function centreHitsOverlay(page: Page) {
  return page.evaluate(() => {
    const hit = document.elementFromPoint(innerWidth / 2, innerHeight / 2);
    return Boolean(hit?.closest('.cat-intro'));
  });
}

test('first visit: the cat plays over the page, cannot be dismissed, never blocks it and returns after a day away', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.goto('/');
  await expect(overlay(page)).toBeAttached({ timeout: 15_000 });
  await expect(overlay(page)).toHaveAttribute('data-cat-phase','enter');
  expect(await page.evaluate(() => localStorage.getItem('iznakurnozh-cat-seen'))).not.toBeNull();

  // Clicks and keys go through to the page; the cat stays.
  expect(await centreHitsOverlay(page)).toBe(false);
  await page.mouse.click(5, 300);
  await page.keyboard.press('Escape');
  await expect(overlay(page)).toBeAttached();

  // The cat sits, turns to the viewer and recognizes them before speaking.
  for (const phase of ['sit','turn','recognize']) {
    await expect(overlay(page)).toHaveAttribute('data-cat-phase', phase, { timeout: 12000 });
  }
  // Greeting appears in the middle of the screen.
  await expect(bubble(page)).toHaveClass(/cat-intro__bubble--on/, { timeout: 20_000 });
  await expect(bubble(page)).toHaveText('Мнэ-э… Знакомое лицо. Проходите. Я, кажется, даже рад вас видеть.');
  const box = await bubble(page).boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(1280);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(Math.abs(box!.x + box!.width / 2 - 640)).toBeLessThan(4);
  expect(await centreHitsOverlay(page)).toBe(false);

  // Leaves by itself, and does not come back while the visitor keeps visiting.
  await expect(overlay(page)).toHaveAttribute('data-cat-phase','exit',{timeout:16000});
  await expect(overlay(page)).toHaveCount(0, { timeout: 40_000 });
  await page.reload();
  await page.waitForLoadState('load');
  await page.waitForTimeout(1500);
  await expect(overlay(page)).toHaveCount(0);

  // After a day away it greets again.
  await page.evaluate(() => localStorage.setItem('iznakurnozh-cat-seen', new Date(Date.now() - 25 * 3600_000).toISOString()));
  await page.reload();
  await expect(overlay(page)).toBeAttached({ timeout: 15_000 });
});

test('phone: the cat fits the screen, adds no sideways scroll and the page still scrolls', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 });
  await page.goto('/');
  await expect(overlay(page)).toBeAttached({ timeout: 15_000 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  const tall = await page.evaluate(() => document.documentElement.scrollHeight > innerHeight + 50);
  if (tall) {
    await page.mouse.move(187, 380);
    await page.mouse.wheel(0, 400);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(0);
    await page.evaluate(() => scrollTo(0, 0));
  }

  await expect(bubble(page)).toHaveClass(/cat-intro__bubble--on/, { timeout: 20_000 });
  const box = await bubble(page).boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(375);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(await overflow()).toBeLessThanOrEqual(0);
  await expect(overlay(page)).toHaveCount(0, { timeout: 40_000 });
});

test('reduced motion: no cat and no request for animation resources', async ({ browser }) => {
  const context = await browser.newContext({ baseURL: test.info().project.use.baseURL, reducedMotion: 'reduce', viewport: { width: 1280, height: 860 } });
  const page = await context.newPage();
  const assets: string[] = [];
  page.on('request', request => {
    if (/\/cat-vasily(?:-live)?\//.test(new URL(request.url()).pathname)) assets.push(request.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  await expect(overlay(page)).toHaveCount(0);
  expect(assets).toEqual([]);
  await context.close();
});

for (const width of [375,1280]) {
  test(`recording: complete animation at ${width}px`, async ({browser},info)=>{
    const viewport={width,height:800};
    const context=await browser.newContext({baseURL:info.project.use.baseURL,viewport,
      colorScheme:'dark',recordVideo:{dir:info.outputDir,size:viewport}});
    const page=await context.newPage();
    const video=page.video()!;
    try {
      await page.goto('/');
      await expect(overlay(page)).toHaveAttribute('data-cat-renderer',/^(mesh|canvas)$/,{timeout:15_000});
      await expect(bubble(page)).toHaveClass(/cat-intro__bubble--on/,{timeout:20_000});
      await expect(overlay(page)).toHaveCount(0,{timeout:35_000});
    } finally {
      await context.close();
      await video.saveAs(info.outputPath(`vasily-${width}.webm`));
    }
  });
}

test('without WebGL the software mesh still advances through the turn and speaks',async({page})=>{
  await page.setViewportSize({width:375,height:840});
  await page.addInitScript(()=>{
    const context=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type:string,...args:unknown[]){
      if(type==='webgl'||type==='webgl2'||type==='experimental-webgl')return null;
      return Reflect.apply(context,this,[type,...args]);
    } as typeof context;
  });
  await page.goto('/');
  await expect(overlay(page)).toHaveAttribute('data-cat-renderer','canvas',{timeout:15_000});
  await expect(overlay(page)).toHaveAttribute('data-cat-phase','turn',{timeout:20_000});
  await expect(bubble(page)).toHaveClass(/cat-intro__bubble--on/,{timeout:20_000});
  await expect(overlay(page)).toHaveCount(0,{timeout:35_000});
});
