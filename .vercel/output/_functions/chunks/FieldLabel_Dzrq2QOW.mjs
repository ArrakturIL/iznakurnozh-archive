import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate, u as maybeRenderHead } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';

const $$FieldLabel = createComponent(($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$FieldLabel;
  const { for: target, label, required, optional, class: className = "ui-field__label" } = Astro2.props;
  const Tag = target ? "label" : "legend";
  return renderTemplate`${renderComponent($$result, "Tag", Tag, { "for": target, "class": className }, { "default": ($$result2) => renderTemplate`${label}${required ? renderTemplate`${maybeRenderHead()}<span> (обязательно)</span>` : optional ? renderTemplate`<span> (необязательно)</span>` : null}` })}`;
}, "/home/claude/repo/src/components/FieldLabel/FieldLabel.astro", void 0);

export { $$FieldLabel as $ };
