import type {APIRoute} from 'astro';
import {database} from '../../../../../server/db';
import {requireAccount} from '../../../../../server/require-account';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../../server/http';
import {updateMedia,deleteMedia} from '../../../../../server/media-service';
import {MediaError} from '../../../../../server/webp';
export const prerender=false;
const valid=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
export const PATCH:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!valid(params.id)||!valid(params.mediaId))return jsonResult(404,{error:'Иллюстрация не найдена.'});
  const input=await readJsonObject(request,8192);if(!input)return jsonResult(400,{error:'Неверное описание.'});
  try{return jsonResult(200,{item:await updateMedia(database(),account.id,params.id,params.mediaId,input.alt,input.caption,request.headers.get('X-Article-Edit')??undefined)});}
  catch(e){return e instanceof MediaError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось сохранить описание.'});}
};
export const DELETE:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!valid(params.id)||!valid(params.mediaId))return jsonResult(404,{error:'Иллюстрация не найдена.'});
  try{await deleteMedia(database(),account.id,params.id,params.mediaId,request.headers.get('X-Article-Edit')??undefined);return jsonResult(200,{ok:true});}
  catch(e){return e instanceof MediaError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось удалить иллюстрацию.'});}
};
