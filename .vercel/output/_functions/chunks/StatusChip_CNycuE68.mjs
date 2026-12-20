import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { u as maybeRenderHead, _ as addAttribute, I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import 'clsx';
import { S as STATUS_LABELS } from './BaseLayout_DAjk7a3K.mjs';

const $$StatusChip = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$StatusChip;
  const { status } = Astro2.props;
  return renderTemplate`${maybeRenderHead()}<span${addAttribute("cabinet-chip cabinet-chip--" + (status === "published" || status === "active" ? "solid" : status === "rejected" || status === "hidden" || status === "suspended" ? "warning" : status === "submitted" || status === "under_review" || status === "pending" ? "signal" : "muted"), "class")}>${STATUS_LABELS[status] ?? status}</span>`;
}, "/home/claude/repo/src/components/StatusChip.astro", void 0);

export { $$StatusChip as $ };
