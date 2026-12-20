import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { a as authEnabled, d as database } from './db_Cz0qkRGU.mjs';
import { g as getActiveAccount } from './account-service_DBtEK4io.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject, s as sessionCookieValue } from './http_CjqZM27R.mjs';
import { s as sendContactMessage, C as ContactError } from './contact-service_DXPufZ8O.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!authEnabled()) return jsonResult(503, { error: "Форма пока не подключена. Попробуйте позже." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const body = await readJsonObject(request, 24e3);
  if (!body) return jsonResult(400, { error: "Неверный формат сообщения." });
  if (typeof body.website === "string" && body.website.trim()) return jsonResult(202, { accepted: true });
  try {
    const rate = await guardPublicWrite(database(), "contact-intake", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
  } catch {
    return jsonResult(503, { error: "Защита от частых запросов временно недоступна." });
  }
  try {
    let userId = null;
    try {
      userId = (await getActiveAccount(database(), sessionCookieValue(request)))?.id ?? null;
    } catch {
      userId = null;
    }
    await sendContactMessage(database(), body, userId);
    return jsonResult(202, { accepted: true });
  } catch (e) {
    if (e instanceof ContactError) return jsonResult(e.status, { error: e.message, field: e.field });
    return jsonResult(503, { error: "Сообщение временно не принимается. Попробуйте позже." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
