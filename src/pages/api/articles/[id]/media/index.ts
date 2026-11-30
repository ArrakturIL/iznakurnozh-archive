import type {APIRoute} from 'astro';
import {database} from '../../../../../server/db';
import {requireAccount} from '../../../../../server/require-account';
import {jsonResult,validWriteOrigin} from '../../../../../server/http';
import {readArticleCase} from '../../../../../server/article-service';
import {listArticleMedia,requireEditableMedia,uploadMedia} from '../../../../../server/media-service';
import {MediaError,readMediaBody} from '../../../../../server/webp';
import {consumeRateLimit,hashedRateSubject,throttledResponse} from '../../../../../server/rate-limit';
export const prerender=false;
const idValid=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
export const GET:APIRoute=async({request,params})=>{
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!idValid(params.id))return jsonResult(404,{error:'Материал не найден.'});
  try{
    if(!await readArticleCase(database(),account.id,params.id))return jsonResult(404,{error:'Материал не найден.'});
    return jsonResult(200,{items:await listArticleMedia(database(),params.id)});
  }catch{return jsonResult(503,{error:'Иллюстрации временно недоступны.'});}
};
export const POST:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!idValid(params.id))return jsonResult(404,{error:'Материал не найден.'});
  try{
    const db=database();await requireEditableMedia(db,account.id,params.id);
    const limit=await consumeRateLimit(db,'media-upload',hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id));
    if(!limit.allowed)return throttledResponse(limit.retryAfter);
    const result=await uploadMedia(db,account.id,params.id,await readMediaBody(request));
    return jsonResult(result.duplicate?200:201,result);
  }catch(error){return error instanceof MediaError?jsonResult(error.status,{error:error.message}):jsonResult(503,{error:'Не удалось загрузить иллюстрацию.'});}
};
