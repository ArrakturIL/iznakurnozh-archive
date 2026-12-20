import { m as listOwnArticles, n as createDraft, A as ArticleValidationError } from './article-service_wSq4JvYO.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const articles = await listOwnArticles(database(), account.id);
    return jsonResult(200, { articles });
  } catch {
    return jsonResult(503, { error: "Черновики временно недоступны." });
  }
};
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request, 3e5);
  if (!input) return jsonResult(400, { error: "Неверный формат черновика." });
  try {
    const article = await createDraft(database(), account.id, input);
    return jsonResult(201, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: "Не удалось сохранить черновик." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
