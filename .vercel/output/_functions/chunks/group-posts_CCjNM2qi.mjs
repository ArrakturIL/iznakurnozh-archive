import { r as requireAccount } from './require-account_ejI1HEJ_.mjs';
import { d as database } from './db_Cz0qkRGU.mjs';
import { j as jsonResult, v as validWriteOrigin, r as readJsonObject } from './http_CjqZM27R.mjs';
import { g as getClaimsOverview, s as setFacebookLink, d as decideClaim, C as ClaimError } from './facebook-authors_Dkxba069.mjs';
import { c as consumeRateLimit, h as hashedRateSubject, t as throttledResponse } from './rate-limit_BZRcBaRa.mjs';

const prerender = false;
const GET = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try {
    return jsonResult(200, { overview: await getClaimsOverview(database(), account.id) });
  } catch {
    return jsonResult(503, { error: "Список временно недоступен." });
  }
};
const POST = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403, { error: "Запрос отклонён." });
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request, 2048);
  if (!input) return jsonResult(400, { error: "Неверный формат запроса." });
  try {
    const rate = await consumeRateLimit(database(), "author-claim", hashedRateSubject(process.env.ABUSE_HASH_KEY, "user:" + account.id));
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const overview = "facebookUrl" in input ? await setFacebookLink(database(), account.id, input.facebookUrl) : await decideClaim(database(), account.id, input.articleId, input.decision);
    return jsonResult(200, { overview });
  } catch (error) {
    if (error instanceof ClaimError) return jsonResult(error.status, { error: error.message, field: error.field });
    return jsonResult(503, { error: "Не удалось сохранить. Попробуй ещё раз." });
  }
};

const _page = /*#__PURE__*/Object.freeze(/*#__PURE__*/Object.defineProperty({
  __proto__: null,
  GET,
  POST,
  prerender
}, Symbol.toStringTag, { value: 'Module' }));

const page = () => _page;

export { page };
