import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { g as getClaimsOverview } from './facebook-authors_Dkxba069.mjs';

const prerender = false;
const $$GroupPosts = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$GroupPosts;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let overview = null;
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account) overview = await getClaimsOverview(database(), account.id);
    } catch {
      unavailable = true;
      Astro2.response.status = 503;
    }
  }
  if (!unavailable && !account) return Astro2.redirect("/login");
  const date = (a) => formatRuDate(a.sourceDate ?? a.publishedAt);
  const groups = overview ? [
    { key: "pending", title: "Ждут ответа", lead: "Пока ответа нет, пост подписан именем из группы.", items: overview.pending },
    { key: "mine", title: "Мои", lead: "Подписаны твоим именем и видны в твоём личном деле.", items: overview.mine },
    { key: "notMine", title: "Не мои", lead: "Остаются у автора из группы. Редакция видит твой ответ.", items: overview.notMine }
  ] : [];
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Посты из группы — Изнакурнож", "description": "Посты из группы, найденные по ссылке на профиль в Facebook." }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell account-shell--stack"> <div class="account-crumbs"><a href="/">Главная</a> / <a href="/cabinet">Личный кабинет</a> / Посты из группы</div> <header class="account-head"> <h1 class="account-title">Посты из группы</h1> <p class="account-intro">Посты, перенесённые из группы в архив, подписаны именем автора из Facebook. Укажи ссылку на свой профиль: сайт найдёт посты с той же ссылкой, а ты отметишь, какие из них твои.</p> </header> ${unavailable || !overview ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Раздел временно недоступен", "type": "unavailable", "description": "Обнови страницу чуть позже." })}` : !overview.ready ? renderTemplate`<p class="account-note" role="status">Привязка постов из группы скоро заработает. Сейчас здесь ничего делать не нужно.</p>` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <section class="account-panel" aria-labelledby="group-link-heading"> <h2 class="group-posts__heading" id="group-link-heading">Мой профиль в Facebook</h2> <form class="group-posts__link" data-group-link novalidate> ${renderComponent($$result3, "Field", $$Field, { "id": "group-facebook-url", "name": "facebook_url", "label": "Ссылка на профиль", "type": "url", "inputmode": "url", "autocomplete": "url", "spellcheck": "false", "maxlength": "300", "optional": true, "value": overview.facebookUrl ?? "", "placeholder": "https://www.facebook.com/имя", "hint": "Открой свой профиль в Facebook и скопируй адрес из строки браузера. Ссылку видишь только ты: на сайте она не показывается." })} <div class="group-posts__actions"> ${renderComponent($$result3, "Button", $$Button, { "type": "submit" }, { "default": async ($$result4) => renderTemplate`${overview.facebookUrl ? "Сохранить" : "Найти мои посты"}` })} ${overview.facebookUrl && renderTemplate`${renderComponent($$result3, "Button", $$Button, { "variant": "ghost", "type": "button", "data-group-link-clear": true }, { "default": async ($$result4) => renderTemplate`Убрать ссылку` })}`} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-group-link-status": true })} </div> </form> </section> ${overview.facebookUrl && !overview.pending.length && !overview.mine.length && !overview.notMine.length && renderTemplate`${renderComponent($$result3, "EmptyState", $$EmptyState, { "title": "Постов с этим профилем пока нет", "description": "Если твои посты из группы появятся в архиве, они будут здесь. Проверь, что ссылка ведёт на твой личный профиль." })}`}${overview.pending.length > 1 && renderTemplate`<div class="group-posts__bulk"><p>${overview.pending.length} постов ждут ответа. Если все они твои, отметь разом.</p>${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "data-claim-all": true }, { "default": async ($$result4) => renderTemplate`Все мои` })}</div>`}${groups.map((g) => renderTemplate`<section class="account-panel group-posts__group"${addAttribute("group-" + g.key, "aria-labelledby")}${addAttribute(g.key, "data-group")}${addAttribute(!g.items.length, "hidden")}> <h2 class="group-posts__heading"${addAttribute("group-" + g.key, "id")}>${g.title} <span class="group-posts__count" data-group-count>${g.items.length}</span></h2> <p class="account-field__hint">${g.lead}</p> <ul class="group-posts__list">${g.items.map((item) => renderTemplate`<li class="group-posts__item"${addAttribute(item.id, "data-claim-item")}> <div class="group-posts__text"> ${renderComponent($$result3, "TextLink", $$TextLink, { "class": "ui-text-link--target group-posts__title", "href": "/archive/p/" + encodeURIComponent(item.id), "target": "_blank", "rel": "noopener" }, { "default": async ($$result4) => renderTemplate`${item.title}` })} <p class="group-posts__meta">${item.signature} · ${date(item)} · ${item.rubricLabel}</p> </div> <div class="group-posts__buttons" role="group"${addAttribute("Ответ про пост «" + item.title + "»", "aria-label")}> ${renderComponent($$result3, "Button", $$Button, { "size": "sm", "data-claim": item.id, "data-decision": "mine", "hidden": g.key === "mine" }, { "default": async ($$result4) => renderTemplate`Моё` })} ${renderComponent($$result3, "Button", $$Button, { "size": "sm", "variant": "secondary", "data-claim": item.id, "data-decision": "not_mine", "hidden": g.key === "notMine" }, { "default": async ($$result4) => renderTemplate`Не моё` })} </div> </li>`)}</ul> </section>`)}${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-claim-status": true })} ${(overview.pending.length > 0 || overview.mine.length > 0 || overview.notMine.length > 0) && renderTemplate`<p class="account-field__hint">«Моё» переносит пост в твоё личное дело и подписывает твоим именем. Ответ можно изменить. Чтобы убрать свой пост из архива, воспользуйся ${renderComponent($$result3, "TextLink", $$TextLink, { "href": "/removal" }, { "default": async ($$result4) => renderTemplate`формой изъятия` })}.</p>`}` })}`} </div> ` })} ${renderScript($$result, "/home/claude/repo/src/pages/cabinet/group-posts.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/pages/cabinet/group-posts.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/group-posts.astro";
const $$url = "/cabinet/group-posts";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$GroupPosts,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
