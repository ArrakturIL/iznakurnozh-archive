import {purgeArticleMediaCache} from '../../../../../server/media-cache';
import type {APIRoute} from 'astro';
import {requireAccount} from '../../../../../server/require-account';
import {database} from '../../../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../../server/http';
import {AppealDenied,AppealConflict,AppealValidation} from '../../../../../server/appeal-service';
import {permanentlyDeleteArticle} from '../../../../../server/permanent-delete';
export const prerender=false;
export const POST:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!params.id||!/^[-a-f0-9]{36}$/i.test(params.id))return jsonResult(404,{error:'Объект не найден.'});
  const data=await readJsonObject(request,8192);
  if(!data)return jsonResult(400,{error:'Неверный формат запроса.'});
  if(typeof data.version!=='number')return jsonResult(400,{error:'Неверная версия материала.'});
  try{
    await permanentlyDeleteArticle(database(),account.id,params.id,data.version,data.confirmation,data.reason);
    await purgeArticleMediaCache(params.id);
    return jsonResult(200,{ok:true});
  }catch(err){
    if(err instanceof AppealDenied)return jsonResult(403,{error:err.message});
    if(err instanceof AppealConflict)return jsonResult(409,{error:err.message});
    if(err instanceof AppealValidation)return jsonResult(400,{error:err.message});
    return jsonResult(503,{error:'Не удалось сохранить решение.'});
  }
};