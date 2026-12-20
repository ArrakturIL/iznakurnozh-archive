import { l as listManageableUsers, R as RoleChangeDenied } from './role-service_Bz8DDHBO.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult } from './http_CjqZM27R.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const users = await listManageableUsers(database(), account);
    return jsonResult(200, { users });
  } catch (error) {
    if (error instanceof RoleChangeDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: "Список пользователей недоступен." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
