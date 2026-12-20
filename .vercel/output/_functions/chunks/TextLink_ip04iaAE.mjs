import { s as spreadAttributes } from './entrypoint_CMFixOVH.mjs';
import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$TextLink = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$TextLink;
  const { class: className, ...attrs } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<a${spreadAttributes(attrs)}${addAttribute(["ui-text-link", className], "class:list")}>${renderSlot($$result, $$slots["default"])}</a>`;
}, "/home/claude/repo/src/components/TextLink/TextLink.astro", void 0);

export { $$TextLink as $ };
