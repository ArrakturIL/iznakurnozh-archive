import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { E as EVENT_LABELS, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$SelectField } from './SelectField_Bo9CmVfR.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import './account_CUhunI83.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { l as listStaffAudit } from './staff-dashboard_CepN_L6J.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

const prerender = false;
const $$Audit = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Audit;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let events = [];
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "user:manage")) events = await listStaffAudit(database(), account.id);
    } catch {
      unavailable = true;
    }
  }
  const allowed = !!account && can(account.role, "user:manage");
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Журнал действий — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet">Кабинет</a> / Журнал действий</div> <header class="account-head"><h1 class="account-title">Журнал действий</h1><p class="account-intro">Последние действия редакции и администрации.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Журнал временно недоступен." : "Нужны права администратора." })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <div class="cabinet-audit-filters"> ${renderComponent($$result3, "SelectField", $$SelectField, { "label": "Тип действия", "id": "audit-type" }, { "default": async ($$result4) => renderTemplate`<option value="">Все типы</option>${[...new Set(events.map((item) => item.eventType))].map((type) => renderTemplate`<option${addAttribute(type, "value")}>${EVENT_LABELS[type] ?? type}</option>`)}` })} ${renderComponent($$result3, "Field", $$Field, { "label": "Кто выполнил", "id": "audit-actor", "type": "search", "placeholder": "Логин" })} </div> ${events.length ? renderTemplate`<div class="account-panel cabinet-table-wrap"> <table class="cabinet-table"><thead><tr><th scope="col">Время</th><th scope="col">Кто</th><th scope="col">Что сделал</th><th scope="col">Объект</th></tr></thead><tbody> ${events.map((item) => renderTemplate`<tr data-audit-row${addAttribute(item.eventType, "data-type")}${addAttribute((item.actorLogin ?? "").toLocaleLowerCase("ru-RU"), "data-actor")}> <td data-label="Время"><time${addAttribute(item.createdAt, "datetime")}>${new Date(item.createdAt).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" })}</time></td> <td data-label="Кто">${item.actorLogin ?? "Система"}</td> <td data-label="Что сделал">${EVENT_LABELS[item.eventType] ?? item.eventType}${item.description && renderTemplate`<div class="account-field__hint">${item.description}</div>`}</td> <td data-label="Объект">${item.targetPublished && item.targetType === "article" ? renderTemplate`${renderComponent($$result3, "TextLink", $$TextLink, { "href": "/archive/p/" + encodeURIComponent(item.targetId) }, { "default": async ($$result4) => renderTemplate`${item.targetLabel ?? item.targetId.slice(0, 8)}` })}` : item.targetType === "removal_request" ? renderTemplate`${renderComponent($$result3, "TextLink", $$TextLink, { "href": "/cabinet/removals?item=" + encodeURIComponent(item.targetId) }, { "default": async ($$result4) => renderTemplate`${item.targetLabel ?? "Открыть заявление"}` })}` : item.targetType === "article" && item.targetLabel ? renderTemplate`${renderComponent($$result3, "TextLink", $$TextLink, { "href": "/cabinet/articles/" + encodeURIComponent(item.targetId) }, { "default": async ($$result4) => renderTemplate`${item.targetLabel}` })}` : item.targetLabel ?? item.targetId.slice(0, 8)}</td> </tr>`)} </tbody></table> </div>` : renderTemplate`${renderComponent($$result3, "EmptyState", $$EmptyState, { "title": "Записей пока нет", "description": "Здесь появятся записи, когда они будут доступны." })}`}` })}`} </div> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/audit.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/audit.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/audit.astro";
const $$url = "/cabinet/audit";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Audit,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
