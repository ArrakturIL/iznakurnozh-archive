import type { APIRoute } from 'astro';
import { database } from '../../../../server/db';
import { revealPublicEmail } from '../../../../server/profile-service';
import { guardPublicWrite, throttledResponse } from '../../../../server/rate-limit';
import { jsonResult } from '../../../../server/http';
export const prerender = false;
export const GET: APIRoute = async ({ params, clientAddress }) => {
  const slug=params.slug??'';
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return jsonResult(404,{error:'Почта недоступна.'});
  try {
    const rate=await guardPublicWrite(database(),'profile-email',clientAddress);
    if (!rate.allowed) return throttledResponse(rate.retryAfter);
    const email=await revealPublicEmail(database(),slug);
    return email?jsonResult(200,{email}):jsonResult(404,{error:'Почта недоступна.'});
  } catch { return jsonResult(503,{error:'Проверка временно недоступна.'}); }
};
