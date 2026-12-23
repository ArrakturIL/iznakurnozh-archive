import type {APIRoute} from 'astro';
import {database} from '../../../../server/db';
import {requireAccount} from '../../../../server/require-account';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';
import {publishOwn} from '../../../../server/publish-own';
import {EditConflict} from '../../../../server/article-edits';
import {ArticleValidationError,DraftNotEditableError} from '../../../../server/article-service';
import {ReviewConflict,ReviewDenied,ReviewValidationError} from '../../../../server/moderation-service';
import {purgeArticleMediaCache} from '../../../../server/media-cache';
export const prerender=false;
/** Publishes the owner's own draft or edit without the queue. */
export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 const id=params.id;if(!id||! /^[a-f0-9-]{36}$/i.test(id))return jsonResult(404,{error:'Материал не найден.'});
 const data=await readJsonObject(request,1024);
 if(!data||typeof data.version!=='number'||!Number.isSafeInteger(data.version)||data.version<1||data.editId!==undefined&&typeof data.editId!=='string')return jsonResult(400,{error:'Неверные данные.'});
 try{
  const article=await publishOwn(database(),account.id,{articleId:id,version:data.version,editId:data.editId,rightsConfirmed:data.rightsConfirmed===true});
  if(data.editId)await purgeArticleMediaCache(id);
  return jsonResult(200,{article});
 }catch(e){
  if(e instanceof ReviewDenied)return jsonResult(403,{error:e.message});
  if(e instanceof EditConflict||e instanceof DraftNotEditableError||e instanceof ReviewConflict)return jsonResult(409,{error:e.message});
  if(e instanceof ArticleValidationError||e instanceof ReviewValidationError)return jsonResult(400,{error:e.message});
  return jsonResult(503,{error:'Не удалось опубликовать.'});
 }
};
