import type {APIRoute} from 'astro';
import {requireAccount} from '../../../server/require-account';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {can} from '../../../server/roles';
import {isPageSlug} from '../../../lib/site-pages';
import {changeSitePage,pageHistory,PageError} from '../../../server/site-page-service';
export const prerender=false;
export const POST:APIRoute=async({request,params})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!can(account.role,'pages:edit'))return jsonResult(403,{error:'Недостаточно прав.'});
 if(!isPageSlug(params.slug))return jsonResult(404,{error:'Страница не найдена.'});
 const data=await readJsonObject(request,180000);if(!data)return jsonResult(400,{error:'Неверные данные.'});
 try{
  const db=database();
  const page=await changeSitePage(db,account.id,params.slug,data.version,Object.hasOwn(data,'revertTo')?{revertTo:data.revertTo}:{title:data.title,body:data.body});
  return jsonResult(200,{page,history:await pageHistory(db,account.id,params.slug)});
 }catch(e){return e instanceof PageError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось сохранить страницу. Обновите её перед повторной попыткой.'});}
};
