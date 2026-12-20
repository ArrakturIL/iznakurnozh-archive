import { d as database } from './db_Cz0qkRGU.mjs';
import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { j as jsonResult } from './http_CjqZM27R.mjs';
import { a as loadStaffOverview, S as StaffAccessDenied } from './staff-dashboard_CepN_L6J.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    return jsonResult(200, { overview: await loadStaffOverview(database(), account.id) });
  } catch (error) {
    if (error instanceof StaffAccessDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: "Сводка временно недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
