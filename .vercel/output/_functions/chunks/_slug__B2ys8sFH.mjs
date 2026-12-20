import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute, bi as unescapeHTML, F as Fragment } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$EditorToolbar } from './EditorToolbar_Cz2LPRtT.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { i as isPageSlug, a as PAGE_TITLE_MAX, b as PAGE_BODY_MAX } from './site-pages_3TC76hyJ.mjs';
import { e as editableSitePage, a as pageHistory } from './site-page-service_GDq4X9NO.mjs';
import { r as renderPageMarkdown } from './page-markdown_Dx-dnhxv.mjs';

const prerender = false;
const $$slug = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$slug;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null, page = null, history = [];
  try {
    if (authEnabled()) account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
    if (!account || !can(account.role, "pages:edit")) Astro2.response.status = 403;
    else if (!isPageSlug(Astro2.params.slug)) Astro2.response.status = 404;
    else {
      page = await editableSitePage(database(), Astro2.params.slug);
      history = await pageHistory(database(), account.id, page.slug);
    }
  } catch {
    Astro2.response.status = 503;
    page = null;
  }
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "clientNavigation": !page, "title": "Правка страницы — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet/pages">Страницы</a> / Правка</div> <h1 class="account-title">Правка страницы</h1> ${page ? renderTemplate`<div data-page-editor${addAttribute(page.slug, "data-slug")}${addAttribute(page.version, "data-version")}> <div class="page-editor-grid"> <section class="account-panel"> <form data-page-form class="account-fields"> ${renderComponent($$result2, "Field", $$Field, { "id": "page-title", "label": "Заголовок", "name": "title", "required": true, "maxlength": PAGE_TITLE_MAX, "value": page.title })} ${renderComponent($$result2, "Field", $$Field, { "id": "page-body", "label": "Текст", "name": "body", "multiline": true, "rows": 18, "maxlength": PAGE_BODY_MAX, "required": true, "value": page.body })} <p class="account-field__hint">Формат: <code>## Раздел</code>, <code>- пункт</code>, <code>**жирный**</code>, <code>*курсив*</code>, <code>[ссылка](https://…)</code>. Абзацы разделяй пустой строкой.</p> ${renderComponent($$result2, "EditorToolbar", $$EditorToolbar, {}, { "default": async ($$result3) => renderTemplate`${renderComponent($$result3, "Button", $$Button, { "type": "submit" }, { "default": async ($$result4) => renderTemplate`Сохранить страницу` })}${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-page-status": true })}` })} </form> </section> <section class="account-panel page-preview"><h2 class="account-panel__title">Предпросмотр</h2><h3 data-preview-title>${page.title}</h3><div data-page-preview>${unescapeHTML(renderPageMarkdown(page.body))}</div></section> </div> <section class="account-panel"><h2 class="account-panel__title">История</h2> <div data-page-history>${history.map((item) => renderTemplate`<details${addAttribute(item.version, "data-revision")}><summary>Версия ${item.version} · ${item.author ?? "Исходный текст"}${item.createdAt && renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` · <time${addAttribute(item.createdAt, "datetime")}>${item.createdAt.slice(0, 16).replace("T", " ")} UTC</time>` })}`} · Показать</summary><h3>${item.title}</h3><div>${unescapeHTML(renderPageMarkdown(item.body))}</div>${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "type": "button", "data-revert": item.version }, { "default": async ($$result3) => renderTemplate`Вернуть эту версию` })}</details>`)}</div> </section> </div>` : renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "type": Astro2.response.status === 403 ? "restricted" : "unavailable", "title": Astro2.response.status === 403 ? "Доступ ограничен" : "Страница недоступна", "description": Astro2.response.status === 403 ? "Для правки страницы нужны права редакции." : "Не удалось открыть эту страницу." })}`} </div> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/pages/[slug].astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/pages/[slug].astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/pages/[slug].astro";
const $$url = "/cabinet/pages/[slug]";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$slug,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
