import type { APIRoute } from 'astro';
import { requireAccount } from '../../../server/require-account';
import { database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';
import { ClaimError, decideClaim, getClaimsOverview, setFacebookLink } from '../../../server/facebook-authors';
import { consumeRateLimit, hashedRateSubject, throttledResponse } from '../../../server/rate-limit';

export const prerender = false;
/** Posts from the group that match the member's Facebook profile link, and the member's answers to them. */
export const GET: APIRoute = async ({ request }) => {
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  try { return jsonResult(200,{overview:await getClaimsOverview(database(),account.id)}); }
  catch { return jsonResult(503,{error:'Список временно недоступен.'}); }
};
/** {facebookUrl} saves or clears the link; {articleId, decision:'mine'|'not_mine'} answers for one post. */
export const POST: APIRoute = async ({ request }) => {
  if (!validWriteOrigin(request)) return jsonResult(403,{error:'Запрос отклонён.'});
  const account = await requireAccount(request);
  if (account instanceof Response) return account;
  const input = await readJsonObject(request,2048);
  if (!input) return jsonResult(400,{error:'Неверный формат запроса.'});
  try {
    const rate = await consumeRateLimit(database(),'author-claim',hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id));
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const overview = 'facebookUrl' in input
      ? await setFacebookLink(database(),account.id,input.facebookUrl)
      : await decideClaim(database(),account.id,input.articleId,input.decision);
    return jsonResult(200,{overview});
  } catch (error) {
    if (error instanceof ClaimError) return jsonResult(error.status,{error:error.message,field:error.field});
    return jsonResult(503,{error:'Не удалось сохранить. Попробуй ещё раз.'});
  }
};
