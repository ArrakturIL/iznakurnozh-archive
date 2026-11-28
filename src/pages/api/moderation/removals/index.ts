import type { APIRoute } from 'astro';
import {requireAccount} from '../../../../server/require-account';
import {database} from '../../../../server/db';
import {listRemovalRequests,RemovalDeniedError} from '../../../../server/removal-service';
import {jsonResult} from '../../../../server/http';
export const prerender=false;
export const GET:APIRoute=async({request})=>{
  const account=await requireAccount(request);
  if(account instanceof Response) return account;
  try{return jsonResult(200,{requests:await listRemovalRequests(database(),account.id)});}
  catch(error){return error instanceof RemovalDeniedError?
    jsonResult(403,{error:error.message}):jsonResult(503,{error:'Реестр заявлений недоступен.'});}
};
