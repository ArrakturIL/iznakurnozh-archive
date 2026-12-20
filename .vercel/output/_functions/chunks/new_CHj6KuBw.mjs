import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$EditorToolbar } from './EditorToolbar_Cz2LPRtT.mjs';
import { $ as $$SegmentedControl } from './SegmentedControl_C3lKedrL.mjs';
import { $ as $$SelectField } from './SelectField_Bo9CmVfR.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import './account_CUhunI83.mjs';
import { r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
/* empty css                */
import { M as MEDIA_MAX_ACTIVE } from './media_Bn9DihUT.mjs';
import 'clsx';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { l as listRubrics } from './public-articles_CqyE0w3I.mjs';
import { j as getOwnArticle, H as getOpenEdit } from './article-service_wSq4JvYO.mjs';
import { $ as $$EditActions } from './EditActions_uYp6yoIq.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';

const $$MediaEditor = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$MediaEditor;
  const { articleId = "" } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<section class="media-panel" data-media-panel aria-labelledby="media-heading"${addAttribute(articleId, "data-article-id")}${addAttribute(MEDIA_MAX_ACTIVE, "data-media-max")}> <div class="media-panel__head"> <h3 id="media-heading" class="media-panel__title">Иллюстрации <span class="media-panel__count" data-media-count>0 / ${MEDIA_MAX_ACTIVE}</span></h3> <label class="media-panel__upload"> <input id="media-upload" type="file" multiple accept="image/jpeg,image/png,image/webp,image/gif" data-media-upload class="media-panel__file" aria-label="Добавить изображения" aria-describedby="media-hint"> <span class="ui-button ui-button--secondary ui-button--md media-panel__pick" aria-hidden="true">+ Добавить</span> </label> </div> <p class="account-field__hint" id="media-hint">Можно сразу несколько и в любой момент. Картинки встанут в текст туда, где стоит курсор (или в конец), метками «[[рис. 1]]», «[[рис. 2]]»… — их можно переносить как обычный текст. Нажми на картинку, чтобы подписать.</p> <p class="media-panel__status" data-media-status role="status" aria-live="polite"></p> <div class="media-progress" data-media-progress hidden><strong data-media-progress-label>Загрузка изображений…</strong><progress data-media-progress-bar max="100" aria-label="Прогресс загрузки изображений"></progress><span data-media-progress-value></span></div> <ul class="media-panel__grid" data-media-list aria-label="Загруженные иллюстрации"></ul> <div class="media-panel__detail" data-media-detail hidden> <div class="media-panel__detail-head"> <strong data-media-detail-title></strong> ${renderComponent($$result, "Button", $$Button, { "variant": "ghost", "type": "button", "data-media-close": true }, { "default": async ($$result2) => renderTemplate`Свернуть` })} </div> <label class="account-field"> <span class="account-field__label">Подпись</span> <input class="account-field__input" data-media-caption maxlength="300" placeholder="Текст под изображением в статье"> </label> <details class="media-panel__more"> <summary>Описание для незрячих</summary> <label class="account-field"> <span class="account-field__label">Что изображено</span> <input class="account-field__input" data-media-alt maxlength="300" placeholder="Если пусто — возьмём подпись"> </label> </details> <div class="media-panel__actions"> ${renderComponent($$result, "Button", $$Button, { "variant": "secondary", "type": "button", "data-media-insert": true }, { "default": async ($$result2) => renderTemplate`Вставить в текст` })} <span class="account-field__hint" data-media-saved role="status" aria-live="polite"></span> </div> </div> </section> ${renderScript($$result, "/home/claude/repo/src/components/MediaEditor.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/MediaEditor.astro", void 0);

const $$ArticleFormEnhancer = createComponent(async ($$result, $$props, $$slots) => {
  return renderTemplate`${renderScript($$result, "/home/claude/repo/src/components/ArticleFormEnhancer.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/ArticleFormEnhancer.astro", void 0);

const prerender = false;
const $$New = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$New;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  const enabled = authEnabled();
  let account = null;
  let article = null;
  let edit = null;
  let rubrics = [];
  let unavailable = false;
  const requestedId = Astro2.url.searchParams.get("id");
  if (enabled) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account) rubrics = await listRubrics(database());
      if (account && requestedId) {
        article = await getOwnArticle(database(), account.id, requestedId);
        if (article?.status === "published") edit = await getOpenEdit(database(), requestedId);
      }
    } catch {
      unavailable = true;
    }
  }
  const original = article;
  if (edit) article = edit;
  const stale = !!edit && edit.originalVersion !== edit.baseVersion;
  const editable = !stale && !!account && !unavailable && (!requestedId || !!article && ["draft", "changes_requested"].includes(article.status));
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "clientNavigation": !editable, "title": "Редактор — Изнакурнож", "description": "Создание и редактирование статьи." }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/">Главная</a> / <a href="/cabinet">Личный кабинет</a> / Новая статья</div> <header class="account-head"> <h1 class="account-title">${article ? "Редактировать материал" : "Новый материал"}</h1> <p class="account-intro">Сохрани черновик и отправь его на проверку. После одобрения статья появится в архиве.</p> </header> ${stale && renderTemplate`<p class="account-note account-note--important">Исходный материал изменился. Отмени правку и создай новую.</p>`} ${edit && renderTemplate`<p class="account-note account-note--important">Ты правишь опубликованный материал. Читатели видят прежнюю версию, пока редакция не одобрит изменения.</p>`} ${original && ["published", "submitted", "under_review"].includes(original.status) && renderTemplate`${renderComponent($$result2, "EditActions", $$EditActions, { "article": original, "edit": edit })}`} <div class="cabinet-editor"> <section class="account-panel" aria-labelledby="new-article-heading"> <h2 id="new-article-heading" class="account-panel__title">Текст и сведения</h2> <p class="editor-context" role="status">${!enabled ? "Редактор сейчас отключён." : unavailable ? "Редактор временно недоступен." : !account ? "Чтобы сохранить статью, войди в аккаунт." : requestedId && !article ? "Черновик не найден или недоступен." : article && !editable ? "Материал уже отправлен на проверку или опубликован. Редактировать его сейчас нельзя." : "Заполни карточку и текст, сохрани черновик и отправь на проверку."}</p> ${enabled && !unavailable && !account && renderTemplate`<p>${renderComponent($$result2, "Button", $$Button, { "href": "/login", "variant": "secondary" }, { "default": async ($$result3) => renderTemplate`Войти в архив` })}</p>`} <form class="account-fields" data-article-editor${addAttribute(article?.id ?? "", "data-article-id")}${addAttribute(article?.version ?? "", "data-article-version")}${addAttribute(edit?.editId ?? "", "data-edit-id")}${addAttribute(editable ? "true" : "false", "data-editor-editable")} onsubmit="return false"> <fieldset class="cabinet-editor__fields"${addAttribute(!editable, "disabled")}> <div class="article-card"> ${renderComponent($$result2, "Field", $$Field, { "fieldClass": "article-card__wide", "id": "article-title", "label": "Заголовок", "name": "title", "type": "text", "maxlength": 250, "value": article?.title ?? "", "required": true })} ${renderComponent($$result2, "SelectField", $$SelectField, { "name": "rubric", "id": "rubric", "label": "Рубрика", "required": true }, { "default": async ($$result3) => renderTemplate` <option value="">Выберите рубрику</option> ${rubrics.map((r) => renderTemplate`<option${addAttribute(r.slug, "value")}${addAttribute(r.slug === article?.rubricSlug, "selected")}>${r.label}</option>`)}` })} ${renderComponent($$result2, "Field", $$Field, { "id": "article-author", "label": "Автор", "name": "author", "type": "text", "maxlength": 150, "autocomplete": "name", "value": article?.attributedAuthor ?? "", "required": true })} <div class="article-card__wide">${renderComponent($$result2, "SegmentedControl", $$SegmentedControl, { "id": "article-rights", "label": "Основание для публикации", "name": "rights_status", "required": true, "stacked": true, "value": article?.rightsStatus ?? "", "options": [{ value: "own", label: "Я автор текста" }, { value: "permission", label: "Есть разрешение автора / правообладателя" }, { value: "review", label: "Нужно уточнить права" }] })}</div> <details class="article-card__source article-card__wide"${addAttribute(!!(article?.publishedAtSource || article?.sourceUrl), "open")}> <summary>Источник — дата и ссылка на пост <span>(необязательно)</span></summary> <div class="article-card__source-fields"> ${renderComponent($$result2, "Field", $$Field, { "id": "article-published", "label": "Дата публикации в группе", "name": "published_at", "type": "date", "value": article?.publishedAtSource ?? "", "optional": true })} ${renderComponent($$result2, "Field", $$Field, { "id": "article-source", "label": "Ссылка на оригинальный пост", "name": "source_url", "type": "url", "placeholder": "https://www.facebook.com/groups/...", "value": article?.sourceUrl ?? "", "optional": true })} </div> </details> </div> ${renderComponent($$result2, "Field", $$Field, { "id": "article-text", "label": "Текст статьи", "name": "body", "multiline": true, "rows": 12, "required": true, "hint": "Абзацы разделяй пустой строкой.", "value": article?.body ?? "" })} ${editable && renderTemplate`${renderComponent($$result2, "MediaEditor", $$MediaEditor, { "articleId": article?.id ?? "" })}`} </fieldset> <div class="cabinet-editor__actions">${renderComponent($$result2, "EditorToolbar", $$EditorToolbar, {}, { "default": async ($$result3) => renderTemplate` ${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "data-save-draft": true, "formnovalidate": true, "type": "submit", "disabled": !editable }, { "default": async ($$result4) => renderTemplate`${edit ? "Сохранить правку" : "Сохранить черновик"}` })} ${renderComponent($$result3, "Button", $$Button, { "variant": "primary", "data-submit-article": true, "type": "button", "disabled": true }, { "default": async ($$result4) => renderTemplate`${edit ? "Отправить правку на проверку" : "Отправить на проверку"}` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-article-status": true, "tabindex": "-1" }, { "default": async ($$result4) => renderTemplate`${edit ? "Правка открыта" : article ? "Черновик открыт" : "Ещё не сохранено"}` })} ` })}</div> </form> </section> <aside class="account-side cabinet-editor__side" aria-label="Проверка редакцией"> <h2>Карточка</h2> <p>${renderComponent($$result2, "StatusChip", $$StatusChip, { "status": article?.status ?? "draft" })}</p> <p>Редакция проверит текст, автора, ссылку на источник и разрешение на публикацию.</p> <p>Если нужны исправления, материал вернётся в твои черновики.</p> </aside> </div> </div> ${renderComponent($$result2, "ArticleFormEnhancer", $$ArticleFormEnhancer, {})} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/new.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/new.astro";
const $$url = "/cabinet/new";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$New,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
