import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$BaseLayout, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$AuthorDossier } from './AuthorDossier_iwg-ZxWd.mjs';
import { $ as $$StampAvatar } from './profile_CbuQP4uS.mjs';
import { d as database, a as authEnabled } from './db_Cz0qkRGU.mjs';
import { d as getPublicDossier, e as getArchiveOnlyDossier } from './profile-service_Bc54TGi5.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { a as publicArchiveEnabled } from './public-articles_CqyE0w3I.mjs';

const prerender = false;
const $$slug = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$slug;
  Astro2.response.headers.set("Cache-Control", "no-store");
  const slug = Astro2.params.slug ?? "";
  let dossier = null;
  let archived = null;
  let unavailable = false;
  if (publicArchiveEnabled()) {
    try {
      dossier = await getPublicDossier(database(), slug);
      if (dossier?.redirect) return Astro2.redirect("/authors/" + encodeURIComponent(dossier.redirect), 301);
      if (!dossier) archived = await getArchiveOnlyDossier(database(), slug);
    } catch {
      unavailable = true;
      Astro2.response.status = 503;
    }
  }
  if (!unavailable && !dossier && !archived) {
    Astro2.response.status = 404;
    Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  let editor = null;
  if (dossier && authEnabled()) {
    try {
      const account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "article:review") && account.id !== dossier.profile.userId && (dossier.profile.role !== "superuser" || account.role === "superuser")) editor = account;
    } catch {
    }
  }
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": dossier ? dossier.profile.name + " — Личное дело — Изнакурнож" : archived ? archived.name + " — Изнакурнож" : "Автор недоступен — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs"><a href="/">Главная</a> / <a href="/authors">Авторы</a> / Личное дело</div> ${unavailable ? renderTemplate`<h1 class="page-title">Архив временно недоступен</h1>` : dossier ? renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` ${renderComponent($$result3, "AuthorDossier", $$AuthorDossier, { "profile": dossier.profile })} ${editor && renderTemplate`<section class="profile-staff" aria-label="Модерация профиля"> <h2 class="profile-edit__heading">Редакция · управление личным делом</h2> <form data-profile-moderate${addAttribute(dossier.profile.userId, "data-user-id")}${addAttribute(dossier.profile.hidden ? "restore" : "hide", "data-action")}> ${renderComponent($$result3, "Field", $$Field, { "label": "Причина решения", "id": "profile-moderate-reason", "name": "reason", "maxlength": "1000", "required": !dossier.profile.hidden, "multiline": true, "rows": 3 })} ${renderComponent($$result3, "Button", $$Button, { "variant": dossier.profile.hidden ? "secondary" : "danger", "type": "submit" }, { "default": async ($$result4) => renderTemplate`${dossier.profile.hidden ? "Восстановить профиль" : "Скрыть профиль"}` })} <span data-profile-moderate-status role="status"></span> </form> </section>`}${!dossier.profile.hidden && renderTemplate`<section class="profile-publications"> <h2>Публикации в фондах</h2> ${dossier.profile.articles.length ? renderTemplate`<div class="profile-publications__list">${dossier.profile.articles.map(
    (article) => renderTemplate`<a class="profile-publications__item"${addAttribute(`/archive/p/${encodeURIComponent(article.id)}`, "href")}><strong>${article.title}</strong> <small>${article.rubricLabel}</small><p>${formatRuDate(article.publishedAt)}</p></a>`
  )}</div>` : renderTemplate`<p>Опубликованных материалов пока нет.</p>`} </section>`}` })}` : archived ? renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <section class="profile-dossier"> <div class="profile-dossier__masthead">${renderComponent($$result3, "StampAvatar", $$StampAvatar, { "name": archived.name, "identity": archived.slug, "size": 96 })}<div> <div class="kicker">Архивный автор · без аккаунта</div> <h1 class="profile-dossier__name">${archived.name}</h1> <p>Автор материалов, хранящихся в архиве. Личное дело участника не привязано.</p> </div></div> </section> <section class="profile-publications"><h2>Публикации в фондах</h2><div class="profile-publications__list">${archived.articles.map(
    (article) => renderTemplate`<a class="profile-publications__item"${addAttribute(`/archive/p/${encodeURIComponent(article.id)}`, "href")}><strong>${article.title}</strong> <small>${article.rubricLabel}</small></a>`
  )}</div></section> ` })}` : renderTemplate`<h1 class="page-title">Такого дела в фондах нет</h1>`}` })} ${renderScript($$result, "/home/claude/repo/src/pages/authors/[slug].astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/pages/authors/[slug].astro", void 0);

const $$file = "/home/claude/repo/src/pages/authors/[slug].astro";
const $$url = "/authors/[slug]";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$slug,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
