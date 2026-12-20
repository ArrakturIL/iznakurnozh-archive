import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$BaseLayout, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$TextLink } from './TextLink_ip04iaAE.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { c as contactReady, a as CONTACT_BODY_MAX, b as CONTACT_BODY_MIN, e as CONTACT_CONTACT_MAX, f as CONTACT_NAME_MAX } from './contact-service_DXPufZ8O.mjs';
/* empty css                */

const prerender = false;
const $$Contact = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Contact;
  Astro2.response.headers.set("Cache-Control", "no-store");
  let enabled = false;
  if (authEnabled()) {
    try {
      enabled = await contactReady(database());
    } catch {
      enabled = false;
    }
  }
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Связь с нами — Изнакурнож", "description": "Написать администраторам архива «Изнакурнож».", "data-astro-cid-uw5kdbxl": true }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs" data-astro-cid-uw5kdbxl><a href="/" data-astro-cid-uw5kdbxl>Главная</a> / <a href="/about" data-astro-cid-uw5kdbxl>О проекте</a> / Связь с нами</div> <div class="kicker" style="margin-top:18px" data-astro-cid-uw5kdbxl>Форма № 3-С · канцелярия</div> <h1 class="page-title" data-astro-cid-uw5kdbxl>Связь с нами</h1> <div class="memo" data-astro-cid-uw5kdbxl> <div data-astro-cid-uw5kdbxl> <section class="clause" data-astro-cid-uw5kdbxl> <div class="clause__num" data-astro-cid-uw5kdbxl>§ 1</div> <h2 class="clause__title" data-astro-cid-uw5kdbxl>О чём писать</h2> <p data-astro-cid-uw5kdbxl>Вопросы об архиве, ошибки на сайте, предложения, найденный пост из группы, которого здесь нет. Аккаунт не нужен.</p> </section> <section class="clause" data-astro-cid-uw5kdbxl> <div class="clause__num" data-astro-cid-uw5kdbxl>§ 2</div> <h2 class="clause__title" data-astro-cid-uw5kdbxl>Кто прочтёт</h2> <p data-astro-cid-uw5kdbxl>Только администраторы архива. Сообщение не публикуется. Если хотите ответа, оставьте почту или имя в Facebook.</p> </section> <section class="clause" data-astro-cid-uw5kdbxl> <div class="clause__num" data-astro-cid-uw5kdbxl>§ 3</div> <h2 class="clause__title" data-astro-cid-uw5kdbxl>Если нужно убрать текст</h2> <p data-astro-cid-uw5kdbxl>Для изъятия своего текста есть отдельная ${renderComponent($$result2, "TextLink", $$TextLink, { "href": "/removal", "data-astro-cid-uw5kdbxl": true }, { "default": async ($$result3) => renderTemplate`форма изъятия` })}: по ней заявление проходит проверку и получает номер.</p> </section> </div> <form class="request" method="post" action="/api/contact" data-contact-form${addAttribute(String(enabled), "data-form-enabled")} aria-labelledby="contact-h" novalidate data-astro-cid-uw5kdbxl> <div class="request__head" data-astro-cid-uw5kdbxl><span data-astro-cid-uw5kdbxl>Форма № 3-С</span><span data-astro-cid-uw5kdbxl>Канцелярия</span></div> <h2 class="request__title" id="contact-h" tabindex="-1" data-astro-cid-uw5kdbxl>Написать администраторам</h2> <fieldset data-contact-controls class="form-controls" disabled data-astro-cid-uw5kdbxl> ${renderComponent($$result2, "Field", $$Field, { "label": "Сообщение", "id": "c-body", "name": "body", "multiline": true, "rows": 6, "required": true, "minlength": CONTACT_BODY_MIN, "maxlength": CONTACT_BODY_MAX, "data-astro-cid-uw5kdbxl": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Как вам ответить", "optional": true, "id": "c-contact", "name": "contact", "type": "text", "maxlength": CONTACT_CONTACT_MAX, "placeholder": "Почта или имя в Facebook", "hint": "Видят только администраторы.", "data-astro-cid-uw5kdbxl": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Как к вам обращаться", "optional": true, "id": "c-name", "name": "name", "type": "text", "maxlength": CONTACT_NAME_MAX, "autocomplete": "name", "data-astro-cid-uw5kdbxl": true })} <div style="position:absolute;left:-10000px" aria-hidden="true" data-astro-cid-uw5kdbxl> <label for="c-website" data-astro-cid-uw5kdbxl>Не заполнять</label> <input id="c-website" name="website" type="text" tabindex="-1" autocomplete="off" data-astro-cid-uw5kdbxl> </div> ${renderComponent($$result2, "Button", $$Button, { "class": "request__btn", "type": "submit", "data-astro-cid-uw5kdbxl": true }, { "default": async ($$result3) => renderTemplate`Отправить сообщение` })} </fieldset> <p class="request__note" data-contact-message role="status" aria-live="polite" data-astro-cid-uw5kdbxl> ${enabled ? "Сообщение получат только администраторы архива." : "Форма пока не подключена. Данные не отправляются и не сохраняются."} </p> <section data-contact-done hidden data-astro-cid-uw5kdbxl> <h3 tabindex="-1" data-contact-done-title data-astro-cid-uw5kdbxl>Сообщение отправлено</h3> <p data-astro-cid-uw5kdbxl>Спасибо. Если вы оставили контакт, администраторы ответят, когда прочтут.</p> ${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "type": "button", "data-contact-again": true, "data-astro-cid-uw5kdbxl": true }, { "default": async ($$result3) => renderTemplate`Написать ещё` })} </section> </form> </div> ` })}  ${renderScript($$result, "/home/claude/repo/src/pages/contact.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/pages/contact.astro", void 0);

const $$file = "/home/claude/repo/src/pages/contact.astro";
const $$url = "/contact";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Contact,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
