/** Anonymous claimant appeal uses a secret issued only at intake, never email matching. */
import {createHash,randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {RemovalDeniedError,RemovalConflictError,RemovalValidationError} from './removal-service.ts';

export function claimHash(token:unknown):string{
 if(typeof token!=='string'||!/^[A-Za-z0-9_-]{43}$/.test(token))
   throw new RemovalDeniedError();
 return createHash('sha256').update(token).digest('hex');
}
export interface RemovalAppealRecord{
 id:string;requestId:string;sourceUrl:string|null;articleId:string|null;reason:string;
 status:'pending'|'upheld'|'denied';originalResolver:string|null;originalResolverRole:string|null;
 response:string|null;explanation:string;createdAt:string;
}
function reasoning(value:unknown){
 if(typeof value!=='string'||value.trim().length<10||value.length>2000||value.includes('\0'))
   throw new RemovalValidationError('Опиши причину обращения: от 10 до 2000 символов.');
 return value.trim().normalize('NFC');
}
function proof(value:unknown):string|null{
 if(value===undefined||value===null||value==='')return null;
 if(typeof value!=='string'||value.length>2048)throw new RemovalValidationError('Неверная ссылка.');
 try{const u=new URL(value);if(u.protocol!=='https:'||u.hash||u.username||u.password)throw Error();return u.toString();}
 catch{throw new RemovalValidationError('Ссылка должна использовать HTTPS.');}
}
export async function lookupRemoval(
 db:Pick<Client,'execute'>,requestId:string,token:unknown,
):Promise<{status:string;response:string|null;appealStatus:string|null;appealResponse:string|null;articleStatus:string|null}>{
 const hash=claimHash(token);
 const res=await db.execute({sql:`SELECT r.status,a.status AS article_status,
   (SELECT e.description FROM audit_events e WHERE e.target_type='removal_request' AND e.target_id=r.id
    AND e.event_type IN ('removal.hide','removal.reject') ORDER BY e.created_at DESC,e.id DESC LIMIT 1) AS response,
   ap.status AS appeal_status,ap.response AS appeal_response
 FROM removal_requests r JOIN removal_claims c ON c.request_id=r.id
 LEFT JOIN articles a ON a.id=r.article_id
 LEFT JOIN removal_appeals ap ON ap.request_id=r.id
 WHERE r.id=? AND c.token_hash=? LIMIT 1`,args:[requestId,hash]});
 if(!res.rows[0])throw new RemovalDeniedError();
 const row=res.rows[0];
 return {status:String(row.status),response:row.response===null?null:String(row.response),
   articleStatus:row.article_status===null?null:String(row.article_status),
   appealStatus:row.appeal_status===null?null:String(row.appeal_status),
   appealResponse:row.appeal_response===null?null:String(row.appeal_response)};
}
export async function appealRemoval(
 db:Pick<Client,'transaction'>,requestId:string,token:unknown,explanation:unknown,evidenceUrl:unknown,
):Promise<void>{
 const hash=claimHash(token);const reason=reasoning(explanation);const url=proof(evidenceUrl);
 const tx=await db.transaction('write');
 try{
  const row=await tx.execute({sql:`SELECT r.status FROM removal_requests r JOIN removal_claims c ON c.request_id=r.id
    WHERE r.id=? AND c.token_hash=? LIMIT 1`,args:[requestId,hash]});
  if(!row.rows[0])throw new RemovalDeniedError();
  if(row.rows[0].status!=='rejected')throw new RemovalConflictError();
  const already=await tx.execute({sql:'SELECT id FROM removal_appeals WHERE request_id=?',args:[requestId]});
  if(already.rows.length)throw new RemovalConflictError();
  await tx.execute({sql:`INSERT INTO removal_appeals(id,request_id,explanation,evidence_url) VALUES(?,?,?,?)`,
   args:[randomUUID(),requestId,reason,url]});
  await tx.execute({sql:"INSERT INTO audit_events(id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?)",
   args:[randomUUID(),'removal.appeal.submitted','removal_request',requestId,'Заявитель обжаловал отказ']});
  await tx.commit();
 }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
export async function listRemovalAppealsForReview(db:Pick<Client,'execute'>,actorId:string):Promise<RemovalAppealRecord[]>{
 const staff=await db.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
 if(staff.rows[0]?.status!=='active'||!['admin','superuser'].includes(String(staff.rows[0]?.role)))throw new RemovalDeniedError();
 const r=await db.execute({sql:`SELECT ap.id,ap.request_id,ap.explanation,ap.status,ap.response,ap.created_at,
    r.source_url,r.article_id,r.reason,r.resolved_by,u.role AS original_resolver_role
    FROM removal_appeals ap JOIN removal_requests r ON r.id=ap.request_id
    LEFT JOIN users u ON u.id=r.resolved_by
    WHERE ap.status='pending' ORDER BY ap.created_at ASC LIMIT 100`});
 return r.rows.map(a=>({id:String(a.id),requestId:String(a.request_id),sourceUrl:a.source_url===null?null:String(a.source_url),
  articleId:a.article_id===null?null:String(a.article_id),reason:String(a.reason),
  status:a.status as RemovalAppealRecord['status'],originalResolver:a.resolved_by===null?null:String(a.resolved_by),
  originalResolverRole:a.original_resolver_role===null?null:String(a.original_resolver_role),
  response:a.response===null?null:String(a.response),explanation:String(a.explanation),createdAt:String(a.created_at)}));
}
export async function decideRemovalAppeal(
 db:Pick<Client,'transaction'>,actorId:string,appealId:string,decision:'upheld'|'denied',response:unknown,
):Promise<void>{
 const reason=reasoning(response);
 if(decision!=='upheld'&&decision!=='denied')throw new RemovalValidationError('Неверное решение.');
 const tx=await db.transaction('write');
 try{
  const staff=await tx.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
  if(staff.rows[0]?.status!=='active'||!['admin','superuser'].includes(String(staff.rows[0]?.role)))throw new RemovalDeniedError();
  const res=await tx.execute({sql:`SELECT ap.request_id,ap.status,r.status AS request_status,r.resolved_by
   FROM removal_appeals ap JOIN removal_requests r ON r.id=ap.request_id WHERE ap.id=?`,args:[appealId]});
  const a=res.rows[0];
  if(!a||a.status!=='pending'||a.request_status!=='rejected')throw new RemovalConflictError();
  const original=a.resolved_by===null?null:await tx.execute({sql:'SELECT role FROM users WHERE id=?',args:[a.resolved_by]});
  const originalOwner=original?.rows[0]?.role==='superuser';
  if(originalOwner&&staff.rows[0]?.role!=='superuser')throw new RemovalDeniedError();
  if(a.resolved_by===actorId&&staff.rows[0]?.role!=='superuser')throw new RemovalDeniedError();
  if(decision==='upheld'){
   const update=await tx.execute({sql:`UPDATE removal_requests SET status='pending',resolved_by=NULL,resolved_at=NULL
     WHERE id=? AND status='rejected'`,args:[a.request_id]});
   if(update.rowsAffected!==1)throw new RemovalConflictError();
  }
  const update=await tx.execute({sql:`UPDATE removal_appeals SET status=?,reviewer_id=?,response=?,
    resolved_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'`,
    args:[decision,actorId,reason,appealId]});
  if(update.rowsAffected!==1)throw new RemovalConflictError();
  await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
    args:[randomUUID(),actorId,'removal.appeal.'+decision,'removal_request',String(a.request_id),reason]});
  await tx.commit();
 }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
