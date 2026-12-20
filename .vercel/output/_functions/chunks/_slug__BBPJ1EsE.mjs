import { c as createComponent } from './astro-component_6cZyHJMb.mjs';
import 'piccolore';
import { I as renderTemplate } from './sequence_DKaz5dyz.mjs';
import { r as renderComponent } from './entrypoint_CMFixOVH.mjs';
import { l as loadArchive, $ as $$ArchiveCatalogue } from './archive-page_6wI58uhK.mjs';

const prerender = false;
const $$slug = createComponent(async ($$result, $$props, $$slots) => {
  const Astro2 = $$result.createAstro($$props, $$slots);
  Astro2.self = $$slug;
  const page = await loadArchive(Astro2.url, Astro2.params.slug);
  Astro2.response.status = page.status;
  Astro2.response.headers.set("Cache-Control", "no-store");
  if (page.missing) Astro2.response.headers.set("X-Robots-Tag", "noindex");
  return renderTemplate`${renderComponent($$result, "ArchiveCatalogue", $$ArchiveCatalogue, { ...page })}`;
}, "/home/claude/repo/src/pages/archive/r/[slug].astro", void 0);

const $$file = "/home/claude/repo/src/pages/archive/r/[slug].astro";
const $$url = "/archive/r/[slug]";

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
	__proto__: null,
	default: $$slug,
	file: $$file,
	prerender,
	url: $$url
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
