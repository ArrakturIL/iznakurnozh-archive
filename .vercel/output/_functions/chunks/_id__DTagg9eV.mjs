import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult } from './http_CjqZM27R.mjs';
import { c as can } from './roles_azbgTM0X.mjs';
import { b as attachImportImage, I as ImportError } from './article-import_Wv8N5s3D.mjs';
import { r as readMediaBody, M as MediaError } from './article-service_wSq4JvYO.mjs';
import { c as consumeRateLimit, h as hashedRateSubject, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!can(account.role, "article:import")) return jsonResult(403, { error: "Недостаточно прав." });
  if (typeof params.id !== "string" || !/^[a-f0-9-]{36}$/i.test(params.id)) return jsonResult(404, { error: "Материал не найден." });
  let caption = "";
  try {
    caption = decodeURIComponent(request.headers.get("X-Media-Caption") ?? "");
  } catch {
    return jsonResult(400, { error: "Неверная подпись." });
  }
  try {
    const db = database();
    const limit = await consumeRateLimit(db, "import-media", hashedRateSubject(process.env.ABUSE_HASH_KEY, "user:" + account.id));
    if (!limit.allowed) return throttledResponse(limit.retryAfter);
    const result = await attachImportImage(db, account.id, params.id, await readMediaBody(request), caption);
    return jsonResult(result.duplicate ? 200 : 201, result);
  } catch (e) {
    return e instanceof MediaError || e instanceof ImportError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось загрузить фото." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
