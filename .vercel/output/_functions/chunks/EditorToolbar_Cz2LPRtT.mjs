import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$EditorToolbar = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$EditorToolbar;
  const { label = "Действия редактора" } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<div class="ui-editor-toolbar" role="group"${addAttribute(label, "aria-label")}>${renderSlot($$result, $$slots["default"])}</div>`;
}, "/home/claude/repo/src/components/EditorToolbar/EditorToolbar.astro", void 0);

export { $$EditorToolbar as $ };
