import type {APIRoute} from 'astro';
import {database} from '../../../../server/db';
import {requireAccount} from '../../../../server/require-account';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';
import {openEdit,saveEdit,changeEditStatus,withdrawArticle,EditConflict} from '../../../../server/article-edits';
import {ArticleValidationError,DRAFT_JSON_BYTES,type DraftInput} from '../../../../server/article-service';
export const prerender=false;
export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 const id=params.id;if(!id||! /^[a-f0-9-]{36}$/i.test(id))return jsonResult(404,{error:'Материал не найден.'});
 const data=await readJsonObject(request,DRAFT_JSON_BYTES);if(!data)return jsonResult(400,{error:'Неверные данные.'});
 try{
  const db=database();
  if(data.action==='open')return jsonResult(200,{article:await openEdit(db,account.id,id)});
  if(typeof data.version!=='number'||!Number.isSafeInteger(data.version)||data.version<1)return jsonResult(400,{error:'Неверная версия.'});
  if(data.action==='withdrawArticle'){await withdrawArticle(db,account.id,id,data.version);return jsonResult(200,{ok:true});}
  if(typeof data.editId!=='string')return jsonResult(400,{error:'Не указана правка.'});
  if(data.action==='save')return jsonResult(200,{article:await saveEdit(db,account.id,id,data.version,data as unknown as DraftInput,data.editId)});
  if(data.action==='submit'||data.action==='withdraw'||data.action==='discard')return jsonResult(200,{article:await changeEditStatus(db,account.id,id,data.version,data.action,data.editId)});
  return jsonResult(400,{error:'Неверное действие.'});
 }catch(e){if(e instanceof EditConflict)return jsonResult(409,{error:e.message});if(e instanceof ArticleValidationError)return jsonResult(400,{error:e.message});return jsonResult(503,{error:'Действие с правкой временно недоступно.'});}
};
