import { d as database } from './db_Cz0qkRGU.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { o as openEdit, w as withdrawArticle, s as saveEdit, c as changeEditStatus, E as EditConflict, A as ArticleValidationError } from './article-service_wSq4JvYO.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const id = params.id;
  if (!id || !/^[a-f0-9-]{36}$/i.test(id)) return jsonResult(404, { error: "Материал не найден." });
  const data = await readJsonObject(request, 3e5);
  if (!data) return jsonResult(400, { error: "Неверные данные." });
  try {
    const db = database();
    if (data.action === "open") return jsonResult(200, { article: await openEdit(db, account.id, id) });
    if (typeof data.version !== "number" || !Number.isSafeInteger(data.version) || data.version < 1) return jsonResult(400, { error: "Неверная версия." });
    if (data.action === "withdrawArticle") {
      await withdrawArticle(db, account.id, id, data.version);
      return jsonResult(200, { ok: true });
    }
    if (typeof data.editId !== "string") return jsonResult(400, { error: "Не указана правка." });
    if (data.action === "save") return jsonResult(200, { article: await saveEdit(db, account.id, id, data.version, data, data.editId) });
    if (data.action === "submit" || data.action === "withdraw" || data.action === "discard") return jsonResult(200, { article: await changeEditStatus(db, account.id, id, data.version, data.action, data.editId) });
    return jsonResult(400, { error: "Неверное действие." });
  } catch (e) {
    if (e instanceof EditConflict) return jsonResult(409, { error: e.message });
    if (e instanceof ArticleValidationError) return jsonResult(400, { error: e.message });
    return jsonResult(503, { error: "Действие с правкой временно недоступно." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
