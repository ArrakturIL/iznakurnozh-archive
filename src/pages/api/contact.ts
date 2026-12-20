import type {APIRoute} from 'astro';
import {guardPublicWrite,throttledResponse} from '../../server/rate-limit';
import {authEnabled,database} from '../../server/db';
import {getActiveAccount} from '../../server/account-service';
import {jsonResult,readJsonObject,sessionCookieValue,validWriteOrigin} from '../../server/http';
import {ContactError,sendContactMessage} from '../../server/contact-service';

export const prerender=false;
/** «Связь с нами»: anyone may write; a signed-in sender is linked to the message so admins see the login. */
export const POST:APIRoute=async({request,clientAddress})=>{
  if(!authEnabled())return jsonResult(503,{error:'Форма пока не подключена. Попробуйте позже.'});
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const body=await readJsonObject(request,24_000);
  if(!body)return jsonResult(400,{error:'Неверный формат сообщения.'});
  if(typeof body.website==='string'&&body.website.trim())return jsonResult(202,{accepted:true});
  try{
    const rate=await guardPublicWrite(database(),'contact-intake',clientAddress);
    if(!rate.allowed)return throttledResponse(rate.retryAfter);
  }catch{return jsonResult(503,{error:'Защита от частых запросов временно недоступна.'});}
  try{
    let userId:string|null=null;
    try{userId=(await getActiveAccount(database(),sessionCookieValue(request)))?.id??null;}catch{userId=null;}
    await sendContactMessage(database(),body,userId);
    return jsonResult(202,{accepted:true});
  }catch(e){
    if(e instanceof ContactError)return jsonResult(e.status,{error:e.message,field:e.field});
    return jsonResult(503,{error:'Сообщение временно не принимается. Попробуйте позже.'});
  }
};
