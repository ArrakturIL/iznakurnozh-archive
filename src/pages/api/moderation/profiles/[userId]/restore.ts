import type { APIRoute } from 'astro';
import { requireAccount } from '../../../../../server/require-account';
import { database } from '../../../../../server/db';
import { jsonResult, readJsonObject, validWriteOrigin } from '../../../../../server/http';
import { moderateProfile, ProfileConflict, ProfileDenied } from '../../../../../server/profile-service';
import { ProfileValidationError } from '../../../../../server/profile-validation';
export const prerender=false;
export const POST: APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);
  if(account instanceof Response)return account;
  if(!params.userId || !/^[a-f0-9-]{36}$/i.test(params.userId))return jsonResult(404,{error:'Профиль не найден.'});
  const body=await readJsonObject(request,1400);
  if(!body || (body.reason!==undefined && typeof body.reason!=='string'))return jsonResult(400,{error:'Неверный формат.'});
  try {
    await moderateProfile(database(),account.id,params.userId??'','restore',String(body.reason??''));
    return jsonResult(200,{hidden:false});
  } catch(error) {
    if(error instanceof ProfileValidationError)return jsonResult(400,{error:error.message});
    if(error instanceof ProfileDenied)return jsonResult(403,{error:error.message});
    if(error instanceof ProfileConflict)return jsonResult(409,{error:error.message});
    return jsonResult(503,{error:'Не удалось восстановить профиль.'});
  }
};
