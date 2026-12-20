import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, s as sessionCookieValue } from './http_CjqZM27R.mjs';

const prerender = false;
const GET = async ({ request }) => {
  if (!authEnabled()) return jsonResult(503, { error: "Аккаунты пока недоступны." });
  try {
    const account = await getActiveAccount(database(), sessionCookieValue(request));
    if (!account) return jsonResult(401, { error: "Необходимо войти." });
    return jsonResult(200, { account });
  } catch {
    return jsonResult(503, { error: "Проверка сессии временно недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
