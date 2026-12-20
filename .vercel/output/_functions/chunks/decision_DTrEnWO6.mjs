import { t as reviewEdit, x as reviewArticle, R as ReviewDenied, y as ReviewConflict, z as ReviewValidationError, A as ArticleValidationError } from './article-service_wSq4JvYO.mjs';
import { p as purgeArticleMediaCache } from './media-cache_1O_LzShy.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';

const prerender = false;
const actions = ["take", "changes_requested", "rejected", "approved", "hidden"];
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id)) return jsonResult(404, { error: "Статья не найдена." });
  const body = await readJsonObject(request, 4096);
  if (!body || typeof body.action !== "string" || !actions.includes(body.action) || typeof body.version !== "number" || typeof body.reason !== "string")
    return jsonResult(400, { error: "Неверные параметры решения." });
  try {
    if (body.edit === true) {
      const result2 = await reviewEdit(database(), account.id, params.id, body.version, body.action, body.reason, body.rightsConfirmed === true);
      if (body.action === "approved") await purgeArticleMediaCache(result2.articleId);
      return jsonResult(200, { article: result2 });
    }
    const result = await reviewArticle(database(), account.id, params.id, body.version, body.action, body.reason, body.rightsConfirmed === true);
    if (body.action === "hidden") await purgeArticleMediaCache(params.id);
    return jsonResult(200, { article: result });
  } catch (error) {
    if (error instanceof ReviewDenied) return jsonResult(403, { error: error.message });
    if (error instanceof ReviewConflict) return jsonResult(409, { error: error.message });
    if (error instanceof ReviewValidationError || error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: "Решение временно недоступно." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
