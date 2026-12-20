import { r as revokeSession, c as clearSessionCookie } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { v as validWriteOrigin, j as jsonResult, s as sessionCookieValue } from './http_CjqZM27R.mjs';

const prerender = false;
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  if (!authEnabled()) return jsonResult(503, { error: "Аккаунты пока недоступны." });
  try {
    await revokeSession(database(), sessionCookieValue(request));
    return jsonResult(200, { signedOut: true }, [clearSessionCookie()]);
  } catch {
    return jsonResult(503, { error: "Не удалось завершить сеанс." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
