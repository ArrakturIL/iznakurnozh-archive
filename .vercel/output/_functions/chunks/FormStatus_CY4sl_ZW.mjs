import { s as spreadAttributes } from './entrypoint_CMFixOVH.mjs';
import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$FormStatus = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$FormStatus;
  const { id, error = false, busy = false, class: className, ...attrs } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<p${spreadAttributes(attrs)}${addAttribute(id, "id")}${addAttribute(["ui-form-status", className], "class:list")}${addAttribute(error ? "alert" : "status", "role")}${addAttribute(error ? "assertive" : "polite", "aria-live")}${addAttribute(busy ? "true" : void 0, "aria-busy")}>${renderSlot($$result, $$slots["default"])}</p>`;
}, "/home/claude/repo/src/components/FormStatus/FormStatus.astro", void 0);

export { $$FormStatus as $ };
