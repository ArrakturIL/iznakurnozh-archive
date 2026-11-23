import type { APIRoute } from 'astro';
import { database } from '../../server/db';
import { jsonResult,readJsonObject,validWriteOrigin } from '../../server/http';
import { removalIntakeEnabled,requestRemoval,RemovalValidationError,type RemovalInput } from '../../server/removal-service';

export const prerender = false;
export const POST: APIRoute = async ({request}) => {
  if (!removalIntakeEnabled()) return jsonResult(503,{error:'Приём заявлений пока недоступен.'});
  if (!validWriteOrigin(request)) return jsonResult(403,{error:'Запрос отклонён.'});
  const body=await readJsonObject(request,8000);
  if (!body) return jsonResult(400,{error:'Неверный формат заявления.'});
  if (body.website && typeof body.website==='string' && body.website.trim())
    return jsonResult(202,{accepted:true});
  try {
    await requestRemoval(database(),body as unknown as RemovalInput,new URL(request.url).origin);
    return jsonResult(202,{accepted:true});
  } catch(error) {
    if (error instanceof RemovalValidationError) return jsonResult(400,{error:error.message});
    return jsonResult(503,{error:'Заявление временно не принимается. Попробуйте позже.'});
  }
};
