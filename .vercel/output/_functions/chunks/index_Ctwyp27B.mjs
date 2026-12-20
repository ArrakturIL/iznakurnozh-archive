import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { f as formatRuDate } from './ru-date__9Y4H3XE.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$FolderSheet, a as $$FolderTab } from './FolderSheet_CsAC6pt8.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$EditActions } from './EditActions_uYp6yoIq.mjs';
import { m as listOwnArticles, F as getLatestEdit } from './article-service_wSq4JvYO.mjs';
import { c as countLabel } from './plural.ru_SjcEox72.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { a as loadStaffOverview } from './staff-dashboard_CepN_L6J.mjs';
import { b as countPendingClaims } from './facebook-authors_Dkxba069.mjs';

const prerender = false;
const $$Index = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Index;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  let account = null;
  let ownArticles = [];
  const edits = /* @__PURE__ */ new Map();
  let queueCount = null;
  let claimCount = 0;
  let unavailable = false;
  const enabled = authEnabled();
  if (enabled) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account) {
        ownArticles = await listOwnArticles(database(), account.id);
        try {
          claimCount = await countPendingClaims(database(), account.id);
        } catch {
        }
        for (const item of ownArticles) if (["published", "hidden", "removed"].includes(item.status)) edits.set(item.id, await getLatestEdit(database(), item.id));
        if (can(account.role, "article:review")) {
          try {
            const overview = await loadStaffOverview(database(), account.id);
            queueCount = overview.awaitingReview + overview.inReview;
          } catch {
          }
        }
      }
    } catch {
      unavailable = true;
    }
  }
  if (!account) return Astro2.redirect("/login");
  const categories = [
    { key: "all", label: "Все", match: () => true },
    { key: "draft", label: "Черновики", match: (status) => status === "draft" },
    { key: "review", label: "На проверке", match: (status) => ["submitted", "under_review", "approved"].includes(status) },
    { key: "changes", label: "Нужны правки", match: (status) => status === "changes_requested" },
    { key: "published", label: "Опубликованные", match: (status) => status === "published" },
    { key: "hidden", label: "Скрытые", match: (status) => status === "hidden" },
    { key: "rejected", label: "Отклонённые", match: (status) => status === "rejected" }
  ];
  const requested = Astro2.url.searchParams.get("s") ?? "all";
  const filter = categories.find((x) => x.key === requested) ?? categories[0];
  const filtered = ownArticles.filter((item) => filter.match(item.status));
  const dateLabel = (value) => value ? formatRuDate(value) : "—";
  const counted = categories.map((category) => ({ ...category, count: ownArticles.filter((item) => category.match(item.status)).length }));
  const visibleCategories = counted.filter((category) => category.key === "all" || category.count > 0 || category.key === filter.key);
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Мои материалы — Изнакурнож", "description": "Личные статьи и черновики архива." }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/">Главная</a> / Кабинет</div> <header class="account-head cabinet-head"> <div><h1 class="account-title">Мои материалы</h1><p class="account-intro">Черновики, проверка и опубликованные статьи.</p></div> </header> ${unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Материалы временно недоступны", "type": "unavailable", "description": "Обнови страницу чуть позже." })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, {}, { "default": async ($$result3) => renderTemplate`${claimCount > 0 && renderTemplate`<p class="account-note account-note--important" role="status" data-claim-note>Нашлись посты из группы с твоим профилем Facebook: ${countLabel(claimCount, ["пост ждёт", "поста ждут", "постов ждут"])} ответа «Моё» или «Не моё». <a href="/cabinet/group-posts">Посмотреть</a></p>`}${queueCount !== null && queueCount > 0 && renderTemplate`<p class="account-note" role="status">На проверке ${countLabel(queueCount, ["материал", "материала", "материалов"])}. <a href="/cabinet/moderation">Открыть очередь</a></p>`}${renderComponent($$result3, "FolderSheet", $$FolderSheet, { "label": "Фильтр материалов", "tabsClass": "cabinet-tabs", "sheetClass": "cabinet-materials-sheet" }, { "default": async ($$result4) => renderTemplate`  ${filtered.length ? renderTemplate`<div class="account-panel cabinet-table-wrap"> <table class="cabinet-table"> <thead><tr><th scope="col">Название</th><th scope="col">Статус</th><th scope="col">Изменено</th><th scope="col">Действие</th></tr></thead> <tbody>${filtered.map((item) => renderTemplate`<tr> <td data-label="Название">${renderComponent($$result4, "TextLink", $$TextLink, { "class": "ui-text-link--target", "href": "/cabinet/articles/" + encodeURIComponent(item.id) }, { "default": async ($$result5) => renderTemplate`${item.title}` })}${item.status === "changes_requested" && item.changeRequestComment && renderTemplate`<p class="account-field__hint">Замечание редакции: ${item.changeRequestComment}</p>`}</td> <td data-label="Статус">${renderComponent($$result4, "StatusChip", $$StatusChip, { "status": item.status })}</td> <td data-label="Изменено"><time${addAttribute(item.updatedAt, "datetime")}>${dateLabel(item.updatedAt)}</time></td> <td data-label="Действие"><div class="cabinet-table__actions">${["draft", "changes_requested"].includes(item.status) ? renderTemplate`${renderComponent($$result4, "Button", $$Button, { "variant": "secondary", "size": "sm", "href": "/cabinet/new?id=" + encodeURIComponent(item.id) }, { "default": async ($$result5) => renderTemplate`Редактировать` })}` : item.status === "published" ? renderTemplate`${renderComponent($$result4, "Button", $$Button, { "variant": "ghost", "size": "sm", "href": "/archive/p/" + encodeURIComponent(item.id) }, { "default": async ($$result5) => renderTemplate`Открыть на сайте` })}` : ["submitted", "under_review"].includes(item.status) ? renderTemplate`${renderComponent($$result4, "TextLink", $$TextLink, { "class": "ui-text-link--target", "href": "/cabinet/articles/" + encodeURIComponent(item.id) }, { "default": async ($$result5) => renderTemplate`На проверке` })}` : renderTemplate`${renderComponent($$result4, "TextLink", $$TextLink, { "class": "ui-text-link--target", "href": "/cabinet/articles/" + encodeURIComponent(item.id) }, { "default": async ($$result5) => renderTemplate`Просмотреть` })}`}${["published", "submitted", "under_review", "hidden", "removed"].includes(item.status) && renderTemplate`${renderComponent($$result4, "EditActions", $$EditActions, { "article": item, "edit": edits.get(item.id), "compact": true })}`}</div></td> </tr>`)}</tbody> </table> </div>` : renderTemplate`${renderComponent($$result4, "EmptyState", $$EmptyState, { "title": "Пока пусто", "description": filter.key === "all" ? "У тебя ещё нет материалов. Создать материал можно в меню кабинета." : "Материалов с таким статусом нет." })}`}`, "tabs": async ($$result4) => renderTemplate`${renderComponent($$result4, "Fragment", Fragment, { "slot": "tabs" }, { "default": async ($$result5) => renderTemplate`${visibleCategories.length > 1 && visibleCategories.map((category) => renderTemplate`${renderComponent($$result5, "FolderTab", $$FolderTab, { "href": category.key === "all" ? "/cabinet" : "/cabinet?s=" + category.key, "active": filter.key === category.key }, { "default": async ($$result6) => renderTemplate`${category.label}<span class="cabinet-tabs__count">${category.count}</span>` })}`)}` })}` })} ` })}`} </div> ` })}`;
}, "/home/claude/repo/src/pages/cabinet/index.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/index.astro";
const $$url = "/cabinet";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Index,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
