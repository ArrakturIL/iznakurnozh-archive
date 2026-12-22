import type {APIRoute} from 'astro';
import {requireAccount} from '../../../../server/require-account';
import {database} from '../../../../server/db';
import {jsonResult,readJsonObject,validWriteOrigin} from '../../../../server/http';
import {markAuthorNoticesSeen} from '../../../../server/author-notices';
export const prerender=false;
/** {through}: the author opened the page that showed decisions up to this moment. */
export const POST:APIRoute=async({request,params})=>{
  if(!validWriteOrigin(request))return jsonResult(403,{error:'Запрос отклонён.'});
  const account=await requireAccount(request);if(account instanceof Response)return account;
  if(!params.id||!/^[-a-f0-9]{36}$/i.test(params.id))return jsonResult(404,{error:'Объект не найден.'});
  const data=await readJsonObject(request,512);
  if(typeof data?.through!=='string'||!/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(data.through))return jsonResult(400,{error:'Неверный формат запроса.'});
  try{return jsonResult(200,{unread:await markAuthorNoticesSeen(database(),account.id,params.id,data.through)});}
  catch{return jsonResult(503,{error:'Не удалось сохранить отметку.'});}
};
