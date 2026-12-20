import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { c as removalIntakeEnabled, R as RemovalDeniedError } from './removal-service_B2t8TF3Z.mjs';
import { l as lookupRemoval } from './removal-appeals_Cfi7ftqM.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!removalIntakeEnabled()) return jsonResult(503, { error: "Раздел временно недоступен." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const data = await readJsonObject(request, 4096);
  if (!data || typeof data.requestId !== "string" || typeof data.claimCode !== "string") return jsonResult(400, { error: "Проверь номер и код." });
  try {
    const rate = await guardPublicWrite(database(), "removal-lookup", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const result = await lookupRemoval(database(), data.requestId, data.claimCode);
    return jsonResult(200, { case: result });
  } catch (err) {
    if (err instanceof RemovalDeniedError) return jsonResult(404, { error: "Заявление не найдено или код неверный." });
    return jsonResult(503, { error: "Проверка пока недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
   __proto__: null,
   POST,
   prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
