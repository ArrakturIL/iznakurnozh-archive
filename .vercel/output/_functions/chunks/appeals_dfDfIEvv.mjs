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
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { l as listAppealsForReview } from './appeal-service_zCqnOEZ8.mjs';
import { b as listRemovalAppealsForReview } from './removal-appeals_Cfi7ftqM.mjs';

const prerender = false;
const $$Appeals = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Appeals;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex,nofollow");
  let account = null;
  let appeals = [];
  let removalAppeals = [];
  let unavailable = false;
  if (authEnabled()) try {
    account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
    if (account && ["admin", "superuser"].includes(account.role)) {
      appeals = await listAppealsForReview(database(), account.id);
      removalAppeals = await listRemovalAppealsForReview(database(), account.id);
    }
  } catch {
    unavailable = true;
  }
  const allowed = !!account && ["admin", "superuser"].includes(account.role);
  const selected = appeals.find((a) => a.id === Astro2.url.searchParams.get("item")) ?? appeals[0];
  const date = (value) => formatRuDate(value);
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Обжалования — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet">Кабинет</a> / Обжалования</div> <header class="account-head"><h1 class="account-title">Обжалования</h1><p>Рассмотри доводы автора независимо от первоначального решения.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Раздел недоступен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Проверка пока недоступна." : "Требуются права администратора." })}` : appeals.length ? renderTemplate`<div${addAttribute("cabinet-master-detail" + (Astro2.url.searchParams.has("item") ? " cabinet-master-detail--selected" : ""), "class")}> <nav class="cabinet-master-detail__list" aria-label="Очередь обжалований"><h2>Ожидают ответа · ${appeals.length}</h2> ${appeals.map((a) => renderTemplate`<a class="cabinet-master-detail__item"${addAttribute(selected?.id === a.id ? "true" : void 0, "aria-current")}${addAttribute("/cabinet/appeals?item=" + encodeURIComponent(a.id), "href")}><strong>${a.title}</strong><span>${a.appellantLogin} · ${date(a.createdAt)}</span></a>`)} </nav> ${selected && renderTemplate`<section class="cabinet-master-detail__detail"> <a class="cabinet-master-detail__back" href="/cabinet/appeals">← Все обжалования</a> <h2>${selected.title}</h2> <p>${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/cabinet/articles/" + encodeURIComponent(selected.articleId) }, { "default": async ($$result3) => renderTemplate`Посмотреть статью и историю` })}</p> <p>Автор обращения: ${selected.appellantLogin}</p> <div class="cabinet-prose">${selected.explanation}</div> ${selected.evidenceUrl && renderTemplate`<p><a${addAttribute(selected.evidenceUrl, "href")} target="_blank" rel="noopener noreferrer">Доказательства</a></p>`} ${selected.originalActorId === account?.id && account?.role !== "superuser" || selected.originalActorRole === "superuser" && account?.role !== "superuser" ? renderTemplate`<p class="account-note" role="status">Ты принимал исходное решение. Его должен пересмотреть другой администратор или владелец.</p>` : selected.appellantId === account?.id ? renderTemplate`<p class="account-note" role="status">Нельзя рассматривать собственное обжалование.</p>` : renderTemplate`<form class="account-fields cabinet-decision" data-appeal-decision${addAttribute(selected.id, "data-id")}> ${renderComponent($$result2, "Field", $$Field, { "label": "Обоснование решения", "multiline": true, "name": "response", "id": "appeal-response", "minlength": "10", "maxlength": "2000", "required": true, "rows": 4, "placeholder": "Что проверено и почему обращение удовлетворено или отклонено?" })} ${selected.articleStatus === "hidden" && renderTemplate`<label><input type="checkbox" name="rightsConfirmed" value="true"> Права на восстановление проверены</label>`} <div class="cabinet-decision__actions"> ${renderComponent($$result2, "Button", $$Button, { "variant": "primary", "type": "submit", "name": "decision", "value": "upheld" }, { "default": async ($$result3) => renderTemplate`Удовлетворить` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "submit", "name": "decision", "value": "denied" }, { "default": async ($$result3) => renderTemplate`Отклонить` })} </div> ${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-appeal-status": true })} </form>`} </section>`} </div>` : renderTemplate`${renderComponent($$result2, "EmptyState", $$EmptyState, { "title": "Обжалований статей нет", "description": "Здесь появятся записи, когда они будут доступны." })}`} ${allowed && removalAppeals.length > 0 && renderTemplate`<section class="account-panel"> <h2 class="account-panel__title">Обжалования отказов в изъятии · ${removalAppeals.length}</h2> ${removalAppeals.map((a) => renderTemplate`<article class="cabinet-appeal-entry"> <h3>Заявление ${a.requestId.slice(0, 8)}</h3> ${a.articleId && renderTemplate`<p><a${addAttribute("/cabinet/articles/" + encodeURIComponent(a.articleId), "href")}>Открыть материал</a></p>`} <p><strong>Исходное заявление:</strong> ${a.reason}</p> <p><strong>Почему заявитель не согласен:</strong> ${a.explanation}</p> <p><a${addAttribute("/cabinet/removals?item=" + encodeURIComponent(a.requestId), "href")}>История заявления</a></p> ${a.originalResolver === account?.id && account?.role !== "superuser" || a.originalResolverRole === "superuser" && account?.role !== "superuser" ? renderTemplate`<p role="status">Ты отклонил исходное заявление. Обжалование должен рассмотреть другой администратор.</p>` : renderTemplate`<form class="account-fields" data-removal-appeal-decision${addAttribute(a.id, "data-id")}> ${renderComponent($$result2, "Field", $$Field, { "label": "Объяснение решения", "multiline": true, "name": "response", "id": "removal-appeal-" + a.id, "minlength": "10", "maxlength": "2000", "required": true, "rows": 3 })} <div class="cabinet-decision__actions"> ${renderComponent($$result2, "Button", $$Button, { "variant": "primary", "type": "submit", "value": "upheld" }, { "default": async ($$result3) => renderTemplate`Принять доводы и вернуть заявление в работу` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "submit", "value": "denied" }, { "default": async ($$result3) => renderTemplate`Отклонить обжалование` })} </div>${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-removal-appeal-status": true })} </form>`} </article>`)} </section>`} </div> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/appeals.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/appeals.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/appeals.astro";
const $$url = "/cabinet/appeals";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Appeals,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
