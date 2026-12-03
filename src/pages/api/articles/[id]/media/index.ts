import type {APIRoute} from 'astro';
import {database} from '../../../../../server/db';
import {requireAccount} from '../../../../../server/require-account';
import {jsonResult,validWriteOrigin} from '../../../../../server/http';
import {readArticleCase} from '../../../../../server/article-service';
import {listArticleMedia,listPublishedMedia,requireEditableMedia,uploadMedia} from '../../../../../server/media-service';
import {MediaError,readMediaBody} from '../../../../../server/webp';
import {consumeRateLimit,hashedRateSubject,throttledResponse} from '../../../../../server/rate-limit';
import {requireOwnEdit,listEditMedia,EditConflict} from '../../../../../server/article-edits';
export const prerender=false;
const idValid=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
export const GET:APIRoute=async({request,params})=>{
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!idValid(params.id))return jsonResult(404,{error:'Материал не найден.'});
  try{
    const article=await readArticleCase(database(),account.id,params.id);if(!article)return jsonResult(404,{error:'Материал не найден.'});
    const editId=request.headers.get('X-Article-Edit');
    if(editId){const e=await requireOwnEdit(database(),account.id,params.id,false);if(e.editId!==editId)throw new EditConflict();return jsonResult(200,{items:await listEditMedia(database(),editId)});}
    return jsonResult(200,{items:await (['published','hidden','removed'].includes(article.status)?listPublishedMedia:listArticleMedia)(database(),params.id)});
  }catch(e){return e instanceof EditConflict?jsonResult(409,{error:e.message}):jsonResult(503,{error:'Иллюстрации временно недоступны.'});}
};
export const POST:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!idValid(params.id))return jsonResult(404,{error:'Материал не найден.'});
  try{
    const db=database(),editId=request.headers.get('X-Article-Edit')??undefined;await requireEditableMedia(db,account.id,params.id,editId);
    const limit=await consumeRateLimit(db,'media-upload',hashedRateSubject(process.env.ABUSE_HASH_KEY,'user:'+account.id));
    if(!limit.allowed)return throttledResponse(limit.retryAfter);
    const result=await uploadMedia(db,account.id,params.id,await readMediaBody(request),editId);
    return jsonResult(result.duplicate?200:201,result);
  }catch(error){return error instanceof MediaError?jsonResult(error.status,{error:error.message}):jsonResult(503,{error:'Не удалось загрузить иллюстрацию.'});}
};
