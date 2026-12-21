import type { APIRoute } from 'astro';
import { requireAccount } from '../../../server/require-account';
import { database } from '../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../server/http';
import { ClaimError, decideClaim, facebookProfileShareRequest, getClaimsOverview, setFacebookLink } from '../../../server/facebook-authors';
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
    const db=database();
    const subject=hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id);
    const rate=await consumeRateLimit(db,'author-claim',subject);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    if(facebookProfileShareRequest(input.facebookUrl)){
      const cap=await consumeRateLimit(db,'facebook-profile-share',subject);
      if(!cap.allowed)return throttledResponse(cap.retryAfter);
    }
    const overview = 'facebookUrl' in input
      ? await setFacebookLink(db,account.id,input.facebookUrl)
      : await decideClaim(db,account.id,input.articleId,input.decision);
    return jsonResult(200,{overview});
  } catch (error) {
    if (error instanceof ClaimError) return jsonResult(error.status,{error:error.message,field:error.field});
    return jsonResult(503,{error:'Не удалось сохранить. Попробуй ещё раз.'});
  }
};
