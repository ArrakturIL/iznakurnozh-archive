import type { APIRoute } from 'astro';
import {changeUserStatus,RoleChangeConflict,RoleChangeDenied} from '../../../../../server/role-service';
import {database} from '../../../../../server/db';
import {requireAccount} from '../../../../../server/require-account';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../../server/http';
export const prerender=false;
export const PATCH:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);
  if(account instanceof Response)return account;
  if(!params.id || !/^[a-f0-9-]{36}$/i.test(params.id))
    return jsonResult(404,{error:'Пользователь не найден.'});
  const body=await readJsonObject(request,1024);
  if(!body || (body.expectedStatus!=='active' && body.expectedStatus!=='suspended') ||
      (body.nextStatus!=='active' && body.nextStatus!=='suspended'))
    return jsonResult(400,{error:'Недопустимый статус учётной записи.'});
  try{
    const status=await changeUserStatus(database(),account.id,params.id,body.expectedStatus,body.nextStatus);
    return jsonResult(200,{id:params.id,status});
  }catch(error){
    if(error instanceof RoleChangeDenied)return jsonResult(403,{error:error.message});
    if(error instanceof RoleChangeConflict)return jsonResult(409,{error:error.message});
    return jsonResult(503,{error:'Состояние пользователя не изменено.'});
  }
};
