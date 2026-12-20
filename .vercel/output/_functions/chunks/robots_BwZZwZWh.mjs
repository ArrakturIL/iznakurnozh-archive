import { p as publicSiteOrigin } from './public-site-origin_C5P7xn1F.mjs';

const prerender = false;
const GET = ({ request, site }) => {
  const body = process.env.VERCEL_ENV === "preview" ? "User-agent: *\nDisallow: /\n" : "User-agent: *\nDisallow:\nSitemap: " + new URL("/sitemap.xml", publicSiteOrigin(request, site)).href + "\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" } });
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
