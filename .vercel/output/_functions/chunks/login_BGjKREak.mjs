import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { s as signIn, a as serializeSessionCookie, S as SESSION_LIFETIME_SECONDS } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!authEnabled()) return jsonResult(503, { error: "Вход пока недоступен." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const body = await readJsonObject(request);
  if (!body || typeof body.username !== "string" || typeof body.password !== "string")
    return jsonResult(400, { error: "Неверный формат запроса." });
  try {
    const rate = await guardPublicWrite(database(), "auth-login", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
  } catch (error) {
    const code = error?.code;
    console.error("[auth-rate-limit]", {
      errorType: error instanceof Error ? error.name : "UnknownError",
      code: typeof code === "string" && /^[A-Z0-9_]{2,60}$/.test(code) ? code : void 0,
      clientAddressValid: typeof clientAddress === "string"
    });
    return jsonResult(503, { error: "Защита от частых запросов временно недоступна." });
  }
  try {
    const result = await signIn(database(), body.username, body.password);
    if (!result) return jsonResult(401, { error: "Неверный логин или пароль." });
    return jsonResult(200, { account: result.account }, [
      serializeSessionCookie(result.token, SESSION_LIFETIME_SECONDS)
    ]);
  } catch {
    return jsonResult(503, { error: "Вход временно недоступен." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
