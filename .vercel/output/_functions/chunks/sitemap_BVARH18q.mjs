import { d as database } from './db_Cz0qkRGU.mjs';
import { p as publicSiteOrigin } from './public-site-origin_C5P7xn1F.mjs';
import { b as listPublishedArticles, a as publicArchiveEnabled, l as listRubrics } from './public-articles_CqyE0w3I.mjs';
import { l as listPublicAuthorCards } from './profile-service_Bc54TGi5.mjs';

async function publishedArticlePaths(db) {
  const articles = await listPublishedArticles(db, 100);
  return articles.map((article) => "/archive/p/" + encodeURIComponent(article.id));
}

const prerender = false;
const GET = async ({ request, site }) => {
  const origin = publicSiteOrigin(request, site);
  const urls = ["/", "/archive", "/authors", "/about"];
  if (publicArchiveEnabled()) {
    try {
      urls.push(...await publishedArticlePaths(database()));
      const rubrics = await listRubrics(database());
      urls.push(...rubrics.filter((r) => r.count > 0).map((r) => "/archive/r/" + r.slug));
      const authors = await listPublicAuthorCards(database());
      urls.push(...authors.filter((a) => a.linked && !a.hidden && a.count > 0 && a.slug).map((a) => "/authors/" + encodeURIComponent(a.slug)));
    } catch {
      return new Response("Catalogue temporarily unavailable", { status: 503, headers: { "Cache-Control": "no-store" } });
    }
  }
  const escaped = (value) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const body = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' + urls.map((path) => "<url><loc>" + escaped(origin + path) + "</loc></url>").join("") + "</urlset>";
  return new Response(body, { headers: {
    "Content-Type": "application/xml; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff"
  } });
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
