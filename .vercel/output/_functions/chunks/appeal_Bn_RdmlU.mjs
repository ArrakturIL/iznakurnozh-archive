import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead, _ as addAttribute } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$BaseLayout, r as renderScript } from './BaseLayout_DAjk7a3K.mjs';
import { $ as $$Button } from './Button_fh3OUYPF.mjs';
import { $ as $$Field } from './Field_DIIhgGQB.mjs';
import { c as removalIntakeEnabled } from './removal-service_B2t8TF3Z.mjs';
/* empty css                */

const prerender = false;
const $$Appeal = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Appeal;
  Astro2.response.headers.set("Cache-Control", "no-store");
  Astro2.response.headers.set("X-Robots-Tag", "noindex,nofollow");
  const enabled = removalIntakeEnabled();
  return renderTemplate`${renderComponent($$result, "BaseLayout", $$BaseLayout, { "title": "Статус заявления — Изнакурнож", "data-astro-cid-mxfbjkc4": true }, { "default": async ($$result2) => renderTemplate` ${maybeRenderHead()}<div class="crumbs" data-astro-cid-mxfbjkc4><a href="/" data-astro-cid-mxfbjkc4>Главная</a> / <a href="/removal" data-astro-cid-mxfbjkc4>Изъятие текста</a> / Статус заявления</div> <h1 class="page-title" data-astro-cid-mxfbjkc4>Статус заявления</h1> <p data-astro-cid-mxfbjkc4>Укажите номер заявления и секретный код из квитанции. Аккаунт не нужен. Если заявление отклонено, здесь можно его обжаловать.</p> <p data-astro-cid-mxfbjkc4>Если код утерян, <a href="/removal#req-h" data-astro-cid-mxfbjkc4>подайте новое заявление</a> и объясните обстоятельства.</p> <form class="request" method="post" action="/api/removal/lookup" data-claim-form${addAttribute(String(enabled), "data-form-enabled")} style="max-width:650px;margin-block:24px" aria-label="Проверка заявления" data-astro-cid-mxfbjkc4> <h2 class="request__title" data-astro-cid-mxfbjkc4>Проверить заявление</h2> ${enabled ? renderTemplate`<p data-claim-readiness data-astro-cid-mxfbjkc4>Если форма не загрузилась, обновите страницу и убедитесь, что JavaScript включён. Данные не отправляются, пока форма недоступна.</p>` : renderTemplate`<p data-astro-cid-mxfbjkc4>Проверка заявлений сейчас недоступна. Попробуйте позже.</p>`} <fieldset data-claim-controls class="form-controls" disabled data-astro-cid-mxfbjkc4> ${renderComponent($$result2, "Field", $$Field, { "label": "Номер заявления", "id": "claim-id", "name": "requestId", "required": true, "autocomplete": "off", "spellcheck": "false", "data-astro-cid-mxfbjkc4": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Секретный код", "id": "claim-code", "name": "claimCode", "required": true, "autocomplete": "off", "spellcheck": "false", "data-astro-cid-mxfbjkc4": true })} ${renderComponent($$result2, "Button", $$Button, { "class": "request__btn", "type": "submit", "data-claim-check": true, "formnovalidate": true, "data-astro-cid-mxfbjkc4": true }, { "default": async ($$result3) => renderTemplate`Проверить статус` })} <p data-claim-status role="status" tabindex="-1" data-astro-cid-mxfbjkc4></p> <fieldset data-claim-appeal class="form-controls" hidden disabled data-astro-cid-mxfbjkc4> <legend data-astro-cid-mxfbjkc4>Обжаловать отказ</legend> ${renderComponent($$result2, "Field", $$Field, { "label": "Почему вы не согласны с отказом?", "multiline": true, "rows": 4, "name": "explanation", "id": "claim-explanation", "minlength": "10", "maxlength": "2000", "required": true, "placeholder": "Что редакция не учла и почему заявление стоит рассмотреть снова?", "data-astro-cid-mxfbjkc4": true })} ${renderComponent($$result2, "Field", $$Field, { "label": "Ссылка на доказательство", "optional": true, "type": "url", "id": "claim-proof", "name": "evidenceUrl", "data-astro-cid-mxfbjkc4": true })} ${renderComponent($$result2, "Button", $$Button, { "class": "request__btn", "type": "submit", "data-claim-send": true, "data-astro-cid-mxfbjkc4": true }, { "default": async ($$result3) => renderTemplate`Отправить обжалование` })} </fieldset> </fieldset> </form> ${renderScript($$result2, "/home/claude/repo/src/pages/removal/appeal.astro?astro&type=script&index=0&lang.ts")} ` })}`;
}, "/home/claude/repo/src/pages/removal/appeal.astro", void 0);

const $$file = "/home/claude/repo/src/pages/removal/appeal.astro";
const $$url = "/removal/appeal";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  default: $$Appeal,
  file: $$file,
  prerender,
  url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
