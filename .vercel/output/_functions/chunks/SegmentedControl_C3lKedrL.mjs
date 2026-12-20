import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { $ as $$FieldLabel } from './FieldLabel_Dzrq2QOW.mjs';
import { $ as $$FieldError } from './FieldError_BvemgbZw.mjs';

const $$SegmentedControl = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$SegmentedControl;
  const { label, name, value, options, id, required = false, stacked = false } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<fieldset${addAttribute(id, "id")}${addAttribute(id ? id + "-error" : void 0, "aria-describedby")}${addAttribute(["ui-segmented", stacked && "ui-segmented--stacked"], "class:list")}>${renderComponent($$result, "FieldLabel", $$FieldLabel, { "class": "ui-segmented__legend", "label": label, "required": required })}<div class="ui-segmented__options">${options.map((option) => option.href ? renderTemplate`<a${addAttribute(option.href, "href")}${addAttribute(value === option.value ? "page" : void 0, "aria-current")} class="ui-segmented__option">${option.label}</a>` : renderTemplate`<label class="ui-segmented__option"><input type="radio"${addAttribute(name, "name")}${addAttribute(option.value, "value")}${addAttribute(value === option.value, "checked")}${addAttribute(required, "required")}><span>${option.label}</span></label>`)}</div>${id && renderTemplate`${renderComponent($$result, "FieldError", $$FieldError, { "id": id + "-error", "hidden": true })}`}</fieldset>`;
}, "/home/claude/repo/src/components/SegmentedControl/SegmentedControl.astro", void 0);

export { $$SegmentedControl as $ };
