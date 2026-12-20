import { j as getOwnArticle, k as updateDraft, A as ArticleValidationError, D as DraftNotEditableError } from './article-service_wSq4JvYO.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';

const prerender = false;
const isId = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
const GET = async ({ request, params }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!isId(params.id)) return jsonResult(404, { error: "Публикация не найдена." });
  try {
    const article = await getOwnArticle(database(), account.id, params.id);
    return article ? jsonResult(200, { article }) : jsonResult(404, { error: "Публикация не найдена." });
  } catch {
    return jsonResult(503, { error: "Публикация временно недоступна." });
  }
};
const PATCH = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!isId(params.id)) return jsonResult(404, { error: "Публикация не найдена." });
  const input = await readJsonObject(request, 3e5);
  if (!input) return jsonResult(400, { error: "Неверный формат черновика." });
  try {
    const article = await updateDraft(database(), account.id, params.id, input.version, input);
    return jsonResult(200, { article });
  } catch (error) {
    if (error instanceof ArticleValidationError) return jsonResult(400, { error: error.message });
    if (error instanceof DraftNotEditableError) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: "Не удалось изменить черновик." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  PATCH,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
