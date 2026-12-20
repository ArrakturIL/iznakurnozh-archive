import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate, bl as renderSlot } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { R as ROLE_LABELS_UI, r as renderScript, $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { $ as $$AuthFormEnhancer } from './account_CUhunI83.mjs';

const $$CabinetNav = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$CabinetNav;
  const { account, currentPath } = Astro2.props;
  const editor = !!account && can(account.role, "article:review");
  const admin = !!account && can(account.role, "user:manage");
  const pages = !!account && can(account.role, "pages:edit");
  const importer = !!account && can(account.role, "article:import");
  const inbox = !!account && can(account.role, "contact:read");
  const sections = [
    { id: "mine", heading: "Моё дело", links: [{ url: "/cabinet/profile", text: "Профиль" }, { url: "/cabinet", text: "Мои материалы" }, { url: "/cabinet/new", text: "Новый материал" }, { url: "/cabinet/group-posts", text: "Посты из группы" }] },
    ...editor ? [{ id: "editorial", heading: "Редакция", links: [
      { url: "/cabinet/admin", text: "Сводка" },
      { url: "/cabinet/moderation", text: "На проверке" },
      { url: "/cabinet/removals", text: "Изъятия" },
      ...admin ? [{ url: "/cabinet/appeals", text: "Обжалования" }] : []
    ] }] : [],
    ...admin ? [{ id: "management", heading: "Управление", links: [{ url: "/cabinet/users", text: "Пользователи" }, { url: "/cabinet/audit", text: "Журнал действий" }, ...inbox ? [{ url: "/cabinet/inbox", text: "Сообщения" }] : [], ...pages ? [{ url: "/cabinet/pages", text: "Страницы" }] : [], ...importer ? [{ url: "/cabinet/import", text: "Импорт" }] : [], ...account?.role === "superuser" ? [{ url: "/cabinet/tech", text: "Техника" }] : []] }] : []
  ];
  const currentUrl = currentPath.startsWith("/cabinet/articles/") ? "/cabinet" : currentPath.startsWith("/cabinet/pages/") ? "/cabinet/pages" : currentPath;
  const activeSection = sections.find((section) => section.links.some((link) => link.url === currentUrl)) ?? sections[0];
  return renderTemplate`${account && renderTemplate`${maybeRenderHead()}<nav class="cabinet-nav" aria-label="Разделы кабинета"><div class="cabinet-nav__mobile" data-cabinet-folders><div class="cabinet-nav__mobile-meta"><strong>Личный кабинет</strong><span>${account.username} · ${ROLE_LABELS_UI[account.role]}</span></div>${sections.length > 1 && renderTemplate`<div class="cabinet-folders__tabs">${sections.map((section) => renderTemplate`<a class="cabinet-folders__tab"${addAttribute(section.links[0].url, "href")}${addAttribute(section.id, "data-folder-tab")}${addAttribute("cabinet-folder-" + section.id, "aria-controls")}${addAttribute(section === activeSection ? "true" : "false", "aria-expanded")}>${section.heading}</a>`)}</div>`}${sections.map((section) => renderTemplate`<div class="cabinet-folders__sheet"${addAttribute("cabinet-folder-" + section.id, "id")}${addAttribute(section.id, "data-folder-sheet")}${addAttribute(section.heading, "aria-label")} role="group"${addAttribute(section !== activeSection, "hidden")}>${section.links.map((link) => renderTemplate`<a${addAttribute(link.url, "href")} class="cabinet-folders__link"${addAttribute(currentUrl === link.url ? "page" : void 0, "aria-current")}>${link.text}</a>`)}</div>`)}</div><div class="cabinet-nav__body">${sections.map((section) => renderTemplate`<div class="cabinet-nav__group"><h2 class="cabinet-nav__heading">${section.heading}</h2><div class="cabinet-nav__links">${section.links.map((link) => renderTemplate`${renderComponent($$result, "TextLink", $$TextLink, { "href": link.url, "aria-current": currentUrl === link.url ? "page" : void 0, "class": "cabinet-nav__link" }, { "default": ($$result2) => renderTemplate`${link.text}` })}`)}</div></div>`)}</div><div class="cabinet-nav__identity"><strong>${account.username}</strong><span>${ROLE_LABELS_UI[account.role]}</span><form data-auth-api="/api/auth/logout">${renderComponent($$result, "Button", $$Button, { "variant": "ghost", "size": "sm", "type": "submit" }, { "default": ($$result2) => renderTemplate`Выйти` })}${renderComponent($$result, "FormStatus", $$FormStatus, { "data-auth-status": true })}</form></div></nav>`}${renderScript($$result, "/home/claude/repo/src/components/CabinetNav.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/CabinetNav.astro", void 0);

const $$CabinetLayout = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$CabinetLayout;
  const { title, description, account, clientNavigation } = Astro2.props;
  const currentPath = Astro2.url.pathname.replace(/\/$/, "") || "/";
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": title, "description": description, "clientNavigation": clientNavigation }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<div${addAttribute(["cabinet-frame", !account && "cabinet-frame--guest"], "class:list")}> ${renderComponent($$result2, "CabinetNav", $$CabinetNav, { "account": account, "currentPath": currentPath })} <div class="cabinet-main">${renderSlot($$result2, $$slots["default"])}</div> </div> ${renderComponent($$result2, "AuthFormEnhancer", $$AuthFormEnhancer, {})} ` })}`;
}, "/home/claude/repo/src/layouts/CabinetLayout.astro", void 0);

export { $$CabinetLayout as $ };
