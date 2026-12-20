import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { v as validateRegistration, R as RegistrationValidationError, b as registerAccount, a as serializeSessionCookie, S as SESSION_LIFETIME_SECONDS, D as DuplicateAccountError } from './account-service_DBtEK4io.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!authEnabled()) return jsonResult(503, { error: "Регистрация пока недоступна." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const body = await readJsonObject(request);
  if (!body) return jsonResult(400, { error: "Неверный формат запроса." });
  let input;
  try {
    input = validateRegistration({
      username: body.username,
      email: body.email,
      password: body.password,
      passwordConfirm: body.passwordConfirm
    });
  } catch (error) {
    if (error instanceof RegistrationValidationError)
      return jsonResult(400, { error: error.message, field: error.field });
    return jsonResult(503, { error: "Регистрация временно недоступна." });
  }
  try {
    const rate = await guardPublicWrite(database(), "auth-register", clientAddress);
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
    const result = await registerAccount(database(), { ...input, passwordConfirm: input.password });
    return jsonResult(201, { account: result.account }, [
      serializeSessionCookie(result.token, SESSION_LIFETIME_SECONDS)
    ]);
  } catch (error) {
    if (error instanceof RegistrationValidationError)
      return jsonResult(400, { error: error.message, field: error.field });
    if (error instanceof DuplicateAccountError)
      return jsonResult(409, { error: "Логин или адрес почты уже используется." });
    return jsonResult(503, { error: "Регистрация временно недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
