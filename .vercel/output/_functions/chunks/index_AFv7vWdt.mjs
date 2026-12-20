import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, I as renderTemplate, F as Fragment, bi as unescapeHTML } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$SearchSubmit, a as $$ArchiveCard } from './SearchSubmit_DPW_kviF.mjs';
import 'clsx';
import { r as renderScript, $ as $$BaseLayout, a as $$HutMark } from './BaseLayout_DAjk7a3K.mjs';
import { a as plural } from './plural.ru_SjcEox72.mjs';
import { d as database, a as authEnabled } from './db_Cz0qkRGU.mjs';
import { a as publicArchiveEnabled, b as listPublishedArticles, w as withCovers, c as countPublishedArchive } from './public-articles_CqyE0w3I.mjs';
import { p as publicSitePage } from './site-page-service_GDq4X9NO.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { r as renderPageMarkdown } from './page-markdown_Dx-dnhxv.mjs';

const $$TerminalSearchField = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$TerminalSearchField;
  return renderTemplate`${maybeRenderHead()}<span class="terminal__field" data-terminal-field> <input class="terminal__input" name="q" id="q" type="search" aria-label="Поиск по архиву" placeholder="автор или слово" autocomplete="off"> <span class="terminal__cursor" aria-hidden="true" data-terminal-caret></span> <button class="terminal__clear" type="button" data-terminal-clear aria-label="Очистить поиск" title="Очистить поиск" hidden>×</button> </span> ${renderScript($$result, "/home/claude/repo/src/components/TerminalSearchField/TerminalSearchField.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/TerminalSearchField/TerminalSearchField.astro", void 0);

const $$SearchTerminal = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${maybeRenderHead()}<form class="terminal" action="/archive" method="get" role="search"> <div class="terminal__bar"><span class="terminal__lamp terminal__lamp--g" aria-hidden="true"></span><span class="terminal__lamp" aria-hidden="true"></span><span class="terminal__lamp terminal__lamp--r" aria-hidden="true"></span><span>ЭВМ «Алдан» · поиск по фондам</span></div> <div class="terminal__row"> <label class="terminal__prompt" for="q" aria-hidden="true">АЛДАН ▸</label> ${renderComponent($$result, "TerminalSearchField", $$TerminalSearchField, {})} ${renderComponent($$result, "SearchSubmit", $$SearchSubmit, { "terminal": true })} </div> </form>`;
}, "/home/claude/repo/src/components/SearchTerminal/SearchTerminal.astro", void 0);

const prerender = false;
const $$Index = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Index;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  const enabled = publicArchiveEnabled();
  let articles = [];
  let unavailable = false;
  let totals = { documents: 0, authors: 0 };
  if (enabled) {
    try {
      const db = database();
      [articles, totals] = await Promise.all([listPublishedArticles(db, 12).then((list) => withCovers(db, list)), countPublishedArchive(db)]);
    } catch {
      unavailable = true;
    }
  }
  if (unavailable) Astro2.response.status = 503;
  let pageDb = null;
  try {
    pageDb = database();
  } catch {
  }
  const about = await publicSitePage(pageDb, "home-about");
  const cookie = sessionCookieValue(Astro2.request);
  const account = pageDb && cookie && authEnabled() ? await getActiveAccount(pageDb, cookie).catch(() => null) : null;
  const editable = !!account && can(account.role, "pages:edit");
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Изнакурнож — главная" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<section class="hero"> <div> <div class="kicker">Форма № 1-А · Запрос в фонды</div> <h1 class="hero__title">Тексты группы «Изнакурнож» — <em>на вечном хранении</em></h1> <p class="hero__lead">Статьи и посты участников в одном месте. Ищите по автору или слову.</p> ${renderComponent($$result2, "SearchTerminal", $$SearchTerminal, {})} </div> <div class="hero__art">${renderComponent($$result2, "HutMark", $$HutMark, { "size": "large", "decorative": false })}<span class="stamp hero__stamp">Хранить вечно</span></div> </section> ${unavailable ? renderTemplate`<p role="status">Архив временно недоступен.</p>` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <section class="funds" aria-label="Опубликованные материалы"> <span class="funds__label">В фондах</span> <span class="funds__item"><span class="funds__num">${totals.documents}</span>${plural(totals.documents, ["документ", "документа", "документов"])}</span> <span class="funds__item"><span class="funds__num">${totals.authors}</span>${plural(totals.authors, ["автор", "автора", "авторов"])}</span> </section> <section class="section" aria-labelledby="recent-h"> <div class="section__head"> <div><div class="kicker">Журнал поступлений</div><h2 class="section__title" id="recent-h">Недавно поступило</h2></div> <a class="about__link" href="/archive">Весь архив →</a> </div> <div class="archive-card-grid"> ${articles.map((article) => renderTemplate`${renderComponent($$result3, "ArchiveCard", $$ArchiveCard, { "article": article, "placement": "home" })}`)} </div> ${!articles.length && renderTemplate`<p>Опубликованных материалов пока нет.</p>`} </section> <section class="about" id="about"> <div><h2 class="section__title">${about.title}</h2><div class="about__body" data-home-about>${unescapeHTML(renderPageMarkdown(about.body))}</div>${editable && renderTemplate`<a class="about__link" href="/cabinet/pages/home-about">Править блок →</a>`}</div> <div><p>Автор может подать заявление об изъятии своего текста.</p><a class="about__link" href="/removal">Как убрать свой текст →</a></div> </section> ` })}`}` })}`;
}, "/home/claude/repo/src/pages/index.astro", void 0);

const $$file = "/home/claude/repo/src/pages/index.astro";
const $$url = "";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Index,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
