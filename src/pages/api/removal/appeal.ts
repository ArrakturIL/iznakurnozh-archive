import type {APIRoute} from 'astro';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {guardPublicWrite,throttledResponse} from '../../../server/rate-limit';
import {removalIntakeEnabled,RemovalDeniedError,RemovalConflictError,RemovalValidationError} from '../../../server/removal-service';
import {appealRemoval} from '../../../server/removal-appeals';
export const prerender=false;
export const POST:APIRoute=async({request,clientAddress})=>{
 if(!removalIntakeEnabled())return jsonResult(503,{error:'Раздел временно недоступен.'});
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const data=await readJsonObject(request,8192);
 if(!data||typeof data.requestId!=='string'||typeof data.claimCode!=='string')return jsonResult(400,{error:'Проверьте номер и код.'});
 try{
   const rate=await guardPublicWrite(database(),'removal-appeal',clientAddress);
   if(!rate.allowed)return throttledResponse(rate.retryAfter);
   await appealRemoval(database(),data.requestId,data.claimCode,data.explanation,data.evidenceUrl);
   return jsonResult(202,{accepted:true});
 }catch(err){
   if(err instanceof RemovalDeniedError)return jsonResult(404,{error:'Заявление не найдено или код неверный.'});
   if(err instanceof RemovalConflictError)return jsonResult(409,{error:'Нельзя повторно обжаловать это решение. При новых обстоятельствах подай новое заявление.'});
   if(err instanceof RemovalValidationError)return jsonResult(400,{error:err.message});
   return jsonResult(503,{error:'Отправка пока недоступна.'});
 }
};