import type { APIRoute } from 'astro';
import { database } from '../../../server/db';
import { requireAccount } from '../../../server/require-account';
import { jsonResult } from '../../../server/http';
import { loadStaffOverview, StaffAccessDenied } from '../../../server/staff-dashboard';

export const prerender=false;
export const GET:APIRoute=async({request})=>{
  const account=await requireAccount(request);
  if(account instanceof Response)return account;
  try{return jsonResult(200,{overview:await loadStaffOverview(database(),account.id)});}
  catch(error){
    if(error instanceof StaffAccessDenied)return jsonResult(403,{error:error.message});
    return jsonResult(503,{error:'Сводка временно недоступна.'});
  }
};
