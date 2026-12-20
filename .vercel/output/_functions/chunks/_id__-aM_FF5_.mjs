import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, I as renderTemplate, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$ArticleBody } from './ArticleBody_B4c9Y9Xu.mjs';
import { e as listPublishedMedia } from './article-service_wSq4JvYO.mjs';
import { $ as $$StampAvatar } from './profile_CbuQP4uS.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { a as publicArchiveEnabled, g as getPublishedArticle } from './public-articles_CqyE0w3I.mjs';
import { a as archiveReturnPath } from './archive-navigation_8fb_rNsi.mjs';
import { c as authorForPublishedArticle } from './profile-service_Bc54TGi5.mjs';

const $$AuthorTeaser = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$AuthorTeaser;
  const { profile } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<aside class="author-teaser" aria-label="Об авторе"> <div class="kicker">Об авторе</div> <div class="author-teaser__row"> ${renderComponent($$result, "StampAvatar", $$StampAvatar, { "name": profile.name, "identity": profile.slug, "initials": profile.avatar.initials, "color": profile.avatar.color, "emblem": profile.avatar.emblem, "size": 56 })} <div> <strong>${profile.name}</strong> ${profile.position && renderTemplate`<p>${profile.position}</p>`} ${profile.bio && renderTemplate`<p class="author-teaser__bio">${profile.bio}</p>`} <a${addAttribute(`/authors/${encodeURIComponent(profile.slug)}`, "href")}>Всё личное дело →</a> </div> </div> </aside>`;
}, "/home/claude/repo/src/components/AuthorTeaser.astro", void 0);

const prerender = false;
const $$id = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$id;
  Astro2.response.headers.set("Cache-Control", "no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex");
  const id = Astro2.params.id ?? "";
  const resultsPath = archiveReturnPath(Astro2.url.searchParams.get("from"));
  let unavailable = false;
  let article = null;
  let editedAt = null;
  let media = [];
  let author = null;
  let staff = false;
  if (publicArchiveEnabled()) {
    try {
      const tx = await database().transaction("read");
      try {
        article = await getPublishedArticle(tx, id);
        if (article) {
          author = await authorForPublishedArticle(tx, id);
          media = await listPublishedMedia(tx, id);
          const row = (await tx.execute({ sql: "SELECT edited_at FROM articles WHERE id=?", args: [id] })).rows[0];
          editedAt = row?.edited_at == null ? null : String(row.edited_at);
        }
        await tx.commit();
      } catch (e) {
        await tx.rollback().catch(() => {
        });
        throw e;
      }
    } catch {
      article = null;
      media = [];
      author = null;
      unavailable = true;
      Astro2.response.status = 503;
    }
  }
  if (article && sessionCookieValue(Astro2.request)) {
    const account = await getActiveAccount(database(), sessionCookieValue(Astro2.request)).catch(() => null);
    staff = !!account && can(account.role, "article:review");
    Astro2.response.headers.set("Cache-Control", "private, no-store");
  }
  if (!article && !unavailable) Astro2.response.status = 404;
  if (article || unavailable) Astro2.response.headers.delete("X-Robots-Tag");
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": article ? `${article.title} — Изнакурнож` : unavailable ? "Материал временно недоступен — Изнакурнож" : "Материал недоступен — Изнакурнож", "canonicalPath": article ? "/archive/p/" + article.id : void 0 }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs"><a href="/">Главная</a> / <a href="/archive">Архив</a> / Материал</div> ${resultsPath && renderTemplate`<p class="case__return"><a${addAttribute(resultsPath, "href")}>Вернуться к результатам</a></p>`}${article ? renderTemplate`<article class="case"> <div class="case__tab">Архивный материал</div> <div class="case__folder"><div class="case__sheet"> ${staff && renderTemplate`<aside class="staff-strip" aria-label="Для редакции"><span>ДЛЯ РЕДАКЦИИ</span><a${addAttribute("/cabinet/articles/" + article.id, "href")}>Карточка материала ↗</a></aside>`} <dl class="form"> <div class="form__cell"><dt class="form__label">Рубрика</dt><dd class="form__value">${article.rubricSlug ? renderTemplate`<a${addAttribute("/archive/r/" + article.rubricSlug, "href")}>${article.rubricLabel}</a>` : article.rubricLabel}</dd></div> <div class="form__cell"><dt class="form__label">Автор</dt><dd class="form__value">${article.author}</dd></div> <div class="form__cell"><dt class="form__label">В архиве с</dt><dd class="form__value"><time${addAttribute(article.publishedAt, "datetime")}>${formatRuDate(article.publishedAt)}</time></dd></div> ${editedAt && renderTemplate`<div class="form__cell"><dt class="form__label">Изменено</dt><dd class="form__value"><time${addAttribute(editedAt, "datetime")}>${formatRuDate(editedAt)}</time></dd></div>`} ${article.sourcePublishedAt && renderTemplate`<div class="form__cell"><dt class="form__label">Дата источника</dt><dd class="form__value"><time${addAttribute(article.sourcePublishedAt, "datetime")}>${formatRuDate(article.sourcePublishedAt)}</time></dd></div>`} ${article.sourceUrl && renderTemplate`<div class="form__cell"><dt class="form__label">Источник</dt><dd class="form__value"><a${addAttribute(article.sourceUrl, "href")} rel="noopener noreferrer">${article.sourceUrl}</a></dd></div>`} </dl> <h1 class="post__title">${article.title}</h1> ${renderComponent($$result2, "ArticleBody", $$ArticleBody, { "body": article.body, "items": media, "title": article.title, "staff": staff })} ${author && renderTemplate`${renderComponent($$result2, "AuthorTeaser", $$AuthorTeaser, { "profile": author })}`} <p><a${addAttribute(`/removal?url=${encodeURIComponent(Astro2.url.origin + "/archive/p/" + article.id)}`, "href")}>Заявление об изъятии текста</a></p> </div></div> </article>` : renderTemplate`<section class="case"> <h1 class="post__title">${unavailable ? "Материал временно недоступен" : "Материал недоступен"}</h1> ${unavailable ? renderTemplate`<p role="status">Не удалось загрузить публикацию. Попробуй обновить страницу позже.</p>` : renderTemplate`<p>Публикация не найдена либо была скрыта.</p>`} </section>`}` })}`;
}, "/home/claude/repo/src/pages/archive/p/[id].astro", void 0);

const $$file = "/home/claude/repo/src/pages/archive/p/[id].astro";
const $$url = "/archive/p/[id]";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$id,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
