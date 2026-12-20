import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { c as countLabel, p as publicationForms } from './plural.ru_SjcEox72.mjs';
import { $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$StampAvatar } from './profile_CbuQP4uS.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { l as listPublicAuthorCards } from './profile-service_Bc54TGi5.mjs';
import { a as publicArchiveEnabled } from './public-articles_CqyE0w3I.mjs';

const prerender = false;
const $$Index = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Index;
  Astro2.response.headers.set("Cache-Control", "no-store");
  const enabled = publicArchiveEnabled();
  let authors = [];
  let unavailable = false;
  if (enabled) {
    try {
      authors = await listPublicAuthorCards(database());
    } catch {
      unavailable = true;
      Astro2.response.status = 503;
    }
  }
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Авторы — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs"><a href="/">Главная</a> / Авторы</div> <div class="kicker" style="margin-top:18px">Личный состав фондов</div> <h1 class="page-title">Авторы</h1> <p class="page-lead">Участники архива и авторы опубликованных материалов. Профили участников доступны, если авторство связано с аккаунтом.</p> ${unavailable ? renderTemplate`<p role="status">Список авторов временно недоступен.</p>` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <div class="author-grid">${authors.map(
    (author) => renderTemplate`<a class="author-card"${addAttribute(author.slug ? "/authors/" + encodeURIComponent(author.slug) : "/archive?q=" + encodeURIComponent(author.name), "href")}> ${renderComponent($$result3, "StampAvatar", $$StampAvatar, { "name": author.name, "identity": author.slug ?? author.name, "initials": author.initials, "color": author.color, "emblem": author.emblem, "size": 56 })} <span> <span class="author-card__name" style="display:block">${author.name}</span> ${author.position && renderTemplate`<span class="author-card__meta" style="display:block">${author.position}</span>`} <span class="author-card__meta" style="display:block">${countLabel(author.count, publicationForms)}${!author.linked ? " · Архивный автор" : ""}</span> </span> </a>`
  )}</div> ${!authors.length && renderTemplate`<p>Опубликованных авторских материалов пока нет.</p>`}` })}`}` })}`;
}, "/home/claude/repo/src/pages/authors/index.astro", void 0);

const $$file = "/home/claude/repo/src/pages/authors/index.astro";
const $$url = "/authors";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Index,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
