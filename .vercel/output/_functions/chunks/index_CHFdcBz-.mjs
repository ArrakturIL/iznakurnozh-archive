import { B as listReviewQueue, C as listEditQueue, R as ReviewDenied } from './article-service_wSq4JvYO.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult } from './http_CjqZM27R.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const articles = await listReviewQueue(database(), account);
    const edits = await listEditQueue(database(), account.id, account.role);
    return jsonResult(200, { articles, edits });
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: "Очередь модерации недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
