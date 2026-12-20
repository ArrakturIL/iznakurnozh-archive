import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { J as createRenderInstruction, _ as addAttribute, I as renderTemplate, u as maybeRenderHead, bl as renderSlot, bm as renderHead } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import 'clsx';

async function renderScript(result, id) {
  const inlined = result.inlinedScripts.get(id);
  let content = "";
  if (inlined != null) {
    if (inlined) {
      content = `<script type="module">${inlined}</script>`;
    }
  } else {
    const resolved = await result.resolve(id);
    content = `<script type="module" src="${result.userAssetsBase ? (result.base === "/" ? "" : result.base) + result.userAssetsBase : ""}${resolved}"></script>`;
  }
  return createRenderInstruction({ type: "script", id, content });
}

const $$ClientRouter = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$ClientRouter;
  const { fallback = "animate" } = Astro2.props;
  return renderTemplate`<meta name="astro-view-transitions-enabled" content="true"><meta name="astro-view-transitions-fallback"${addAttribute(fallback, "content")}>${renderScript($$result, "/home/claude/repo/node_modules/astro/components/ClientRouter.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/node_modules/astro/components/ClientRouter.astro", void 0);

const $$HutMark = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$HutMark;
  const { size = "small", decorative = true } = Astro2.props;
  return renderTemplate`${size === "small" ? renderTemplate`${maybeRenderHead()}<svg class="brand__hut" viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"${addAttribute(decorative ? "true" : void 0, "aria-hidden")}${addAttribute(decorative ? void 0 : "img", "role")}${addAttribute(decorative ? void 0 : "Избушка на курьих ножках", "aria-label")}><path d="M10 26 L32 9 L54 26"></path><path d="M15 23 V44 H49 V23"></path><rect x="22" y="29" width="9" height="8"></rect><path d="M26.5 29 V37 M22 33 H31"></path><path d="M38 44 V32 H45 V44"></path><path d="M24 44 L22 52 M22 52 L17 56 M22 52 L22 57 M22 52 L26 56"></path><path d="M40 44 L42 52 M42 52 L38 56 M42 52 L42 57 M42 52 L47 56"></path></svg>` : renderTemplate`<svg class="hero__hut" viewBox="0 0 320 300" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"${addAttribute(decorative ? "true" : void 0, "aria-hidden")}${addAttribute(decorative ? void 0 : "img", "role")}${addAttribute(decorative ? void 0 : "Избушка на курьих ножках", "aria-label")}><path d="M40 118 L160 34 L280 118"></path><path d="M58 104 L160 52 L262 104"></path><path d="M70 108 V210 H250 V108"></path><path d="M70 132 H250 M70 156 H250 M70 180 H250" stroke-width="1.5" opacity=".45"></path><rect x="96" y="128" width="46" height="40" fill="var(--surface)"></rect><path d="M119 128 V168 M96 148 H142"></path><path d="M176 210 V140 H214 V210" fill="var(--surface)"></path><circle cx="206" cy="178" r="2.5" fill="currentColor"></circle><path d="M150 26 V12 H170 V40" stroke-width="2.5"></path><path d="M112 210 C108 228 104 236 100 246"></path><path d="M100 246 L78 268 M100 246 L98 276 M100 246 L120 270"></path><path d="M208 210 C212 228 216 236 220 246"></path><path d="M220 246 L198 270 M220 246 L222 276 M220 246 L244 268"></path><path d="M20 282 H300" stroke-width="1.5" opacity=".5"></path><path d="M96 70 L84 60 M226 70 L238 60" stroke-width="2" opacity=".6"></path></svg>`}`;
}, "/home/claude/repo/src/components/HutMark/HutMark.astro", void 0);

const $$ThemeToggle = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${maybeRenderHead()}<button class="lamp" type="button" data-theme-toggle aria-label="Тема: ночная смена" aria-pressed="false"> <svg class="lamp__icon lamp__icon--sun" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"> <circle cx="12" cy="12" r="4"></circle> <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5"></path> </svg> <svg class="lamp__icon lamp__icon--moon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"> <path d="M21 13.3A9 9 0 0 1 10.7 3 9 9 0 1 0 21 13.3Z"></path> </svg> <span>Тема</span> </button>`;
}, "/home/claude/repo/src/components/ThemeToggle/ThemeToggle.astro", void 0);

const strings = {
  wordmark: "ИЗНАКУРНОЖ",
  brandSubtitle: "НИИЧАВО · отдел хранения текстов",
  archive: "Архив",
  authors: "Авторы",
  about: "О проекте",
  footerDepartment: "НИИЧАВО · Отдел хранения текстов группы «Изнакурнож»",
  footerBook: "Понедельник начинается в субботу"
};
const STATUS_LABELS = {
  discarded: "Отменена",
  draft: "Черновик",
  submitted: "На проверке",
  under_review: "На проверке",
  changes_requested: "Нужны правки",
  approved: "Одобрено",
  published: "Опубликовано",
  rejected: "Отклонено",
  hidden: "Скрыто",
  removed: "Удалено",
  active: "Активен",
  suspended: "Доступ приостановлен",
  pending: "Ждёт решения",
  reviewing: "На проверке",
  fulfilled: "Решено"
};
const ROLE_LABELS_UI = {
  user: "Пользователь",
  moderator: "Модератор",
  admin: "Администратор",
  superuser: "Владелец"
};
const EVENT_LABELS = {
  "page.updated": "изменил страницу сайта",
  "article.imported": "импортировал материал из выгрузки",
  "article.import_updated": "обновил материал по исправленной выгрузке",
  "import.batch": "импортировал выгрузку",
  "page.reverted": "восстановил версию страницы",
  "article.withdrawn": "отозвал материал в черновики",
  "article.edit.opened": "открыл правку опубликованного материала",
  "article.edit.submit": "отправил правку на проверку",
  "article.edit.withdraw": "отозвал правку",
  "article.edit.discard": "отменил правку",
  "article.edit.take": "взял правку на проверку",
  "article.edit.approved": "одобрил правку",
  "article.edit.rejected": "отклонил правку",
  "article.edit.changes_requested": "вернул правку на доработку",
  "article.take": "взял материал на проверку",
  "article.approved": "опубликовал материал",
  "article.rejected": "отклонил материал",
  "article.changes_requested": "вернул материал на правки",
  "article.rubric_changed": "изменил рубрику",
  "media.uploaded": "Иллюстрация добавлена",
  "media.updated": "Описание иллюстрации изменено",
  "media.removed": "Иллюстрация удалена",
  "article.hidden": "скрыл материал",
  "role.changed": "изменил роль пользователя",
  "user.status_changed": "изменил доступ пользователя",
  "removal.hide": "скрыл материал по заявлению",
  "removal.reject": "отклонил заявление",
  "article.restored": "восстановил публикацию",
  "article.purged": "безвозвратно удалил статью",
  "appeal.submitted": "подал обжалование",
  "appeal.upheld": "удовлетворил обжалование",
  "appeal.denied": "отклонил обжалование",
  "removal.appeal.submitted": "заявитель оспорил отказ",
  "removal.appeal.upheld": "вернул заявление на рассмотрение",
  "profile.updated": "обновил личное дело",
  "contact.deleted": "удалил сообщение из «Связи с нами»",
  "facebook_link.updated": "указал ссылку на профиль в Facebook",
  "facebook_link.removed": "убрал ссылку на профиль в Facebook",
  "author_claim.confirmed": "отметил пост из группы как свой",
  "author_claim.rejected": "отметил пост из группы как не свой",
  "author_claim.released": "снял отметку «Моё» с поста из группы",
  "profile.slug_changed": "изменил адрес личного дела",
  "profile.hidden": "скрыл личное дело",
  "profile.restored": "восстановил личное дело",
  "removal.appeal.denied": "отклонил обжалование отказа"
};
const AUTHOR_DECISION_EVENTS = /* @__PURE__ */ new Set(["article.imported", "article.import_updated", "article.withdrawn", "article.edit.opened", "article.edit.submit", "article.edit.withdraw", "article.edit.discard", "article.edit.take", "article.edit.approved", "article.edit.rejected", "article.edit.changes_requested", "article.approved", "article.published", "article.changes_requested", "article.rejected", "article.hidden", "article.restored", "article.rubric_changed", "removal.hide", "removal.reject", "appeal.upheld", "appeal.denied", "removal.appeal.upheld", "removal.appeal.denied"]);

const $$SiteHeader = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$SiteHeader;
  const path = Astro2.url.pathname.replace(/\/$/, "") || "/";
  const navItems = [
    { href: "/archive", label: strings.archive },
    { href: "/authors", label: strings.authors },
    { href: "/about", label: strings.about },
    { href: "/cabinet", label: "Кабинет" }
  ];
  function current(href) {
    if (path === href) return "page";
    if (path.startsWith(href + "/") || href === "/cabinet" && ["/login", "/register"].includes(path)) return "location";
  }
  return renderTemplate`${maybeRenderHead()}<header class="site-header"> <div class="container site-header__row"> <a class="brand" href="/"> ${renderComponent($$result, "HutMark", $$HutMark, {})} <span><span class="brand__name">${strings.wordmark}</span><span class="brand__sub">${strings.brandSubtitle}</span></span> </a> <div class="site-header__theme">${renderComponent($$result, "ThemeToggle", $$ThemeToggle, {})}</div> <nav class="nav" aria-label="Разделы"> ${navItems.map(({ href, label }) => renderTemplate`<a class="nav__item"${addAttribute(href, "href")}${addAttribute(current(href), "aria-current")}>${label}</a>`)} </nav> </div> </header>`;
}, "/home/claude/repo/src/components/SiteHeader/SiteHeader.astro", void 0);

const $$SiteFooter = createComponent(($$result, $$props, $$slots) => {
  return renderTemplate`${maybeRenderHead()}<footer class="site-footer container"> <span>${strings.footerDepartment}</span> <span>${strings.footerBook}</span> <a href="/contact">Связь с нами</a> <a href="/removal">Изъятие текста</a> </footer>`;
}, "/home/claude/repo/src/components/SiteFooter/SiteFooter.astro", void 0);

var __freeze = Object.freeze;
var __defProp = Object.defineProperty;
var __template = (cooked, raw) => __freeze(__defProp(cooked, "raw", { value: __freeze(cooked.slice()) }));
var _a;
const $$BaseLayout = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$BaseLayout;
  const { title, clientNavigation = true, description = "Архив текстов группы «Изнакурнож»" } = Astro2.props;
  return renderTemplate(_a || (_a = __template(['<html lang="ru" data-theme="light"> <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="description"', "><title>", "</title>", "<script>\n      (function () {\n        var theme;\n        try { theme = localStorage.getItem('iznakurnozh-theme'); } catch (_) {}\n        if (theme !== 'dark' && theme !== 'light') {\n          theme = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';\n        }\n        document.documentElement.setAttribute('data-theme', theme);\n      })();\n    <\/script>", "", '</head> <body class="site"> <a class="skip-link" href="#content">К основному содержанию</a> ', ' <main id="content" tabindex="-1" class="container">', "</main> ", " ", " </body> </html> "])), addAttribute(description, "content"), title, Astro2.props.canonicalPath && renderTemplate`<link rel="canonical"${addAttribute(new URL(Astro2.props.canonicalPath, Astro2.site ?? Astro2.url.origin), "href")}>`, clientNavigation && renderTemplate`${renderComponent($$result, "ClientRouter", $$ClientRouter, {})}`, renderHead(), renderComponent($$result, "SiteHeader", $$SiteHeader, {}), renderSlot($$result, $$slots["default"]), renderComponent($$result, "SiteFooter", $$SiteFooter, {}), renderScript($$result, "/home/claude/repo/src/layouts/BaseLayout.astro?astro&type=script&index=0&lang.ts"));
}, "/home/claude/repo/src/layouts/BaseLayout.astro", void 0);

export { $$BaseLayout as $, AUTHOR_DECISION_EVENTS as A, EVENT_LABELS as E, ROLE_LABELS_UI as R, STATUS_LABELS as S, $$HutMark as a, renderScript as r };
