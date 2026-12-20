import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$ArticleBody } from './ArticleBody_B4c9Y9Xu.mjs';
import { $ as $$ArticleEditDiff } from './ArticleEditDiff_Cb3lkIsp.mjs';
import { B as listReviewQueue, C as listEditQueue, a as readArticleCase, e as listPublishedMedia, l as listEditMedia, f as listArticleMedia, G as canModerate } from './article-service_wSq4JvYO.mjs';
import { l as listRubrics } from './public-articles_CqyE0w3I.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import './account_CUhunI83.mjs';
import 'clsx';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';

const $$ModerationEnhancer = createComponent(async ($$result, $$props, $$slots) => {
  return renderTemplate`${renderScript($$result, "/home/claude/repo/src/components/ModerationEnhancer.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/ModerationEnhancer.astro", void 0);

const prerender = false;
const $$Moderation = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Moderation;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  let account = null;
  let articles = [];
  let edits = [];
  let unavailable = false;
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && can(account.role, "article:review")) {
        articles = await listReviewQueue(database(), account);
        edits = await listEditQueue(database(), account.id, account.role);
      }
    } catch {
      unavailable = true;
    }
  }
  const allowed = !!account && can(account.role, "article:review");
  const requestId = Astro2.url.searchParams.get("item");
  const queue = [...articles.map((a) => ({ ...a, originalId: a.id, edit: null })), ...edits.map((e) => ({ ...e, id: e.editId, originalId: e.id, edit: e }))];
  const selected = queue.find((a) => a.id === requestId) ?? queue[0];
  let original = null;
  let oldMedia = [];
  let rubrics = [];
  let media = [];
  if (allowed && selected && account) {
    try {
      if (selected.edit) {
        original = await readArticleCase(database(), account.id, selected.originalId);
        if (!original) throw new Error("Missing original");
        oldMedia = await listPublishedMedia(database(), selected.originalId);
        media = await listEditMedia(database(), selected.edit.editId);
        rubrics = await listRubrics(database());
      } else media = await listArticleMedia(database(), selected.id);
    } catch {
      unavailable = true;
    }
  }
  const stale = !!selected?.edit && selected.edit.originalVersion !== selected.edit.baseVersion;
  const mobileDetail = !!requestId;
  const done = Astro2.url.searchParams.get("done");
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "На проверке — Изнакурнож", "description": "Очередь редакционных решений." }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/cabinet">Кабинет</a> / На проверке</div> <header class="account-head"><h1 class="account-title">На проверке</h1><p class="account-intro">Прочитай материал, проверь права и выбери решение.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Раздел доступен сотрудникам редакции." })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate`${done && ["approved", "changes_requested", "rejected"].includes(done) && renderTemplate`<p class="account-note" role="status">Решение сохранено. Следующий материал уже в очереди.</p>`}${queue.length ? renderTemplate`<div${addAttribute("cabinet-master-detail" + (mobileDetail ? " cabinet-master-detail--selected" : ""), "class")}> <nav class="cabinet-master-detail__list" aria-label="Материалы в очереди"> <h2>Ожидают решения · ${queue.length}</h2> ${queue.map((item) => renderTemplate`<a class="cabinet-master-detail__item"${addAttribute("/cabinet/moderation?item=" + encodeURIComponent(item.id), "href")}${addAttribute(item.id === selected?.id ? "true" : void 0, "aria-current")}> ${item.edit && renderTemplate`<span>Правка опубликованного${item.edit.originalStatus !== "published" ? " · Заморожена" : ""}</span>`}<strong>${item.title}</strong><span>${item.attributedAuthor}</span>${renderComponent($$result3, "StatusChip", $$StatusChip, { "status": item.status })} </a>`)} </nav> ${selected && renderTemplate`<section class="cabinet-master-detail__detail" aria-labelledby="review-title"> <a class="cabinet-master-detail__back" href="/cabinet/moderation">← Вся очередь</a> ${stale && renderTemplate`<p class="account-note">Исходная версия изменилась. Правку нельзя одобрить; верни её автору или отклони.</p>`} ${selected.edit && renderTemplate`<p class="account-note">Правка опубликованного${selected.edit.originalStatus !== "published" ? " · Заморожена" : ""}</p>`} <h2 id="review-title">${selected.title}</h2> <p class="account-note">Автор: ${selected.attributedAuthor}</p> ${selected.sourceUrl && renderTemplate`<p>${renderComponent($$result3, "TextLink", $$TextLink, { "href": selected.sourceUrl, "target": "_blank", "rel": "noopener noreferrer" }, { "default": async ($$result4) => renderTemplate`Открыть источник` })}</p>`} <p>${renderComponent($$result3, "StatusChip", $$StatusChip, { "status": selected.status })} · ${selected.rightsStatus === "own" ? "Заявлено авторство" : selected.rightsStatus === "permission" ? "Заявлено разрешение" : "Права требуют проверки"}</p> ${selected.edit && original && renderTemplate`${renderComponent($$result3, "ArticleEditDiff", $$ArticleEditDiff, { "original": original, "edit": selected.edit, "oldMedia": oldMedia, "newMedia": media, "rubrics": rubrics })}`} ${renderComponent($$result3, "ArticleBody", $$ArticleBody, { "body": selected.body, "items": media, "title": selected.title, "staff": true, "className": "cabinet-prose" })} <a${addAttribute("/cabinet/articles/" + encodeURIComponent(selected.originalId), "href")}>${selected.edit ? "Карточка материала" : "Карточка материала · изменить рубрику"}</a> ${!selected.edit || selected.edit.originalStatus === "published" ? renderTemplate`<form class="account-fields cabinet-decision" data-review-form${addAttribute(selected.id, "data-article-id")}${addAttribute(selected.version, "data-version")}${addAttribute(selected.edit ? "true" : "false", "data-review-edit")}> <div class="account-field"> ${renderComponent($$result3, "Field", $$Field, { "label": "Комментарий автору", "multiline": true, "id": "reason-" + selected.id, "name": "reason", "required": true, "minlength": "5", "maxlength": "2000", "rows": 3, "placeholder": "Напиши коротко, почему текст можно публиковать и как проверены права. Если нужны правки или текст отклонён, объясни автору причину." })} </div> ${canModerate(account?.role ?? "user", "approved") && renderTemplate`<label><input name="rightsConfirmed" type="checkbox" value="yes"> Я проверил права на публикацию.</label>`} <div class="cabinet-decision__actions"> ${selected.status === "submitted" && !stale && renderTemplate`${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "type": "submit", "name": "action", "value": "take", "formnovalidate": true }, { "default": async ($$result4) => renderTemplate`Взять на проверку` })}`} ${!stale && canModerate(account?.role ?? "user", "approved") && renderTemplate`${renderComponent($$result3, "Button", $$Button, { "variant": "primary", "type": "submit", "name": "action", "value": "approved" }, { "default": async ($$result4) => renderTemplate`${selected.edit ? "Одобрить правку" : "Опубликовать"}` })}`} ${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "type": "submit", "name": "action", "value": "changes_requested" }, { "default": async ($$result4) => renderTemplate`Вернуть на правки` })} ${renderComponent($$result3, "Button", $$Button, { "variant": "danger", "type": "submit", "name": "action", "value": "rejected", "data-confirm": "Отклонить этот материал?" }, { "default": async ($$result4) => renderTemplate`Отклонить` })} </div> ${renderComponent($$result3, "FormStatus", $$FormStatus, { "class": "account-field__hint", "data-review-status": true })} </form>` : renderTemplate`<p>Материал скрыт или изъят. Решения по правке недоступны.</p>`} </section>`} </div>` : renderTemplate`${renderComponent($$result3, "EmptyState", $$EmptyState, { "title": "Очередь пуста", "description": "Сейчас нечего проверять." })}`}` })}`} </div> <dialog id="moderation-confirm" class="cabinet-dialog" aria-labelledby="moderation-confirm-title"> <h2 id="moderation-confirm-title">Отклонить материал?</h2> <p>Отклонённый материал или правка не будут опубликованы. Укажи понятную причину отказа. Автоматические уведомления пока не подключены.</p> <form method="dialog" class="cabinet-decision__actions"> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "value": "cancel", "type": "submit" }, { "default": async ($$result3) => renderTemplate`Отмена` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "value": "confirm", "type": "submit" }, { "default": async ($$result3) => renderTemplate`Отклонить` })} </form> </dialog> ${renderComponent($$result2, "ModerationEnhancer", $$ModerationEnhancer, {})} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/moderation.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/moderation.astro";
const $$url = "/cabinet/moderation";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Moderation,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
