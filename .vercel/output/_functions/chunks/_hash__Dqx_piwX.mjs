import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { d as getCurrentAccount } from './account-service_DBtEK4io.mjs';
import { s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { a as publicArchiveEnabled } from './public-articles_CqyE0w3I.mjs';
import { J as serveMedia } from './article-service_wSq4JvYO.mjs';

const prerender = false;
const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Content-Security-Policy": "default-src 'none'" };
const GET = async ({ request, params }) => {
  if (!params.hash || !/^[0-9a-f]{64}$/.test(params.hash) || !authEnabled()) return new Response(null, { status: 404, headers });
  try {
    const db = database(), cookie = sessionCookieValue(request);
    const account = cookie ? await getCurrentAccount(db, cookie) : null;
    return await serveMedia(db, params.hash, account?.id ?? null, publicArchiveEnabled());
  } catch {
    return new Response(null, { status: 503, headers });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
