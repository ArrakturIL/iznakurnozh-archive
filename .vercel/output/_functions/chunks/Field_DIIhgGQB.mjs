import { r as renderComponent, s as spreadAttributes } from './entrypoint_CMFixOVH.mjs';
import { $ as $$FieldLabel } from './FieldLabel_Dzrq2QOW.mjs';
import { $ as $$FieldHint } from './FieldHint_BbJ4zOWQ.mjs';
import { $ as $$FieldError } from './FieldError_BvemgbZw.mjs';
import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate } from './sequence_DKaz5dyz.mjs';

const $$Field = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Field;
  const { id, label, hint, error, multiline = false, rows, fieldClass, controlClass, optional = false, value, class: className, ...attrs } = Astro2.props;
  const described = [attrs["aria-describedby"], hint && id + "-hint", id + "-error"].filter(Boolean).join(" ");
  return renderTemplate`${maybeRenderHead()}<div${addAttribute(["ui-field", fieldClass], "class:list")}>${renderComponent($$result, "FieldLabel", $$FieldLabel, { "for": id, "label": label, "required": attrs.required === true, "optional": optional })}${multiline ? renderTemplate`<textarea${spreadAttributes(attrs)}${addAttribute(id, "id")}${addAttribute(rows, "rows")}${addAttribute(["ui-field__control", controlClass, className], "class:list")}${addAttribute(described, "aria-describedby")}${addAttribute(error ? "true" : attrs["aria-invalid"], "aria-invalid")}>${value ?? ""}</textarea>` : renderTemplate`<input${spreadAttributes(attrs)}${addAttribute(value, "value")}${addAttribute(id, "id")}${addAttribute(["ui-field__control", controlClass, className], "class:list")}${addAttribute(described, "aria-describedby")}${addAttribute(error ? "true" : attrs["aria-invalid"], "aria-invalid")}>`} ${hint && renderTemplate`${renderComponent($$result, "FieldHint", $$FieldHint, { "id": id + "-hint" }, { "default": ($$result2) => renderTemplate`${hint}` })}`}${renderComponent($$result, "FieldError", $$FieldError, { "id": id + "-error", "hidden": !error }, { "default": ($$result2) => renderTemplate`${error}` })}</div>`;
}, "/home/claude/repo/src/components/Field/Field.astro", void 0);

export { $$Field as $ };
