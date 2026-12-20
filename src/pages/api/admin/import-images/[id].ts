import type {APIRoute} from 'astro';
import {requireAccount} from '../../../../server/require-account';
import {database} from '../../../../server/db';
import {jsonResult,validWriteOrigin} from '../../../../server/http';
import {can} from '../../../../server/roles';
import {attachImportImage,ImportError} from '../../../../server/article-import';
import {MediaError,readMediaBody} from '../../../../server/webp';
import {consumeRateLimit,hashedRateSubject,throttledResponse} from '../../../../server/rate-limit';
export const prerender=false;
/** One compressed WebP photo for one draft; the caption travels URI-encoded in X-Media-Caption. */
export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!can(account.role,'article:import'))return jsonResult(403,{error:'Недостаточно прав.'});
 if(typeof params.id!=='string'||!/^[a-f0-9-]{36}$/i.test(params.id))return jsonResult(404,{error:'Материал не найден.'});
 let caption='';
 try{caption=decodeURIComponent(request.headers.get('X-Media-Caption')??'');}catch{return jsonResult(400,{error:'Неверная подпись.'});}
 try{
  const db=database();
  const limit=await consumeRateLimit(db,'import-media',hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id));
  if(!limit.allowed)return throttledResponse(limit.retryAfter);
  const result=await attachImportImage(db,account.id,params.id,await readMediaBody(request),caption);
  return jsonResult(result.duplicate?200:201,result);
 }catch(e){return e instanceof MediaError||e instanceof ImportError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось загрузить фото.'});}
};
