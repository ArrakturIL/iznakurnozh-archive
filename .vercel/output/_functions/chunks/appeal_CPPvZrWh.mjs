import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { c as removalIntakeEnabled, R as RemovalDeniedError, a as RemovalConflictError, b as RemovalValidationError } from './removal-service_B2t8TF3Z.mjs';
import { a as appealRemoval } from './removal-appeals_Cfi7ftqM.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!removalIntakeEnabled()) return jsonResult(503, { error: "Раздел временно недоступен." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const data = await readJsonObject(request, 8192);
  if (!data || typeof data.requestId !== "string" || typeof data.claimCode !== "string") return jsonResult(400, { error: "Проверь номер и код." });
  try {
    const rate = await guardPublicWrite(database(), "removal-appeal", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    await appealRemoval(database(), data.requestId, data.claimCode, data.explanation, data.evidenceUrl);
    return jsonResult(202, { accepted: true });
  } catch (err) {
    if (err instanceof RemovalDeniedError) return jsonResult(404, { error: "Заявление не найдено или код неверный." });
    if (err instanceof RemovalConflictError) return jsonResult(409, { error: "Нельзя повторно обжаловать это решение. При новых обстоятельствах подай новое заявление." });
    if (err instanceof RemovalValidationError) return jsonResult(400, { error: err.message });
    return jsonResult(503, { error: "Отправка пока недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
   __proto__: null,
   POST,
   prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
