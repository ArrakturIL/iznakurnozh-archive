import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import './account_CUhunI83.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { l as listRemovalRequests } from './removal-service_B2t8TF3Z.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

const prerender = false;
const $$Removals = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Removals;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let requests = [];
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "article:hide")) requests = await listRemovalRequests(database(), account.id);
    } catch {
      unavailable = true;
    }
  }
  const allowed = !!account && can(account.role, "article:hide");
  const requestId = Astro2.url.searchParams.get("item");
  const selected = requests.find((r) => r.id === requestId) ?? requests[0];
  const mobileDetail = !!requestId;
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Изъятия — Изнакурнож", "description": "Обработка заявлений об изъятии материалов." }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet">Кабинет</a> / Изъятия</div> <header class="account-head"><h1 class="account-title">Изъятия</h1><p class="account-intro">Проверь заявление и права заявителя перед решением. Контакты доступны только редакции.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Нужны права редакции." })}` : requests.length ? renderTemplate`<div${addAttribute("cabinet-master-detail" + (mobileDetail ? " cabinet-master-detail--selected" : ""), "class")}> <nav class="cabinet-master-detail__list" aria-label="Заявления"><h2>Заявления · ${requests.length}</h2> ${requests.map((item) => renderTemplate`<a class="cabinet-master-detail__item"${addAttribute("/cabinet/removals?item=" + encodeURIComponent(item.id), "href")}${addAttribute(selected?.id === item.id ? "true" : void 0, "aria-current")}> <strong>${item.articleId ? "Заявление по материалу" : "Материал не найден"}</strong> <span>${formatRuDate(item.createdAt)}</span>${renderComponent($$result2, "StatusChip", $$StatusChip, { "status": item.status })} </a>`)} </nav> ${selected && renderTemplate`<section class="cabinet-master-detail__detail"> <a class="cabinet-master-detail__back" href="/cabinet/removals">← Все заявления</a> <h2>Заявление об изъятии</h2> <p>Дата: ${formatRuDate(selected.createdAt)}</p> <p>${selected.articleId ? renderTemplate`${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/cabinet/articles/" + encodeURIComponent(selected.articleId) }, { "default": async ($$result3) => renderTemplate`Открыть материал` })}` : renderTemplate`${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/archive" }, { "default": async ($$result3) => renderTemplate`Найти материал в архиве` })}`}</p> ${selected.sourceUrl && renderTemplate`<p>${renderComponent($$result2, "TextLink", $$TextLink, { "href": selected.sourceUrl, "target": "_blank", "rel": "noopener noreferrer" }, { "default": async ($$result3) => renderTemplate`Ссылка заявителя` })}</p>`} <p class="account-note">Контакт: ${selected.contact ?? "Не указан"}</p> <div class="cabinet-prose">${selected.reason}</div> ${selected.resolvedAt && renderTemplate`<p class="account-note"><strong>Решение:</strong> ${selected.status === "fulfilled" ? selected.articleStatus === "published" ? "Ранее скрыт, затем восстановлен" : "Материал скрыт" : "Заявление отклонено"} · ${selected.resolverLogin ?? "Редакция"} · ${formatRuDate(selected.resolvedAt)}${selected.resolutionReason && " · " + selected.resolutionReason}</p>`} ${["pending", "reviewing"].includes(selected.status) && renderTemplate`<form class="account-fields cabinet-decision" data-removal-review${addAttribute(selected.id, "data-request-id")}> <div class="account-field">${renderComponent($$result2, "Field", $$Field, { "label": "Обоснование решения", "multiline": true, "id": "explanation-" + selected.id, "name": "explanation", "rows": 3, "maxlength": "2000", "required": true })} </div> <div class="cabinet-decision__actions"> ${selected.articleId && renderTemplate`${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "submit", "name": "decision", "value": "hide" }, { "default": async ($$result3) => renderTemplate`Скрыть материал` })}`} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "submit", "name": "decision", "value": "reject" }, { "default": async ($$result3) => renderTemplate`Отклонить заявление` })} </div> ${renderComponent($$result2, "FormStatus", $$FormStatus, { "class": "account-field__hint", "data-removal-review-status": true })} </form>`} </section>`} </div>` : renderTemplate`${renderComponent($$result2, "EmptyState", $$EmptyState, { "title": "Новых заявлений нет", "description": "Здесь появятся записи, когда они будут доступны." })}`} </div> <dialog id="removal-confirm" class="cabinet-dialog" aria-labelledby="removal-confirm-title"> <h2 id="removal-confirm-title">Скрыть материал?</h2> <p>Он сразу исчезнет из публичного архива. Проверь, что заявление обосновано.</p> <form method="dialog" class="cabinet-decision__actions"> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "value": "cancel", "type": "submit" }, { "default": async ($$result3) => renderTemplate`Отмена` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "value": "confirm", "type": "submit" }, { "default": async ($$result3) => renderTemplate`Скрыть материал` })} </form> </dialog> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/removals.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/removals.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/removals.astro";
const $$url = "/cabinet/removals";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Removals,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
