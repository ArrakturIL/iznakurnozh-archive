import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, F as Fragment, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { r as renderScript, R as ROLE_LABELS_UI } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$EmptyState } from './EmptyState_G3CSpuBq.mjs';
import { $ as $$AccessState } from './AccessState_BfzEzVqu.mjs';
import { a as formatLastSeen, f as formatRuDate, b as formatLastSeenExact } from './ru-date__9Y4H3XE.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$SegmentedControl } from './SegmentedControl_C3lKedrL.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$CabinetLayout } from './CabinetLayout_XkgwBuMS.mjs';
import { $ as $$StatusChip } from './StatusChip_CNycuE68.mjs';
import './account_CUhunI83.mjs';
import 'clsx';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { l as listManageableUsers, d as countRecentlyActiveUsers } from './role-service_Bz8DDHBO.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { a as canAssignRole } from './roles_azbgTM0X.mjs';

const $$RoleManagementEnhancer = createComponent(async ($$result, $$props, $$slots) => {
  return renderTemplate`${renderScript($$result, "/home/claude/repo/src/components/RoleManagementEnhancer.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/RoleManagementEnhancer.astro", void 0);

const prerender = false;
const $$Users = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Users;
  Astro2.response.headers.set("Cache-Control", "private, no-store");
  let account = null;
  let users = [];
  let unavailable = false;
  let activeCount = null;
  let snapshot = /* @__PURE__ */ new Date();
  if (authEnabled()) {
    try {
      account = await getActiveAccount(database(), sessionCookieValue(Astro2.request));
      if (account && ["admin", "superuser"].includes(account.role)) {
        snapshot = /* @__PURE__ */ new Date();
        users = await listManageableUsers(database(), account, true);
        if (account.role === "superuser") activeCount = await countRecentlyActiveUsers(database(), account, snapshot);
      }
    } catch {
      unavailable = true;
    }
  }
  const allowed = !!account && ["admin", "superuser"].includes(account.role);
  const showPresence = account?.role === "superuser" && activeCount !== null;
  const assignable = ["user", "moderator", "admin"];
  return renderTemplate`${renderComponent($$result, "CabinetLayout", $$CabinetLayout, { "account": account, "title": "Пользователи — Изнакурнож", "description": "Роли и доступ к архиву.", "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell" data-astro-cid-p5cq6ffq> <div class="account-crumbs" data-astro-cid-p5cq6ffq><a href="/cabinet" data-astro-cid-p5cq6ffq>Кабинет</a> / Пользователи</div> <header class="account-head" data-astro-cid-p5cq6ffq><h1 class="account-title" data-astro-cid-p5cq6ffq>Пользователи</h1><p class="account-intro" data-astro-cid-p5cq6ffq>Здесь можно изменить роли и доступ. Все действия записываются в журнал.</p></header> ${!allowed || unavailable ? renderTemplate`${renderComponent($$result2, "AccessState", $$AccessState, { "title": "Доступ ограничен", "type": unavailable ? "unavailable" : "restricted", "description": unavailable ? "Сервис временно недоступен." : "Управление доступно администратору и владельцу.", "data-astro-cid-p5cq6ffq": true })}` : renderTemplate`${renderComponent($$result2, "Fragment", Fragment, { "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result3) => renderTemplate`${showPresence && renderTemplate`<p class="account-field__hint" data-astro-cid-p5cq6ffq>Активны за последние 5 минут: <strong data-astro-cid-p5cq6ffq>${activeCount}</strong></p>`}${users.length ? renderTemplate`<div class="cabinet-user-list" data-user-list data-astro-cid-p5cq6ffq> ${renderComponent($$result3, "Field", $$Field, { "id": "users-search", "label": "Найти по логину", "type": "search", "placeholder": "Имя пользователя", "autocomplete": "off", "data-astro-cid-p5cq6ffq": true })} <p class="account-field__hint" role="status" data-user-search-status data-astro-cid-p5cq6ffq></p> <div class="account-panel cabinet-table-wrap" data-user-results data-astro-cid-p5cq6ffq> <table class="cabinet-table" data-astro-cid-p5cq6ffq><thead data-astro-cid-p5cq6ffq><tr data-astro-cid-p5cq6ffq><th scope="col" data-astro-cid-p5cq6ffq>Логин</th><th scope="col" data-astro-cid-p5cq6ffq>Роль</th><th scope="col" data-astro-cid-p5cq6ffq>Статус</th><th scope="col" data-astro-cid-p5cq6ffq>Регистрация</th>${showPresence && renderTemplate`<th scope="col" data-astro-cid-p5cq6ffq>Был</th>`}<th scope="col" data-astro-cid-p5cq6ffq>Действия</th></tr></thead><tbody data-astro-cid-p5cq6ffq> ${users.map((user) => {
    const seen = showPresence ? formatLastSeen(user.lastSeenAt ?? null, snapshot) : null;
    const recent = seen === "Активен" && user.status === "active";
    return renderTemplate`<tr data-user-row${addAttribute(user.username.toLocaleLowerCase("ru-RU"), "data-login")} data-astro-cid-p5cq6ffq> <td data-label="Логин" data-astro-cid-p5cq6ffq>${user.username}${user.id === account?.id ? " (ты)" : ""}</td> <td data-label="Роль" data-astro-cid-p5cq6ffq>${ROLE_LABELS_UI[user.role]}</td> <td data-label="Статус" data-astro-cid-p5cq6ffq>${renderComponent($$result3, "StatusChip", $$StatusChip, { "status": user.status, "data-astro-cid-p5cq6ffq": true })}</td> <td data-label="Регистрация" data-astro-cid-p5cq6ffq><time${addAttribute(user.createdAt, "datetime")} data-astro-cid-p5cq6ffq>${formatRuDate(user.createdAt)}</time></td> ${showPresence && renderTemplate`<td data-label="Был" data-astro-cid-p5cq6ffq> ${seen && user.lastSeenAt ? renderTemplate`<time${addAttribute(user.lastSeenAt, "datetime")}${addAttribute(formatLastSeenExact(user.lastSeenAt), "title")}${addAttribute({ "user-presence-recent": recent }, "class:list")} data-astro-cid-p5cq6ffq>${recent ? seen : seen === "Активен" ? "Менее 5 минут назад" : seen}</time>` : renderTemplate`<span aria-label="Активность пока не отмечена" data-astro-cid-p5cq6ffq>—</span>`} </td>`} <td data-label="Действия" data-astro-cid-p5cq6ffq> ${user.role === "superuser" || user.id === account?.id ? renderTemplate`<span class="account-field__hint" data-astro-cid-p5cq6ffq>${user.role === "superuser" ? "Владелец защищён от изменения роли и блокировки" : "Свои права и доступ изменять нельзя"}</span>` : renderTemplate`<div class="cabinet-user-actions" data-astro-cid-p5cq6ffq> <details data-astro-cid-p5cq6ffq><summary data-astro-cid-p5cq6ffq>Изменить роль</summary> <form class="account-fields" data-role-form${addAttribute(user.id, "data-user-id")}${addAttribute(user.role, "data-current-role")} data-astro-cid-p5cq6ffq> ${renderComponent($$result3, "SegmentedControl", $$SegmentedControl, { "id": "role-" + user.id, "label": "Новая роль", "name": "role", "value": "", "required": true, "stacked": true, "options": assignable.filter((role) => role !== user.role && canAssignRole(account?.role ?? "user", role)).map((role) => ({ value: role, label: ROLE_LABELS_UI[role] })), "data-astro-cid-p5cq6ffq": true })} ${renderComponent($$result3, "Button", $$Button, { "type": "submit", "size": "sm", "disabled": user.status !== "active", "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result4) => renderTemplate`Сохранить роль` })} ${renderComponent($$result3, "Button", $$Button, { "variant": "secondary", "size": "sm", "type": "button", "data-role-cancel": true, "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result4) => renderTemplate`Отмена` })} ${renderComponent($$result3, "FormStatus", $$FormStatus, { "data-role-status": true, "data-astro-cid-p5cq6ffq": true })} </form> </details> ${(user.status === "active" || user.status === "suspended") && renderTemplate`<form data-user-status-form${addAttribute(user.id, "data-user-id")}${addAttribute(user.status, "data-current-status")} data-astro-cid-p5cq6ffq> ${renderComponent($$result3, "Button", $$Button, { "variant": user.status === "active" ? "danger" : "secondary", "size": "sm", "type": "submit", "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result4) => renderTemplate`${user.status === "active" ? "Приостановить" : "Восстановить"}` })} <span class="account-field__hint" data-user-status-message role="status" aria-live="polite" data-astro-cid-p5cq6ffq></span> </form>`} </div>`} </td> </tr>`;
  })} </tbody></table> </div> </div>` : renderTemplate`${renderComponent($$result3, "EmptyState", $$EmptyState, { "title": "Пользователей нет", "description": "Здесь появятся зарегистрированные пользователи.", "data-astro-cid-p5cq6ffq": true })}`}` })}`} </div> <dialog id="user-status-confirm" class="cabinet-dialog" aria-labelledby="user-status-confirm-title" data-astro-cid-p5cq6ffq> <h2 id="user-status-confirm-title" data-astro-cid-p5cq6ffq>Приостановить доступ?</h2> <p data-astro-cid-p5cq6ffq>Активные сессии пользователя будут завершены.</p> <form method="dialog" class="cabinet-decision__actions" data-astro-cid-p5cq6ffq> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "type": "submit", "value": "cancel", "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result3) => renderTemplate`Отмена` })} ${renderComponent($$result2, "Button", $$Button, { "variant": "danger", "type": "submit", "value": "confirm", "data-astro-cid-p5cq6ffq": true }, { "default": async ($$result3) => renderTemplate`Приостановить` })} </form> </dialog> ${renderComponent($$result2, "RoleManagementEnhancer", $$RoleManagementEnhancer, { "data-astro-cid-p5cq6ffq": true })} ${renderScript($$result2, "/home/claude/repo/src/pages/cabinet/users.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/cabinet/users.astro", void 0);

const $$file = "/home/claude/repo/src/pages/cabinet/users.astro";
const $$url = "/cabinet/users";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Users,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
