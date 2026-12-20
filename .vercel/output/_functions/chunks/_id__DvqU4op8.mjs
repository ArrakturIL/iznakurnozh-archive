import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { A as AUTHOR_DECISION_EVENTS, E as EVENT_LABELS, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$SelectField } from './SelectField_Bo9CmVfR.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$ArticleBody } from './ArticleBody_B4c9Y9Xu.mjs';
import { a as readArticleCase, e as listPublishedMedia, f as listArticleMedia, F as getLatestEdit, l as listEditMedia } from './article-service_wSq4JvYO.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { $ as $$ArticleEditDiff } from './ArticleEditDiff_Cb3lkIsp.mjs';
import { $ as $$EditActions } from './EditActions_uYp6yoIq.mjs';
import { b as AppealDenied, l as listAppealsForReview, e as listOwnAppeals } from './appeal-service_zCqnOEZ8.mjs';
import { l as listRubrics } from './public-articles_CqyE0w3I.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

async function readArticleHistory(db, actorId, articleId) {
  const viewer = await db.execute({ sql: "SELECT role,status FROM users WHERE id=?", args: [actorId] });
  if (viewer.rows[0]?.status !== "active") throw new AppealDenied();
  const a = await db.execute({ sql: "SELECT submitter_id FROM articles WHERE id=?", args: [articleId] });
  if (!a.rows[0] || a.rows[0].submitter_id !== actorId && !["moderator", "admin", "superuser"].includes(String(viewer.rows[0].role))) throw new AppealDenied();
  const events = await db.execute({ sql: `SELECT e.event_type,e.description,e.created_at,u.login AS actor_login
  FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id
  WHERE (e.target_type='article' AND e.target_id=?) OR
   (e.target_type='removal_request' AND e.target_id IN (SELECT id FROM removal_requests WHERE article_id=?))
  ORDER BY e.created_at DESC LIMIT 100`, args: [articleId, articleId] });
  return events.rows.map((e) => ({
    eventType: String(e.event_type),
    description: e.description === null ? null : String(e.description),
    createdAt: String(e.created_at),
    actorLogin: e.actor_login === null ? null : String(e.actor_login)
  }));
}

const prerender = false;
const $$id = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$id;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  const id = Astro2.params.id ?? "";
  let account = null;
  let article = null;
  let events = [];
  let appeals = [];
  let rubrics = [];
  let unavailable = false;
  let edit = null;
  let editMedia = [];
  let media = [];
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && /^[a-f0-9-]{36}$/i.test(id)) {
        article = await readArticleCase(database(), account.id, id);
        if (article) {
          media = await (["published", "hidden", "removed"].includes(article.status) ? listPublishedMedia : listArticleMedia)(database(), id);
          edit = await getLatestEdit(database(), id);
          if (can(account.role, "article:review")) {
            rubrics = await listRubrics(database());
            if (edit && ["draft", "submitted", "under_review", "changes_requested"].includes(edit.status)) editMedia = await listEditMedia(database(), edit.editId);
          }
          events = await readArticleHistory(database(), account.id, id);
          try {
            appeals = (account.role === "admin" || account.role === "superuser" ? await listAppealsForReview(database(), account.id) : await listOwnAppeals(database(), account.id)).filter((item) => item.articleId === id);
          } catch {
          }
        }
      }
    } catch {
      unavailable = true;
    }
  }
  const isAuthor = !!account && article?.submitterId === account.id;
  const staff = !!account && can(account.role, "article:review");
  const history = events.filter((e) => AUTHOR_DECISION_EVENTS.has(e.eventType));
  function historyDescription(value) {
    return (value ?? "").replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi, (id2) => {
      const item = media.find((m) => m.id === id2);
      return item ? "рис. " + item.seq : "";
    }).trim();
  }
  const isOwner = account?.role === "superuser";
  const canAppeal = isAuthor && !!article && ["hidden", "rejected", "changes_requested"].includes(article.status) && !appeals.some((item) => item.status === "pending");
  const date = (value) => new Date(value).toLocaleString("ru-RU", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Карточка материала — Изнакурнож" }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell account-shell--stack"> <div class="account-crumbs"><a href="/cabinet">Мои материалы</a> / Карточка</div> ${!article || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "heading": "h1", "title": "Материал недоступен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Проверь вход и права доступа." })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate` <header class="account-head"><h1 class="account-title">${article.title}</h1><p>${renderComponent($$result3, "StatusChip", $$StatusChip, { "status": article.status })} · Обновлено ${date(article.updatedAt)}</p></header> ${article.status === "hidden" && renderTemplate`<p class="account-note account-note--important" role="status">Материал скрыт от посетителей, но сохранён в архиве. Автор и редакция могут ознакомиться с ним.</p>`}${isAuthor && ["draft", "changes_requested"].includes(article.status) && events.some((e) => e.eventType === "article.imported") && renderTemplate`<p class="account-note account-note--important" role="status" data-imported-note>Черновик создан импортом. Перед отправкой сверь текст с оригиналом по ссылке, проверь заголовок и выбери рубрику. Пометки импорта — в истории ниже.</p>`}${article.status === "rejected" && renderTemplate`<p class="account-note" role="status">Редакция отклонила публикацию. Ты можешь оспорить решение.</p>`}<section class="account-panel"> <p>Автор: ${article.attributedAuthor}</p> ${article.sourceUrl && renderTemplate`<p><a${addAttribute(article.sourceUrl, "href")} target="_blank" rel="noopener noreferrer">Оригинальный источник</a></p>`} ${account && can(account.role, "article:review") && (isOwner || !isAuthor) && ["submitted", "under_review", "published"].includes(article.status) && renderTemplate`<form class="account-fields"${addAttribute("/api/moderation/" + encodeURIComponent(article.id) + "/rubric", "data-case-api")}> <input type="hidden" name="version"${addAttribute(article.version, "value")}> ${renderComponent($$result3, "SelectField", $$SelectField, { "label": "Рубрика", "id": "case-rubric", "name": "rubricSlug", "required": true }, { "default": async ($$result4) => renderTemplate` <option value="">Без рубрики</option> ${rubrics.map((r) => renderTemplate`<option${addAttribute(r.slug, "value")}${addAttribute(r.slug === article.rubricSlug, "selected")}>${r.label}</option>`)}` })} ${renderComponent($$result3, "Button", $$Button, { "variant": "primary", "type": "submit" }, { "default": async ($$result4) => renderTemplate`Изменить рубрику` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-case-status": true })} </form>`} ${isAuthor && renderTemplate`${renderComponent($$result3, "EditActions", $$EditActions, { "article": article, "edit": edit })}`} ${staff && edit && ["draft", "submitted", "under_review", "changes_requested"].includes(edit.status) && renderTemplate`<details><summary>Правка опубликованного: ${renderComponent($$result3, "StatusChip", $$StatusChip, { "status": edit.status })}${article.status !== "published" ? " · Заморожена" : ""}</summary>${["submitted", "under_review"].includes(edit.status) && (account?.role === "superuser" || !isAuthor) && renderTemplate`<p><a${addAttribute("/cabinet/moderation?item=" + edit.editId, "href")}>Очередь редакции</a></p>`}${renderComponent($$result3, "ArticleEditDiff", $$ArticleEditDiff, { "original": article, "edit": edit, "oldMedia": media, "newMedia": editMedia, "rubrics": rubrics })}</details>`} ${renderComponent($$result3, "ArticleBody", $$ArticleBody, { "body": article.body, "items": media, "title": article.title, "staff": true, "className": "cabinet-prose" })} ${["draft", "changes_requested"].includes(article.status) && isAuthor && renderTemplate`${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "size": "sm", "href": "/cabinet/new?id=" + encodeURIComponent(article.id) }, { "default": async ($$result4) => renderTemplate`Редактировать` })}`} ${article.status === "published" && renderTemplate`${renderComponent($$result3, "Button", $$Button, { "variant": "ghost", "size": "sm", "href": "/archive/p/" + encodeURIComponent(article.id) }, { "default": async ($$result4) => renderTemplate`Посмотреть публичную страницу` })}`} </section> ${history.length > 0 && renderTemplate`<section class="account-panel"> <h2 class="account-panel__title">История решений</h2> <ol class="cabinet-recent">${history.map((e) => renderTemplate`<li><time${addAttribute(e.createdAt, "datetime")}>${date(e.createdAt)}</time><div><strong>${EVENT_LABELS[e.eventType] ?? e.eventType}</strong> · ${e.actorLogin ?? "Система"}${historyDescription(e.description) && renderTemplate`<p>${historyDescription(e.description)}</p>`}</div></li>`)}</ol> </section>`}${(staff || canAppeal || appeals.length > 0) && renderTemplate`<section class="account-panel"> <h2 class="account-panel__title">Обжалования</h2> ${appeals.map((a) => renderTemplate`<div class="cabinet-appeal-entry"><p><strong>${a.status === "pending" ? "На рассмотрении" : a.status === "upheld" ? "Удовлетворено" : "Отклонено"}</strong> · ${date(a.createdAt)}</p><p>${a.explanation}</p>${a.response && renderTemplate`<p><strong>Ответ редакции:</strong> ${a.response}</p>`}</div>`)} ${canAppeal && renderTemplate`<form class="account-fields"${addAttribute("/api/articles/" + encodeURIComponent(article.id) + "/appeal", "data-case-api")}> ${renderComponent($$result3, "Field", $$Field, { "label": "Почему ты не согласен с решением?", "multiline": true, "name": "explanation", "id": "appeal-explanation", "rows": 4, "minlength": "10", "maxlength": "2000", "required": true, "placeholder": "Укажи, какое решение оспариваешь и что редакция могла не учесть." })} ${renderComponent($$result3, "Field", $$Field, { "label": "Ссылка на подтверждение", "optional": true, "name": "evidenceUrl", "id": "appeal-evidence", "type": "url", "placeholder": "https://" })} ${renderComponent($$result3, "Button", $$Button, { "variant": "primary", "type": "submit" }, { "default": async ($$result4) => renderTemplate`Оспорить решение` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-case-status": true })} </form>`} ${!canAppeal && appeals.length === 0 && renderTemplate`<p>Для этого материала нет открытых обжалований.</p>`} </section>`}${isOwner && article.status === "hidden" && renderTemplate`<section class="account-panel"> <h2 class="account-panel__title">Пересмотреть скрытие</h2> <p>Перед восстановлением повторно проверь права на публикацию.</p> <form class="account-fields"${addAttribute("/api/admin/articles/" + encodeURIComponent(article.id) + "/restore", "data-case-api")}> <input type="hidden" name="version"${addAttribute(article.version, "value")}> ${renderComponent($$result3, "Field", $$Field, { "label": "Основание восстановления", "multiline": true, "id": "restore-reason", "name": "reason", "required": true, "minlength": "10", "maxlength": "2000" })} <label><input name="rightsConfirmed" type="checkbox" value="true" required> Права на публикацию проверены повторно</label> ${renderComponent($$result3, "Button", $$Button, { "variant": "primary", "type": "submit" }, { "default": async ($$result4) => renderTemplate`Восстановить публикацию` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-case-status": true })} </form> </section>`}${isOwner && renderTemplate`<section class="account-panel"> <details> <summary><strong>Безвозвратное удаление</strong></summary> <p>Это удалит статью, редакции, историю рецензирования и обжалования из рабочей базы. Заявления об изъятии и минимальная запись в журнале останутся для учёта. Отменить действие нельзя.</p> <form class="account-fields"${addAttribute("/api/admin/articles/" + encodeURIComponent(article.id) + "/purge", "data-case-api")} data-dangerous> <input type="hidden" name="version"${addAttribute(article.version, "value")}> ${renderComponent($$result3, "Field", $$Field, { "label": "Причина полного удаления", "multiline": true, "name": "reason", "id": "purge-reason", "required": true, "minlength": "10", "maxlength": "2000" })} ${renderComponent($$result3, "Field", $$Field, { "label": "Введи УДАЛИТЬ", "name": "confirmation", "id": "purge-confirm", "required": true, "pattern": "УДАЛИТЬ", "autocomplete": "off" })} ${renderComponent($$result3, "Button", $$Button, { "variant": "danger", "type": "submit" }, { "default": async ($$result4) => renderTemplate`Удалить навсегда` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-case-status": true })} </form> </details> </section>`}` })}`} </div> ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/articles/[id].astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/articles/[id].astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/articles/[id].astro";
const $$url = "/cabinet/articles/[id]";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$id,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
