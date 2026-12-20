import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
/* empty css                     */

const $$AccessState = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$AccessState;
  const { title, description, type = "restricted", heading: Heading = "h2" } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<section${addAttribute(["ui-state", "ui-state--" + type], "class:list")}> ${renderComponent($$result, "Heading", Heading, { "class": "ui-state__title" }, { "default": ($$result2) => renderTemplate`${title}` })} <p>${description}</p> ${renderSlot($$result, $$slots["default"])} </section>`;
}, "/home/claude/repo/src/components/AccessState/AccessState.astro", void 0);

export { $$AccessState as $ };
