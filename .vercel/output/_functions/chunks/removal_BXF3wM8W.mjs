import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { c as removalIntakeEnabled, d as createRemovalClaimCode, e as requestRemoval, b as RemovalValidationError } from './removal-service_B2t8TF3Z.mjs';

const prerender = false;
const POST = async ({ request, clientAddress }) => {
  if (!removalIntakeEnabled()) return jsonResult(503, { error: "Приём заявлений пока недоступен." });
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const body = await readJsonObject(request, 8e3);
  if (!body) return jsonResult(400, { error: "Неверный формат заявления." });
  if (body.website && typeof body.website === "string" && body.website.trim())
    return jsonResult(202, { accepted: true });
  try {
    const rate = await guardPublicWrite(database(), "removal-intake", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
  } catch {
    return jsonResult(503, { error: "Защита от частых запросов временно недоступна." });
  }
  try {
    const claimCode = createRemovalClaimCode();
    const id = await requestRemoval(database(), body, new URL(request.url).origin, claimCode);
    return jsonResult(202, { accepted: true, id, claimCode });
  } catch (error) {
    if (error instanceof RemovalValidationError) return jsonResult(400, { error: error.message });
    return jsonResult(503, { error: "Заявление временно не принимается. Попробуйте позже." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
