import { r as renderComponent, s as spreadAttributes } from './entrypoint_CMFixOVH.mjs';
import { $ as $$FieldLabel } from './FieldLabel_Dzrq2QOW.mjs';
import { $ as $$FieldHint } from './FieldHint_BbJ4zOWQ.mjs';
import { $ as $$FieldError } from './FieldError_BvemgbZw.mjs';
import './Field_DIIhgGQB.mjs';
import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';

const $$SelectField = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$SelectField;
  const { id, label, hint, error, ...attrs } = Astro2.props;
  const described = [hint && id + "-hint", id + "-error"].filter(Boolean).join(" ") || void 0;
  return renderTemplate`${maybeRenderHead()}<div class="ui-field ui-select-field">${renderComponent($$result, "FieldLabel", $$FieldLabel, { "for": id, "label": label, "required": attrs.required === true })}<select${spreadAttributes(attrs)}${addAttribute(id, "id")} class="ui-field__control"${addAttribute(described, "aria-describedby")}${addAttribute(error ? "true" : void 0, "aria-invalid")}>${renderSlot($$result, $$slots["default"])}</select>${hint && renderTemplate`${renderComponent($$result, "FieldHint", $$FieldHint, { "id": id + "-hint" }, { "default": ($$result2) => renderTemplate`${hint}` })}`}${renderComponent($$result, "FieldError", $$FieldError, { "id": id + "-error", "hidden": !error }, { "default": ($$result2) => renderTemplate`${error}` })}</div>`;
}, "/home/claude/repo/src/components/SelectField/SelectField.astro", void 0);

export { $$SelectField as $ };
