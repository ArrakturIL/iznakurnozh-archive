import { d as database } from './db_Cz0qkRGU.mjs';
import { r as revealPublicEmail } from './profile-service_Bc54TGi5.mjs';
import { g as guardPublicWrite, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';
import { j as jsonResult } from './http_CjqZM27R.mjs';

const prerender = false;
const GET = async ({ params, clientAddress }) => {
  const slug = params.slug ?? "";
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return jsonResult(404, { error: "Почта недоступна." });
  try {
    const rate = await guardPublicWrite(database(), "profile-email", clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const email = await revealPublicEmail(database(), slug);
    return email ? jsonResult(200, { email }) : jsonResult(404, { error: "Почта недоступна." });
  } catch {
    return jsonResult(503, { error: "Проверка временно недоступна." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
