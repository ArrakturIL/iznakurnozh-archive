import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { d as decideAppeal, b as AppealDenied, a as AppealConflict, A as AppealValidation } from './appeal-service_zCqnOEZ8.mjs';

const prerender = false;
const POST = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[-a-f0-9]{36}$/i.test(params.id)) return jsonResult(404, { error: "Объект не найден." });
  const data = await readJsonObject(request, 8192);
  if (!data) return jsonResult(400, { error: "Неверный формат запроса." });
  try {
    if (data.decision !== "upheld" && data.decision !== "denied") return jsonResult(400, { error: "Неверное решение." });
    await decideAppeal(database(), account.id, params.id, data.decision, data.response, data.rightsConfirmed === true);
    return jsonResult(200, { ok: true });
  } catch (err) {
    if (err instanceof AppealDenied) return jsonResult(403, { error: err.message });
    if (err instanceof AppealConflict) return jsonResult(409, { error: err.message });
    if (err instanceof AppealValidation) return jsonResult(400, { error: err.message });
    return jsonResult(503, { error: "Не удалось сохранить решение." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
