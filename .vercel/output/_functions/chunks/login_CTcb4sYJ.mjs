import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$FormStatus } from './FormStatus_CY4sl_ZW.mjs';
import { $ as $$FieldError } from './FieldError_BvemgbZw.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$AuthFormEnhancer } from './account_CUhunI83.mjs';
import { $ as $$AuthCaretEnhancer } from './AuthCaretEnhancer_BZoIiiEt.mjs';
import { a as authEnabled } from './db_Cz0qkRGU.mjs';

const prerender = false;
const $$Login = createComponent(($$result, $$props, $$slots) => {
  const enabled = authEnabled();
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Вход — Изнакурнож", "description": "Вход в личный кабинет архива «Изнакурнож»." }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="account-shell"> <div class="account-crumbs"><a href="/">Главная</a> / Вход</div> <header class="account-head"> <div class="account-kicker">Пропускное бюро · форма 01</div> <h1 class="account-title">Вход в архив</h1> <p class="account-intro">Личный кабинет для авторов и тех, кто готовит публикации к хранению.</p> </header> <div class="account-layout"> <section class="account-panel account-panel--narrow account-panel--terminal" aria-labelledby="sign-in-heading" data-auth-terminal> <div class="terminal__bar"><span class="terminal__lamp terminal__lamp--g" aria-hidden="true"></span><span class="terminal__lamp" aria-hidden="true"></span><span class="terminal__lamp terminal__lamp--r" aria-hidden="true"></span><span>ЭВМ «АЛДАН» · ПРОВЕРКА ПРОПУСКА</span></div> <div class="account-panel__top"><span>Удостоверение личности</span><span>Авторизация</span></div> <h2 id="sign-in-heading" class="account-panel__title">Проверка пропуска</h2> <p class="account-note account-note--important" role="status">${enabled ? "Введите логин и пароль, чтобы войти." : "Вход сейчас недоступен. Попробуй позже."}</p> <form class="account-fields" data-auth-api="/api/auth/login" onsubmit="return false" autocomplete="on"> <div class="account-field"> <label class="account-field__label" for="login-username">Логин (обязательно)</label> <span class="auth-caret-field" data-auth-caret-field><input class="account-field__input" data-auth-caret-input id="login-username" name="username" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="64" required aria-describedby="login-username-error"><span class="auth-caret-block" data-auth-caret aria-hidden="true" hidden></span></span>${renderComponent($$result2, "FieldError", $$FieldError, { "id": "login-username-error", "hidden": true })} </div> <div class="account-field"> <label class="account-field__label" for="login-password">Пароль (обязательно)</label> <span class="auth-caret-field" data-auth-caret-field><input class="account-field__input" data-auth-caret-input id="login-password" name="password" type="password" autocomplete="current-password" required aria-describedby="login-password-error"><span class="auth-caret-block" data-auth-caret aria-hidden="true" hidden></span></span>${renderComponent($$result2, "FieldError", $$FieldError, { "id": "login-password-error", "hidden": true })} </div> <div class="account-form__actions"> ${renderComponent($$result2, "Button", $$Button, { "type": "submit", "disabled": !enabled }, { "default": ($$result3) => renderTemplate`Войти в архив` })} ${renderComponent($$result2, "TextLink", $$TextLink, { "class": "ui-text-link--target", "href": "/register" }, { "default": ($$result3) => renderTemplate`Нет пропуска? Оформить пропуск` })} </div> </form> ${renderComponent($$result2, "FormStatus", $$FormStatus, { "error": true, "data-auth-status": true })} </section> <aside class="account-side" aria-label="О доступе"> <h2>Доступ к фондам</h2> <p>Публичные статьи можно читать без входа. Аккаунт потребуется для отправки и отслеживания собственных материалов, в личном кабинете.</p> ${renderComponent($$result2, "TextLink", $$TextLink, { "class": "ui-text-link--target", "href": "/archive" }, { "default": ($$result3) => renderTemplate`Перейти в каталог` })} </aside> </div> </div> ${renderComponent($$result2, "AuthCaretEnhancer", $$AuthCaretEnhancer, {})} ${renderComponent($$result2, "AuthFormEnhancer", $$AuthFormEnhancer, {})} ` })}`;
}, "/home/claude/repo/src/pages/login.astro", void 0);

const $$file = "/home/claude/repo/src/pages/login.astro";
const $$url = "/login";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Login,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
