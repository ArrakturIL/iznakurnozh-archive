import { c as changeUserRole, R as RoleChangeDenied, a as RoleChangeConflict } from './role-service_Bz8DDHBO.mjs';
import { i as isRole } from './roles_azbgTM0X.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, r as readJsonObject } from './http_CjqZM27R.mjs';

const prerender = false;
const PATCH = async ({ request, params }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  if (!params.id || !/^[a-f0-9-]{36}$/i.test(params.id)) return jsonResult(404, { error: "Пользователь не найден." });
  const body = await readJsonObject(request, 1024);
  if (!body || !isRole(body.expectedRole) || !isRole(body.nextRole))
    return jsonResult(400, { error: "Неверные параметры роли." });
  try {
    const role = await changeUserRole(database(), account.id, params.id, body.expectedRole, body.nextRole);
    return jsonResult(200, { id: params.id, role });
  } catch (error) {
    if (error instanceof RoleChangeDenied) return jsonResult(403, { error: error.message });
    if (error instanceof RoleChangeConflict) return jsonResult(409, { error: error.message });
    return jsonResult(503, { error: "Изменение роли недоступно." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  PATCH,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
