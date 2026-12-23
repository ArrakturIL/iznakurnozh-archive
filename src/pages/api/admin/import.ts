import type {APIRoute} from 'astro';
import {requireAccount} from '../../../server/require-account';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {can} from '../../../server/roles';
import {commitImport,previewImport,ImportError,IMPORT_MAX_BYTES} from '../../../server/article-import';
export const prerender=false;
/** mode=preview only reads; mode=commit creates drafts and updates earlier imported posts after the same checks run again on the server. */
export const POST:APIRoute=async({request})=>{
 if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
 const account=await requireAccount(request);if(account instanceof Response)return account;
 if(!can(account.role,'article:import'))return jsonResult(403,{error:'Недостаточно прав.'});
 const data=await readJsonObject(request,IMPORT_MAX_BYTES+16384);
 if(!data)return jsonResult(413,{error:'Данные не прочитаны или их слишком много (до 2 МБ за раз).'});
 try{
  const db=database();
  if(data.mode==='preview')return jsonResult(200,{preview:await previewImport(db,account.id,data.text,data.withGalleries===true,data.restore)});
  if(data.mode==='commit'){const {created,updated,preview}=await commitImport(db,account.id,{text:data.text,rightsStatus:data.rightsStatus,expectedCreate:data.expectedCreate,expectedUpdate:data.expectedUpdate,restore:data.restore});return jsonResult(200,{created,updated,preview});}
  return jsonResult(400,{error:'Неверный режим.'});
 }catch(e){return e instanceof ImportError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Импорт не выполнен, ничего не записано. Повтори позже.'});}
};
