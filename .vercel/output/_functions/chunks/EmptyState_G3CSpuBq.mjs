import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';
/* empty css                     */

const $$EmptyState = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$EmptyState;
  const { title, description } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<section class="ui-state ui-empty"><h2 class="ui-state__title ui-empty__title">${title}</h2><p>${description}</p>${renderSlot($$result, $$slots["default"])}</section>`;
}, "/home/claude/repo/src/components/EmptyState/EmptyState.astro", void 0);

export { $$EmptyState as $ };
