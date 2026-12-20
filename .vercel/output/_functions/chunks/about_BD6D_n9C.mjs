import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, bi as unescapeHTML } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
/* empty css                */
import { d as database, a as authEnabled } from './db_Cz0qkRGU.mjs';
import { p as publicSitePage } from './site-page-service_GDq4X9NO.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { r as renderPageMarkdown } from './page-markdown_Dx-dnhxv.mjs';

const prerender = false;
const $$About = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$About;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  let db = null;
  try {
    db = database();
  } catch {
  }
  const page = await publicSitePage(db, "about");
  const cookie = sessionCookieValue(Astro2.request);
  const account = db && cookie && authEnabled() ? await getActiveAccount(db, cookie).catch(() => null) : null;
  const editable = !!account && can(account.role, "pages:edit");
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": page.title + " — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs"><a href="/">Главная</a> / О проекте</div> <div class="kicker" style="margin-top:18px">Справка № 1 · для посетителей фондов</div> <h1 class="page-title">${page.title}</h1> ${editable && renderTemplate`<a class="stamp about-edit" href="/cabinet/pages/about">Править</a>`}<div class="memo"> <div data-about-body>${unescapeHTML(renderPageMarkdown(page.body))}</div> <section class="request" aria-labelledby="req-h"> <div class="request__head"><span>Форма № 7-И</span><span>Отдел хранения</span></div> <h2 class="request__title" id="req-h">Заявление об изъятии текста</h2> <p>Автор или правообладатель может обратиться с просьбой скрыть материал. Регистрация не требуется.</p> ${renderComponent($$result2, "Button", $$Button, { "class": "request__btn", "href": "/removal" }, { "default": async ($$result3) => renderTemplate`Открыть заявление` })} </section> </div> ` })}`;
}, "/home/claude/repo/src/pages/about.astro", void 0);

const $$file = "/home/claude/repo/src/pages/about.astro";
const $$url = "/about";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$About,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
