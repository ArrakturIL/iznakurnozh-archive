import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { m as moderateProfile, P as ProfileValidationError, a as ProfileDenied, b as ProfileConflict } from './profile-service_Bc54TGi5.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.userId || !/^[a-f0-9-]{36}$/i.test(params.userId)) return jsonResult(404, { error: "Профиль не найден." });
  const body = await readJsonObject(request, 1400);
  if (!body || body.reason !== void 0 && typeof body.reason !== "string") return jsonResult(400, { error: "Неверный формат." });
  try {
    await moderateProfile(database(), account.id, params.userId ?? "", "restore", String(body.reason ?? ""));
    return jsonResult(200, { hidden: false });
  } catch (error) {
    if (error instanceof ProfileValidationError) return jsonResult(400, { error: error.message });
    if (error instanceof ProfileDenied) return jsonResult(403, { error: error.message });
    if (error instanceof ProfileConflict) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: "Не удалось восстановить профиль." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
