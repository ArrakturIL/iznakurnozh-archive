import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { g as getOwnProfile, v as validateProfile, s as saveProfile, P as ProfileValidationError, b as ProfileConflict, a as ProfileDenied } from './profile-service_Bc54TGi5.mjs';
import { c as consumeRateLimit, h as hashedRateSubject, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    const profile = await getOwnProfile(database(), account.id);
    return profile ? jsonResult(200, { profile }) : jsonResult(404, { error: "Аккаунт не найден." });
  } catch {
    return jsonResult(503, { error: "Профиль временно недоступен." });
  }
};
const PUT = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request, 8192);
  if (!input) return jsonResult(400, { error: "Неверный формат профиля." });
  try {
    const parsed = validateProfile(input);
    const secret = process.env.ABUSE_HASH_KEY;
    const rate = await consumeRateLimit(database(), "profile-update", hashedRateSubject(secret, "user:" + account.id));
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const profile = await saveProfile(database(), account.id, parsed);
    return jsonResult(200, { profile });
  } catch (error) {
    if (error instanceof ProfileValidationError) return jsonResult(400, { error: error.message, field: error.field });
    if (error instanceof ProfileConflict) return jsonResult(409, { error: error.message });
    if (error instanceof ProfileDenied) return jsonResult(403, { error: error.message });
    return jsonResult(503, { error: "Не удалось сохранить профиль." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  PUT,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
