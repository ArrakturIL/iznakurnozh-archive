import type {APIRoute} from 'astro';
import {requireAccount} from '../../../../server/require-account';
import {database} from '../../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';
import {decideRemovalAppeal} from '../../../../server/removal-appeals';
import {RemovalDeniedError,RemovalConflictError,RemovalValidationError} from '../../../../server/removal-service';
export const prerender=false;
export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!params.id||!/^[-a-f0-9]{36}$/i.test(params.id))return jsonResult(404,{error:'Обращение не найдено.'});
 const data=await readJsonObject(request,8192);
 if(!data||(data.decision!=='upheld'&&data.decision!=='denied'))return jsonResult(400,{error:'Неверное решение.'});
 try{
   await decideRemovalAppeal(database(),account.id,params.id,data.decision,data.response);
   return jsonResult(200,{ok:true});
 }catch(err){
   if(err instanceof RemovalDeniedError)return jsonResult(403,{error:err.message});
   if(err instanceof RemovalConflictError)return jsonResult(409,{error:err.message});
   if(err instanceof RemovalValidationError)return jsonResult(400,{error:err.message});
   return jsonResult(503,{error:'Решение временно недоступно.'});
 }
};