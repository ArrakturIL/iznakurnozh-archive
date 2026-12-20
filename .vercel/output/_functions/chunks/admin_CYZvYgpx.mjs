import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { E as EVENT_LABELS } from './BaseLayout_DAjk7a3K.mjs';
import { a as loadStaffOverview, l as listStaffAudit } from './staff-dashboard_CepN_L6J.mjs';
import './account_CUhunI83.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

const prerender = false;
const $$Admin = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Admin;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let overview = null;
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "article:review"))
        overview = await loadStaffOverview(database(), account.id);
    } catch {
      unavailable = true;
    }
  }
  const allowed = !!account && can(account.role, "article:review");
  let recentEvents = [];
  if (account && can(account.role, "user:manage") && !unavailable) {
    try {
      recentEvents = await listStaffAudit(database(), account.id, 5);
    } catch {
    }
  }
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Сводка редакции — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet">Кабинет</a> / Сводка</div> <header class="account-head"><h1 class="account-title">Сводка редакции</h1><p class="account-intro">Задачи на проверке и состояние архива.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Нужны права редакции." })}` : overview ? renderTemplate`<div> <div class="cabinet-stats"> <div class="cabinet-stat"><strong>${(overview.mediaBytes / 1e6).toLocaleString("ru-RU", { maximumFractionDigits: 1 })} МБ</strong><span>Иллюстрации · из 4 ГБ</span></div> <a class="cabinet-stat" href="/cabinet/moderation"><strong>${overview.awaitingReview + overview.inReview}</strong><span>На проверке</span></a> <a class="cabinet-stat" href="/cabinet/removals"><strong>${overview.pendingRemovals}</strong><span>Изъятия</span></a> ${overview.pendingArticleAppeals !== null && overview.pendingRemovalAppeals !== null && renderTemplate`<a class="cabinet-stat" href="/cabinet/appeals"><strong>${overview.pendingArticleAppeals + overview.pendingRemovalAppeals}</strong><span>Обжалования на рассмотрении</span><small>Статей: ${overview.pendingArticleAppeals} · Изъятий: ${overview.pendingRemovalAppeals}</small></a>`} <a class="cabinet-stat" href="/archive"><strong>${overview.published}</strong><span>Опубликовано (скрыто ${overview.hidden})</span></a> ${overview.users !== null && renderTemplate`<a class="cabinet-stat" href="/cabinet/users"><strong>${overview.users}</strong><span>Пользователи</span></a>`} </div> ${account && can(account.role, "user:manage") && renderTemplate`<section class="account-panel"> <div class="cabinet-head"><h2 class="account-panel__title">Последние действия</h2>${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/cabinet/audit" }, { "default": async ($$result3) => renderTemplate`Весь журнал` })}</div> ${recentEvents.length ? renderTemplate`<ul class="cabinet-recent">${recentEvents.map((item) => renderTemplate`<li><time${addAttribute(item.createdAt, "datetime")}>${item.createdAt.slice(0, 16).replace("T", " ")}</time><span>${item.actorLogin ?? "Система"}: ${EVENT_LABELS[item.eventType] ?? item.eventType}</span></li>`)}</ul>` : renderTemplate`<p>Недавних действий нет.</p>`} </section>`} <p class="account-note" role="status">Заявления сохраняются в редакционной очереди. Почтовые уведомления пока не подключены.</p> </div>` : renderTemplate`${renderComponent($$result2, "EmptyState", $$EmptyState, { "title": "Данные пока недоступны", "description": "Здесь появятся записи, когда они будут доступны." })}`} </div> ` })}`;
}, "/home/claude/repo/src/pages/cabinet/admin.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/admin.astro";
const $$url = "/cabinet/admin";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Admin,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
