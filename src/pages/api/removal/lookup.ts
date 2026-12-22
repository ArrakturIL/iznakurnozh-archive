import type {APIRoute} from 'astro';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {guardPublicWrite,throttledResponse} from '../../../server/rate-limit';
import {removalIntakeEnabled,RemovalDeniedError} from '../../../server/removal-service';
import {lookupRemoval} from '../../../server/removal-appeals';
export const prerender=false;
export const POST:APIRoute=async({request,clientAddress})=>{
 if(!removalIntakeEnabled())return jsonResult(503,{error:'Раздел временно недоступен.'});
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const data=await readJsonObject(request,4096);
 if(!data||typeof data.requestId!=='string'||typeof data.claimCode!=='string')return jsonResult(400,{error:'Проверьте номер и код.'});
 try{
   const rate=await guardPublicWrite(database(),'removal-lookup',clientAddress);
   if(!rate.allowed)return throttledResponse(rate.retryAfter);
   const result=await lookupRemoval(database(),data.requestId,data.claimCode);
   return jsonResult(200,{case:result});
 }catch(err){
   if(err instanceof RemovalDeniedError)return jsonResult(404,{error:'Заявление не найдено или код неверный.'});
   return jsonResult(503,{error:'Проверка пока недоступна.'});
 }
};