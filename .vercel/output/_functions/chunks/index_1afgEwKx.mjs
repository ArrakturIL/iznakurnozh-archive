import { d as database } from './db_Cz0qkRGU.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { j as jsonResult, v as validWriteOrigin } from './http_CjqZM27R.mjs';
import { a as readArticleCase, b as requireOwnEdit, E as EditConflict, l as listEditMedia, e as listPublishedMedia, f as listArticleMedia, g as requireEditableMedia, h as uploadMedia, r as readMediaBody, M as MediaError } from './article-service_wSq4JvYO.mjs';
import { c as consumeRateLimit, h as hashedRateSubject, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';

const prerender = false;
const idValid = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
const GET = async ({ request, params }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!idValid(params.id)) return jsonResult(404, { error: "Материал не найден." });
  try {
    const article = await readArticleCase(database(), account.id, params.id);
    if (!article) return jsonResult(404, { error: "Материал не найден." });
    const editId = request.headers.get("X-Article-Edit");
    if (editId) {
      const e = await requireOwnEdit(database(), account.id, params.id, false);
      if (e.editId !== editId) throw new EditConflict();
      return jsonResult(200, { items: await listEditMedia(database(), editId) });
    }
    return jsonResult(200, { items: await (["published", "hidden", "removed"].includes(article.status) ? listPublishedMedia : listArticleMedia)(database(), params.id) });
  } catch (e) {
    return e instanceof EditConflict ? jsonResult(409, { error: e.message }) : jsonResult(503, { error: "Иллюстрации временно недоступны." });
  }
};
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!idValid(params.id)) return jsonResult(404, { error: "Материал не найден." });
  try {
    const db = database(), editId = request.headers.get("X-Article-Edit") ?? void 0;
    await requireEditableMedia(db, account.id, params.id, editId);
    const limit = await consumeRateLimit(db, "media-upload", hashedRateSubject(process.env.ABUSE_HASH_KEY, "user:" + account.id));
    if (!limit.allowed) return throttledResponse(limit.retryAfter);
    const result = await uploadMedia(db, account.id, params.id, await readMediaBody(request), editId);
    return jsonResult(result.duplicate ? 200 : 201, result);
  } catch (error) {
    return error instanceof MediaError ? jsonResult(error.status, { error: error.message }) : jsonResult(503, { error: "Не удалось загрузить иллюстрацию." });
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
