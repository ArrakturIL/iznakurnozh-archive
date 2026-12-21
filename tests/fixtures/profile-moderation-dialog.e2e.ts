import {expect,test} from '@playwright/test';
import {join} from 'node:path';

test('guest and profile owner do not see the moderation controls',async({page,context})=>{
  await page.goto('/authors/stamp-test');
  await expect(page.getByRole('heading',{name:'Штамп тест'})).toBeVisible();
  const trigger=page.getByRole('button',{name:'Управление личным делом'});
  await expect(trigger).toHaveCount(0);
  await context.addCookies([{name:'__Host-izna_session',value:process.env.STAMP_TEST_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await page.reload();
  await expect(trigger).toHaveCount(0);
});

test('moderation opens on demand and still hides and restores a profile',async({page,context,browserName})=>{
  await page.setViewportSize({width:375,height:740});
  await context.addCookies([{name:'__Host-izna_session',value:process.env.MEDIA_TEST_STAFF_SESSION!,url:'https://localhost:4322',secure:true,httpOnly:true,sameSite:'Lax'}]);
  await page.goto('/authors/profile-modal-test');
  const trigger=page.getByRole('button',{name:'Управление личным делом'});
  const dialog=page.getByRole('dialog',{name:'Управление личным делом'});
  const reason=page.getByLabel(/Причина решения/);
  await expect(reason).toBeHidden();
  await expect(page.getByRole('heading',{name:'Публикации в фондах'})).toBeVisible();
  await trigger.click();
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('button',{name:'Закрыть'})).toBeFocused();
  await expect(reason).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('button',{name:'Закрыть'}).click();
  await expect(dialog).toBeHidden();
  await expect(trigger).toBeFocused();
  await trigger.click();
  await dialog.getByRole('button',{name:'Скрыть профиль'}).click();
  await expect(dialog).toBeVisible();
  expect(await reason.evaluate((el:HTMLTextAreaElement)=>el.validity.valueMissing)).toBe(true);
  await reason.fill('Проверка редакторского окна');
  if(process.env.STAMP_SCREENSHOT_DIR){
    await page.screenshot({path:join(process.env.STAMP_SCREENSHOT_DIR,browserName+'-profile-dialog-mobile.png')});
  }
  const hide=page.waitForResponse(response=>response.url().endsWith('/hide')&&response.request().method()==='POST');
  await dialog.getByRole('button',{name:'Скрыть профиль'}).click();
  expect((await hide).ok()).toBe(true);
  await expect(trigger).toBeVisible();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('heading',{name:'Публикации в фондах'})).toHaveCount(0);
  await trigger.click();
  await expect(reason).not.toHaveAttribute('required');
  const restore=page.waitForResponse(response=>response.url().endsWith('/restore')&&response.request().method()==='POST');
  await dialog.getByRole('button',{name:'Восстановить профиль'}).click();
  expect((await restore).ok()).toBe(true);
  await expect(page.getByRole('heading',{name:'Публикации в фондах'})).toBeVisible();
});
