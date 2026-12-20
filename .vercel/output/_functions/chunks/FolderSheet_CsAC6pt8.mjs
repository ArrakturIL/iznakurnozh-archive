import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, bl as renderSlot, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';

const $$FolderTab = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$FolderTab;
  const { href, active = false } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<a${addAttribute(href, "href")}${addAttribute(["ui-folder-tab", active && "ui-folder-tab--active"], "class:list")}${addAttribute(active ? "page" : void 0, "aria-current")}>${renderSlot($$result, $$slots["default"])}</a>`;
}, "/home/claude/repo/src/components/FolderTab/FolderTab.astro", void 0);

const $$FolderSheet = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$FolderSheet;
  const { label, class: className, tabsClass, sheetClass } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<section${addAttribute(["ui-folder", className], "class:list")}${addAttribute(label, "aria-label")}><nav${addAttribute(["ui-folder__tabs", tabsClass], "class:list")}${addAttribute(label, "aria-label")}>${renderSlot($$result, $$slots["tabs"])}</nav><div${addAttribute(["ui-folder__sheet", sheetClass], "class:list")}>${renderSlot($$result, $$slots["default"])}</div></section>`;
}, "/home/claude/repo/src/components/FolderSheet/FolderSheet.astro", void 0);

export { $$FolderSheet as $, $$FolderTab as a };
