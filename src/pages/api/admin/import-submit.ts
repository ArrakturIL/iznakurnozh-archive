import type {APIRoute} from 'astro';
import {requireAccount} from '../../../server/require-account';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {can} from '../../../server/roles';
import {submitImported,ImportError} from '../../../server/article-import';
export const prerender=false;
/** Sends the importer's imported drafts to review; per-draft result, nothing rolled back on a single failure. */
export const POST:APIRoute=async({request})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!can(account.role,'article:import'))return jsonResult(403,{error:'Недостаточно прав.'});
 const data=await readJsonObject(request,20_000);if(!data)return jsonResult(400,{error:'Неверные данные.'});
 try{return jsonResult(200,{results:await submitImported(database(),account.id,data.ids)});}
 catch(e){return e instanceof ImportError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось отправить. Повтори позже.'});}
};
