import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { r as renderScript, $ as $$BaseLayout } from './BaseLayout_DAjk7a3K.mjs';
import 'clsx';
import { c as removalIntakeEnabled } from './removal-service_B2t8TF3Z.mjs';
/* empty css                */

const $$RemovalEnhancer = createComponent(async ($$result, $$props, $$slots) => {
  return renderTemplate`${renderScript($$result, "/home/claude/repo/src/components/RemovalEnhancer.astro?astro&type=script&index=0&lang.ts")}`;
}, "/home/claude/repo/src/components/RemovalEnhancer.astro", void 0);

const prerender = false;
const $$Removal = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Removal;
  Astro2.response.headers.set("Cache-Control", "no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex, nofollow");
  const enabled = removalIntakeEnabled();
  const url = Astro2.url.searchParams.get("url") ?? "";
  const suggestedUrl = /^https:\/\//.test(url) && url.length <= 2048 ? url : "";
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Заявление об изъятии текста — Изнакурнож", "description": "Обращение автора или правообладателя об изъятии текста из архива.", "data-astro-cid-m4ecwycu": true }, { "default": ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs" data-astro-cid-m4ecwycu><a href="/" data-astro-cid-m4ecwycu>Главная</a> / <a href="/about" data-astro-cid-m4ecwycu>О проекте</a> / Изъятие текста</div> <div class="kicker" style="margin-top:18px" data-astro-cid-m4ecwycu>Форма № 7-И · отдел хранения</div> <h1 class="page-title" data-astro-cid-m4ecwycu>Заявление об изъятии текста</h1> <nav class="request-paths" aria-label="Что вы хотите сделать" data-astro-cid-m4ecwycu> ${renderComponent($$result2, "Button", $$Button, { "href": "#req-h", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Подать новое заявление` })} ${renderComponent($$result2, "Button", $$Button, { "href": "/removal/appeal", "variant": "secondary", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Проверить статус` })} </nav> <p class="request-paths__hint" data-astro-cid-m4ecwycu>Если вы уже подали заявление, приготовьте его номер и секретный код. Обжалование доступно после отказа.</p> <div class="memo" data-astro-cid-m4ecwycu> <div data-astro-cid-m4ecwycu> <section class="clause" data-astro-cid-m4ecwycu> <div class="clause__num" data-astro-cid-m4ecwycu>§ 1</div> <h2 class="clause__title" data-astro-cid-m4ecwycu>Кому предназначено</h2> <p data-astro-cid-m4ecwycu>Автору текста или правообладателю, который просит скрыть материал из архива. Для заявления не нужен аккаунт.</p> </section> <section class="clause" data-astro-cid-m4ecwycu> <div class="clause__num" data-astro-cid-m4ecwycu>§ 2</div> <h2 class="clause__title" data-astro-cid-m4ecwycu>Что произойдёт</h2> <p data-astro-cid-m4ecwycu>Заявление попадёт в закрытую очередь редакции. После проверки материал можно скрыть. До проверки он не исчезает автоматически.</p> </section> <section class="clause" data-astro-cid-m4ecwycu> <div class="clause__num" data-astro-cid-m4ecwycu>§ 3</div> <h2 class="clause__title" data-astro-cid-m4ecwycu>Конфиденциальность</h2> <p data-astro-cid-m4ecwycu>Контакт для ответа и комментарий не публикуются на сайте. Не отправляйте пароли, документы и иные лишние личные сведения.</p> </section> </div> <form class="request" method="post" action="/api/removal" data-removal-form${addAttribute(String(enabled), "data-form-enabled")} aria-labelledby="req-h" data-astro-cid-m4ecwycu> <div class="request__head" data-astro-cid-m4ecwycu><span data-astro-cid-m4ecwycu>Форма № 7-И</span><span data-astro-cid-m4ecwycu>Отдел хранения</span></div> <h2 class="request__title" id="req-h" tabindex="-1" data-astro-cid-m4ecwycu>Подать заявление</h2> ${enabled && renderTemplate`<p class="request__note" data-removal-readiness data-astro-cid-m4ecwycu>Если форма не загрузилась, обновите страницу и убедитесь, что JavaScript включён. Данные не отправляются, пока форма недоступна.</p>`} <fieldset data-removal-controls class="form-controls" disabled data-astro-cid-m4ecwycu> ${renderComponent($$result2, "Field", $$Field, { "label": "Ссылка на текст в архиве или в группе", "id": "r-link", "name": "sourceUrl", "type": "url", "placeholder": "https://", "maxlength": "2048", "value": suggestedUrl, "required": true, "data-astro-cid-m4ecwycu": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Как с вами связаться", "id": "r-contact", "name": "contact", "type": "text", "maxlength": "254", "placeholder": "Почта или имя в Facebook", "required": true, "data-astro-cid-m4ecwycu": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Комментарий", "optional": true, "multiline": true, "rows": 4, "id": "r-note", "name": "comment", "maxlength": "2000", "data-astro-cid-m4ecwycu": true })} <div style="position:absolute;left:-10000px" aria-hidden="true" data-astro-cid-m4ecwycu> <label for="r-website" data-astro-cid-m4ecwycu>Не заполнять</label> <input id="r-website" name="website" type="text" tabindex="-1" autocomplete="off" data-astro-cid-m4ecwycu> </div> ${renderComponent($$result2, "Button", $$Button, { "class": "request__btn", "type": "submit", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Подать заявление` })} </fieldset> <p class="request__note" data-removal-message role="status" aria-live="polite" data-astro-cid-m4ecwycu> ${enabled ? "После отправки заявление получит редакция. Автоматического удаления без проверки нет." : "Приём заявлений пока не подключён к рабочей базе. Данные не отправляются и не сохраняются."} </p> <section data-removal-receipt aria-labelledby="receipt-title" hidden data-astro-cid-m4ecwycu> <h3 id="receipt-title" tabindex="-1" data-astro-cid-m4ecwycu>Заявление получено</h3> <p data-astro-cid-m4ecwycu>Сохраните номер и секретный код. Они нужны для проверки статуса и обжалования. Не отправляйте код другим людям.</p> <dl class="receipt-values" data-astro-cid-m4ecwycu> <div data-astro-cid-m4ecwycu><dt data-astro-cid-m4ecwycu>Номер заявления</dt><dd data-astro-cid-m4ecwycu><code data-receipt-id data-astro-cid-m4ecwycu></code></dd>${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "size": "sm", "type": "button", "data-copy-receipt": "id", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Скопировать номер` })}</div> <div data-astro-cid-m4ecwycu><dt data-astro-cid-m4ecwycu>Секретный код</dt><dd data-astro-cid-m4ecwycu><code data-receipt-code data-astro-cid-m4ecwycu></code></dd>${renderComponent($$result2, "Button", $$Button, { "variant": "secondary", "size": "sm", "type": "button", "data-copy-receipt": "code", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Скопировать секретный код` })}</div> </dl> ${renderComponent($$result2, "Button", $$Button, { "href": "/removal/appeal", "variant": "secondary", "data-astro-cid-m4ecwycu": true }, { "default": ($$result3) => renderTemplate`Проверить статус` })} </section> </form> </div> ${renderComponent($$result2, "RemovalEnhancer", $$RemovalEnhancer, { "data-astro-cid-m4ecwycu": true })} ` })}`;
}, "/home/claude/repo/src/pages/removal.astro", void 0);

const $$file = "/home/claude/repo/src/pages/removal.astro";
const $$url = "/removal";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Removal,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
