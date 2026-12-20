import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';
import { m as markContactRead, d as deleteContactMessage, C as ContactError } from './contact-service_DXPufZ8O.mjs';

const prerender = false;
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const data = await readJsonObject(request, 2e3);
  if (!data) return jsonResult(400, { error: "Неверные данные." });
  try {
    if (data.action === "read") await markContactRead(database(), account.id, data.id);
    else if (data.action === "delete") await deleteContactMessage(database(), account.id, data.id);
    else return jsonResult(400, { error: "Неизвестное действие." });
    return jsonResult(200, { ok: true });
  } catch (e) {
    return e instanceof ContactError ? jsonResult(e.status, { error: e.message }) : jsonResult(503, { error: "Не удалось сохранить. Повтори позже." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
