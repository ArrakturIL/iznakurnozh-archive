import type {APIRoute} from 'astro';
import {authEnabled,database} from '../../server/db';
import {getCurrentAccount} from '../../server/account-service';
import {sessionCookieValue} from '../../server/http';
import {publicArchiveEnabled} from '../../server/public-articles';
import {serveMedia} from '../../server/media-service';
export const prerender=false;
const headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"};
export const GET:APIRoute=async({request,params})=>{
  if(!params.hash||!/^[0-9a-f]{64}$/.test(params.hash)||!authEnabled())return new Response(null,{status:404,headers});
  try{
    const db=database(),cookie=sessionCookieValue(request);
    const account=cookie?await getCurrentAccount(db,cookie):null;
    return await serveMedia(db,params.hash,account?.id??null,publicArchiveEnabled());
  }catch{return new Response(null,{status:503,headers});}
};
