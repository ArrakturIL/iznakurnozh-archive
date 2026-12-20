import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { E as EDITABLE_PAGES } from './site-pages_3TC76hyJ.mjs';

const prerender = false;
const $$Index = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Index;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  const account = authEnabled() ? await getActiveAccount(database(), sessionCookieValue(Astro2.request)).catch(() => null) : null;
  const allowed = !!account && can(account.role, "pages:edit");
  if (!allowed) Astro2.response.status = 403;
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Страницы — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell account-shell--stack"> <header class="account-head"><h1 class="account-title">Страницы</h1><p class="account-intro">Тексты сайта, которые можно править без программиста. У каждой правки есть история и откат.</p></header> ${allowed ? renderTemplate`<ul class="editable-pages">${Object.entries(EDITABLE_PAGES).map(([slug, item]) => renderTemplate`<li class="editable-page"> <div class="editable-page__main"><h2 class="editable-page__title">${item.label}</h2><p class="editable-page__where">${item.where} · ${renderComponent($$result2, "TextLink", $$TextLink, { "href": item.path }, { "default": async ($$result3) => renderTemplate`посмотреть на сайте` })}</p></div> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "size": "sm", "href": "/cabinet/pages/" + slug }, { "default": async ($$result3) => renderTemplate`Редактировать` })} </li>`)}</ul>` : renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "description": "Для правки страниц нужны права редакции." })}`} </div> ` })}`;
}, "/home/claude/repo/src/pages/cabinet/pages/index.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/pages/index.astro";
const $$url = "/cabinet/pages";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$Index,
	file: $$file,
	prerender,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
