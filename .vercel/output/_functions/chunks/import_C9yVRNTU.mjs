import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$SegmentedControl } from './SegmentedControl_C3lKedrL.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { f as IMPORT_MAX_ITEMS } from './article-import_Wv8N5s3D.mjs';
import { l as listRubrics } from './public-articles_CqyE0w3I.mjs';
import { m as listOwnArticles } from './article-service_wSq4JvYO.mjs';

const prerender = false;
const $$Import = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Import;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null, unavailable = false, rubrics = [];
  let imported = [];
  try {
    if (authEnabled()) {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "article:import")) {
        rubrics = await listRubrics(database());
        imported = await listOwnArticles(database(), account.id, "imported", 200);
      }
    }
  } catch {
    unavailable = true;
  }
  const allowed = !!account && can(account.role, "article:import");
  const waiting = imported.filter((a) => ["draft", "changes_requested"].includes(a.status)).map((a) => a.id);
  if (unavailable) Astro2.response.status = 503;
  else if (!allowed) Astro2.response.status = 403;
  const example = '{"n": 1, "title": "Заголовок", "title_generated": false, "author": "Имя Фамилия", "author_url": "https://www.facebook.com/…", "body": "Первый абзац.\\n\\nВторой абзац.", "source_url": "https://www.facebook.com/groups/…/posts/…", "source_published_at": "2017-03-14", "rubric_slug": null, "media": "нет", "complete": true, "note": null}';
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "clientNavigation": !allowed, "title": "Импорт — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell account-shell--stack"> <header class="import-head"> <h1 class="account-title">Импорт</h1> <p class="account-intro">Выгрузка постов из группы → проверка здесь → посты сразу появляются в архиве. Очередь редакции нужна, только если права надо уточнить.</p> </header> ${allowed ? renderTemplate`<div data-import class="import"> <ol class="import-steps" aria-label="Шаги импорта"> <li class="import-step" data-step="1" aria-current="step"><span class="import-step__num">1</span>Выгрузка и фото</li> <li class="import-step" data-step="2"><span class="import-step__num">2</span>Проверка</li> <li class="import-step" data-step="3"><span class="import-step__num">3</span>Публикация</li> </ol> <form class="import-card import-source" data-import-form novalidate> <label class="import-drop" data-drop> <input class="import-drop__input" type="file" multiple accept=".jsonl,.json,.txt,.zip,application/json,text/plain,application/zip,image/jpeg,image/png,image/webp,image/gif,image/avif,.heic,.heif" data-import-files aria-describedby="import-drop-hint"> <span class="import-drop__icon" aria-hidden="true">⇣</span> <span class="import-drop__text"><span class="import-drop__title">Выгрузка и фото</span><span class="import-drop__hint" id="import-drop-hint">Перетащи сюда или нажми, чтобы выбрать: файл .jsonl и ZIP с фото, можно сразу оба.</span></span> </label> <ul class="import-files" data-import-files-list hidden></ul> <details class="import-paste" data-import-paste> <summary>Вставить текст выгрузки вручную</summary> ${renderComponent($$result2, "Field", $$Field, { "id": "import-text", "label": "Текст выгрузки", "name": "text", "multiline": true, "rows": 7, "spellcheck": "false", "fieldClass": "import-text", "placeholder": 'Ответ Muse целиком: записи {"title": "…", "author": "…", "author_url": "…", "body": "…"} и текст между ними.' })} </details> <div class="import-source__foot"> ${renderComponent($$result2, "Button", $$Button, { "type": "submit", "data-import-check": true, "disabled": true }, { "default": async ($$result3) => renderTemplate`Проверить` })} ${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-import-status": true })} <details class="import-format"><summary>Формат записи</summary><pre><code>${example}</code></pre> <p>Обязательны <code>author</code> и <code>body</code>. <code>author_url</code> — профиль автора в Facebook: по нему участник сайта найдёт свои посты. Фото — в ZIP, имя файла <code>&lt;номер поста из ссылки&gt;_&lt;порядок&gt;.jpg</code>; подписи — в <code>"images": [${"{"}"file": "1234567890_1.jpg", "caption": "…"${"}"}]</code>. Дата — <code>ГГГГ-ММ-ДД</code>. Рубрики: ${rubrics.map((r) => r.slug).join(", ")}. Строки из одних хэштегов снимаются. До ${IMPORT_MAX_ITEMS} записей за раз; повторы и изъятые тексты пропускаются. Рубрику можно указать слагом или по-русски («Социология»). Без рубрики можно — её можно поставить потом.</p></details> </div> </form> <section class="import-card" data-import-result hidden aria-labelledby="import-summary-heading"> <h2 class="visually-hidden" id="import-summary-heading">Результат проверки</h2> <p class="import-summary-line" id="import-summary" data-import-summary></p> <div class="import-filters" role="group" aria-label="Показать записи" data-import-filters> <button type="button" class="import-filter" data-filter="all" aria-pressed="true">Все <span data-count="all"></span></button> <button type="button" class="import-filter import-filter--create" data-filter="create" aria-pressed="false">Будут созданы <span data-count="create"></span></button> <button type="button" class="import-filter import-filter--update" data-filter="update" aria-pressed="false">Обновятся <span data-count="update"></span></button> <button type="button" class="import-filter import-filter--skip" data-filter="skip" aria-pressed="false">Пропуск <span data-count="skip"></span></button> <button type="button" class="import-filter import-filter--error" data-filter="error" aria-pressed="false">Ошибки <span data-count="error"></span></button> </div> <ol class="import-rows" data-import-rows></ol> <details class="import-ignored-box" data-import-unmatched hidden><summary data-import-unmatched-title></summary><ul class="import-ignored" data-import-unmatched-list></ul></details> <details class="import-ignored-box" data-import-ignored hidden><summary>Пропущенный текст между записями</summary><ul class="import-ignored" data-import-ignored-list></ul></details> <div class="import-commit" data-import-commit-bar> <div class="import-commit__rights" data-import-rights>${renderComponent($$result2, "SegmentedControl", $$SegmentedControl, { "id": "import-rights", "label": "Основание для публикации", "name": "rights_status", "required": true, "value": "", "options": [{ value: "permission", label: "Есть разрешение автора / правообладателя" }, { value: "review", label: "Нужно уточнить права" }, { value: "own", label: "Я автор этих текстов" }] })}</div> <div class="import-commit__actions">${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-import-commit-status": true })}${renderComponent($$result2, "Button", $$Button, { "type": "button", "data-import-commit": true, "disabled": true }, { "default": async ($$result3) => renderTemplate`Опубликовать` })}</div> </div> </section> <section class="import-card import-run" data-import-run hidden aria-labelledby="import-run-title"> <div class="import-term"> <div class="import-term__bar"><span class="import-term__lamp import-term__lamp--g" aria-hidden="true"></span><span class="import-term__lamp" aria-hidden="true"></span><span class="import-term__lamp import-term__lamp--r" aria-hidden="true"></span><span>ЭВМ «АЛДАН» · ИМПОРТ</span></div> <h2 class="import-term__title" id="import-run-title" data-run-title>Импорт</h2> <div class="import-term__progress" data-run-progress><span class="import-term__meter" data-run-meter aria-hidden="true"></span><span role="progressbar" aria-label="Публикация постов" aria-valuemin="0" data-run-count></span><span class="import-term__photos" data-run-photos></span></div> <p class="import-term__now" data-run-now aria-live="polite"></p> <ol class="import-term__posts" data-run-posts tabindex="0" aria-label="Посты"></ol> <ul class="import-term__errors" data-run-errors hidden></ul> <p class="import-term__note" data-run-note aria-live="polite"></p> </div> </section> <div data-import-drafts>${waiting.length > 0 && renderTemplate`<section class="import-card import-pending" aria-label="Не опубликованы"> <p class="import-pending__text">Импортированные, но не опубликованные: <strong>${waiting.length}</strong>. Без рубрики можно.</p> ${renderComponent($$result2, "Button", $$Button, { "type": "button", "data-import-submit-all": true, "data-ids": waiting.join(" ") }, { "default": async ($$result3) => renderTemplate`Опубликовать` })} ${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-import-submit-status": true })} </section>`}</div> </div>` : renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "type": unavailable ? "unavailable" : "restricted", "title": unavailable ? "Раздел недоступен" : "Доступ ограничен", "description": unavailable ? "Сервис временно недоступен." : "Импорт доступен только суперпользователю." })}`} </div> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/import.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/import.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/import.astro";
const $$url = "/cabinet/import";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Import,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
