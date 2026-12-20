import { d as database } from './db_Cz0qkRGU.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { d as deleteMedia, M as MediaError, u as updateMedia } from './article-service_wSq4JvYO.mjs';

const prerender = false;
const valid = (id) => typeof id === "string" && /^[a-f0-9-]{36}$/i.test(id);
const PATCH = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!valid(params.id) || !valid(params.mediaId)) return jsonResult(404, { error: "Иллюстрация не найдена." });
  const input = await readJsonObject(request, 8192);
  if (!input) return jsonResult(400, { error: "Неверное описание." });
  try {
    return jsonResult(200, { item: await updateMedia(database(), account.id, params.id, params.mediaId, input.alt, input.caption, request.headers.get("X-Article-Edit") ?? void 0) });
  } catch (e) {
    return e instanceof MediaError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось сохранить описание." });
  }
};
const DELETE = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!valid(params.id) || !valid(params.mediaId)) return jsonResult(404, { error: "Иллюстрация не найдена." });
  try {
    await deleteMedia(database(), account.id, params.id, params.mediaId, request.headers.get("X-Article-Edit") ?? void 0);
    return jsonResult(200, { ok: true });
  } catch (e) {
    return e instanceof MediaError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось удалить иллюстрацию." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  DELETE,
  PATCH,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
