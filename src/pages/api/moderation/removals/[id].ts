import {purgeArticleMediaCache} from '../../../../server/media-cache';
import type { APIRoute } from 'astro';
import {requireAccount} from '../../../../server/require-account';
import {database} from '../../../../server/db';
import {resolveRemoval,RemovalConflictError,RemovalDeniedError,RemovalValidationError} from '../../../../server/removal-service';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';
export const prerender=false;
export const POST:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request)) return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);
  if(account instanceof Response) return account;
  if(!params.id || !/^[a-f0-9-]{36}$/i.test(params.id))
    return jsonResult(404,{error:'Заявление не найдено.'});
  const body=await readJsonObject(request,4096);
  if(!body || (body.decision!=='hide' && body.decision!=='reject') || typeof body.explanation!=='string')
    return jsonResult(400,{error:'Неверное решение.'});
  try{
    const target=await resolveRemoval(database(),account.id,params.id,body.decision,body.explanation);
    if(target)await purgeArticleMediaCache(target);
    return jsonResult(200,{processed:true});
  }catch(error){
    if(error instanceof RemovalDeniedError)return jsonResult(403,{error:error.message});
    if(error instanceof RemovalConflictError)return jsonResult(409,{error:error.message});
    if(error instanceof RemovalValidationError)return jsonResult(400,{error:error.message});
    return jsonResult(503,{error:'Не удалось обработать заявление.'});
  }
};
