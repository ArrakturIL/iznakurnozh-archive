import { i as submitArticle, A as ArticleValidationError, D as DraftNotEditableError } from './article-service_wSq4JvYO.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id))
    return jsonResult(404, { error: "Публикация не найдена." });
  const input = await readJsonObject(request, 1024);
  if (!input) return jsonResult(400, { error: "Неверный формат запроса." });
  try {
    const article = await submitArticle(database(), account.id, params.id, input.version);
    return jsonResult(200, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    if (error instanceof DraftNotEditableError) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: "Не удалось отправить статью." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
