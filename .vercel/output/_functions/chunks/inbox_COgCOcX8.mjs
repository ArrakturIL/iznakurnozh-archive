import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import './account_CUhunI83.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { l as listContactMessages } from './contact-service_DXPufZ8O.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

const prerender = false;
const $$Inbox = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Inbox;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let messages = [];
  let ready = true;
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "contact:read")) ({ messages, ready } = await listContactMessages(database(), account.id));
    } catch {
      unavailable = true;
      Astro2.response.status = 503;
    }
  }
  if (!unavailable && !account) return Astro2.redirect("/login");
  const allowed = !!account && can(account.role, "contact:read");
  const itemId = Astro2.url.searchParams.get("item");
  const selected = messages.find((m) => m.id === itemId) ?? messages[0];
  const mobileDetail = !!itemId && !!selected;
  const unread = messages.filter((m) => !m.readAt).length;
  const sender = (m) => m.name || (m.senderLogin ? "Пользователь " + m.senderLogin : "Без подписи");
  const preview = (m) => m.body.replace(/\s+/g, " ").slice(0, 90) + (m.body.length > 90 ? "…" : "");
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Сообщения — Изнакурнож", "description": "Сообщения из формы «Связь с нами».", "data-astro-cid-yad344sa": true }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell" data-astro-cid-yad344sa> <div class="account-crumbs" data-astro-cid-yad344sa><a href="/cabinet" data-astro-cid-yad344sa>Кабинет</a> / Сообщения</div> <header class="account-head" data-astro-cid-yad344sa><h1 class="account-title" data-astro-cid-yad344sa>Сообщения</h1><p class="account-intro" data-astro-cid-yad344sa>Письма из формы ${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/contact", "data-astro-cid-yad344sa": true }, { "default": async ($$result3) => renderTemplate`«Связь с нами»` })}. Их видят только администраторы. Контакт отправителя никуда не публикуется.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Сообщения читают только администраторы.", "data-astro-cid-yad344sa": true })}` : !ready ? renderTemplate`<p class="account-note" role="status" data-astro-cid-yad344sa>Форма «Связь с нами» ещё не подключена к базе. Как только подключим, сообщения появятся здесь.</p>` : messages.length ? renderTemplate`<div${addAttribute("cabinet-master-detail" + (mobileDetail ? " cabinet-master-detail--selected" : ""), "class")} data-astro-cid-yad344sa> <nav class="cabinet-master-detail__list" aria-label="Сообщения" data-astro-cid-yad344sa><h2 data-astro-cid-yad344sa>Сообщения · ${messages.length}${unread > 0 && renderTemplate`<span class="inbox-unread" data-inbox-unread data-astro-cid-yad344sa> · новых ${unread}</span>`}</h2> ${messages.map((m) => renderTemplate`<a class="cabinet-master-detail__item inbox-item"${addAttribute("/cabinet/inbox?item=" + encodeURIComponent(m.id), "href")}${addAttribute(selected?.id === m.id ? "true" : void 0, "aria-current")}${addAttribute(m.id, "data-inbox-item")}${addAttribute(m.readAt ? void 0 : "true", "data-unread")} data-astro-cid-yad344sa> <strong data-astro-cid-yad344sa>${!m.readAt && renderTemplate`<span class="inbox-dot" aria-label="Новое" data-astro-cid-yad344sa>●</span>`}${sender(m)}</strong> <span data-astro-cid-yad344sa>${formatRuDate(m.createdAt)}</span> <span class="inbox-item__preview" data-astro-cid-yad344sa>${preview(m)}</span> </a>`)} </nav> ${selected && renderTemplate`<section class="cabinet-master-detail__detail"${addAttribute(selected.id, "data-inbox-detail")}${addAttribute(selected.readAt ? void 0 : "true", "data-unread")} data-astro-cid-yad344sa> <a class="cabinet-master-detail__back" href="/cabinet/inbox" data-astro-cid-yad344sa>← Все сообщения</a> <h2 data-astro-cid-yad344sa>${sender(selected)}</h2> <p class="account-note" data-astro-cid-yad344sa>${formatRuDate(selected.createdAt)}${selected.senderLogin && " · написал из аккаунта " + selected.senderLogin}</p> <p class="account-note" data-astro-cid-yad344sa>Как ответить: <span class="inbox-contact" data-astro-cid-yad344sa>${selected.contact || "не указано"}</span></p> <div class="cabinet-prose inbox-body" data-astro-cid-yad344sa>${selected.body}</div> <div class="cabinet-decision__actions" data-astro-cid-yad344sa> ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "button", "data-inbox-delete": selected.id, "data-sender": sender(selected), "data-astro-cid-yad344sa": true }, { "default": async ($$result3) => renderTemplate`Удалить сообщение` })} </div> ${renderComponent($$result2, "FormStatus", $$FormStatus, { "data-inbox-status": true, "data-astro-cid-yad344sa": true })} </section>`} </div>` : renderTemplate`${renderComponent($$result2, "EmptyState", $$EmptyState, { "title": "Сообщений пока нет", "description": "Когда кто-нибудь напишет через «Связь с нами», письмо появится здесь.", "data-astro-cid-yad344sa": true })}`} </div> <dialog id="inbox-confirm" class="cabinet-dialog" aria-labelledby="inbox-confirm-title" data-astro-cid-yad344sa> <h2 id="inbox-confirm-title" data-inbox-confirm-title data-astro-cid-yad344sa>Удалить сообщение?</h2> <p data-astro-cid-yad344sa>Сообщение удалится насовсем, восстановить его нельзя. В журнале останется только отметка, что ты его удалил.</p> <form method="dialog" class="cabinet-decision__actions" data-astro-cid-yad344sa> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "value": "cancel", "type": "submit", "data-astro-cid-yad344sa": true }, { "default": async ($$result3) => renderTemplate`Отмена` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "value": "confirm", "type": "submit", "data-astro-cid-yad344sa": true }, { "default": async ($$result3) => renderTemplate`Удалить насовсем` })} </form> </dialog>  ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/inbox.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/inbox.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/inbox.astro";
const $$url = "/cabinet/inbox";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Inbox,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
