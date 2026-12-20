import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$FieldError = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$FieldError;
  const { id, hidden = false } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<p${addAttribute(id, "id")} class="ui-field-error" role="alert"${addAttribute(hidden, "hidden")}>${renderSlot($$result, $$slots["default"])}</p>`;
}, "/home/claude/repo/src/components/FieldError/FieldError.astro", void 0);

export { $$FieldError as $ };
