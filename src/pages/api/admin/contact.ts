import type {APIRoute} from 'astro';
import {requireAccount} from '../../../server/require-account';
import {database} from '../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../server/http';
import {ContactError,countUnreadContact,deleteContactMessage,markContactRead} from '../../../server/contact-service';
export const prerender=false;
/** Inbox actions: {id, action:'read'|'delete'}. Permission is checked in the service. */
export const POST:APIRoute=async({request})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  const data=await readJsonObject(request,2000);if(!data)return jsonResult(400,{error:'Неверные данные.'});
  try{
    const db=database();
    if(data.action==='read')await markContactRead(db,account.id,data.id);
    else if(data.action==='delete')await deleteContactMessage(db,account.id,data.id);
    else return jsonResult(400,{error:'Неизвестное действие.'});
    return jsonResult(200,{ok:true,unread:await countUnreadContact(db).catch(()=>null)});
  }catch(e){return e instanceof ContactError?jsonResult(e.status,{error:e.message}):jsonResult(503,{error:'Не удалось сохранить. Повтори позже.'});}
};
