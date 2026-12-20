import { p as purgeArticleMediaCache } from './media-cache_1O_LzShy.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { r as resolveRemoval, R as RemovalDeniedError, a as RemovalConflictError, b as RemovalValidationError } from './removal-service_B2t8TF3Z.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id))
    return jsonResult(404, { error: "Заявление не найдено." });
  const body = await readJsonObject(request, 4096);
  if (!body || body.decision !== "hide" && body.decision !== "reject" || typeof body.explanation !== "string")
    return jsonResult(400, { error: "Неверное решение." });
  try {
    const target = await resolveRemoval(database(), account.id, params.id, body.decision, body.explanation);
    if (target) await purgeArticleMediaCache(target);
    return jsonResult(200, { processed: true });
  } catch (error) {
    if (error instanceof RemovalDeniedError) return jsonResult(403, { error: error.message });
    if (error instanceof RemovalConflictError) return jsonResult(409, { error: error.message });
    if (error instanceof RemovalValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: "Не удалось обработать заявление." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
