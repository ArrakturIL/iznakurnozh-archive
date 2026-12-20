import { s as spreadAttributes } from './entrypoint_CMFixOVH.mjs';
import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$Button = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$Button;
  const { href, variant = "primary", size = "md", class: className, type = "button", disabled, ...attrs } = Astro2.props;
  const classes = ["ui-button", `ui-button--${variant}`, `ui-button--${size}`, className];
  return renderTemplate`${href ? renderTemplate`${maybeRenderHead()}<a${spreadAttributes(attrs)}${addAttribute(disabled ? void 0 : href, "href")}${addAttribute(disabled ? "true" : void 0, "aria-disabled")}${addAttribute(classes, "class:list")}>${renderSlot($$result, $$slots["default"])}</a>` : renderTemplate`<button${spreadAttributes(attrs)}${addAttribute(type, "type")}${addAttribute(disabled, "disabled")}${addAttribute(classes, "class:list")}>${renderSlot($$result, $$slots["default"])}</button>`}`;
}, "/home/claude/repo/src/components/Button/Button.astro", void 0);

export { $$Button as $ };
