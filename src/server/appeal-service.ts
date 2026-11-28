/** Appeals and reversible review. No public content is exposed from these reads. */
import { randomUUID } from 'node:crypto';
import type { Client } from '@libsql/client';

export class AppealDenied extends Error { constructor(){super('Недостаточно прав для этого действия.');this.name='AppealDenied';} }
export class AppealConflict extends Error { constructor(){super('Состояние материала или обращения изменилось. Обнови страницу.');this.name='AppealConflict';} }
export class AppealValidation extends Error { constructor(message='Объясни причину: от 10 до 2000 символов.'){super(message);this.name='AppealValidation';} }
export interface Appeal {
  id:string; articleId:string; title:string; appellantId:string; appellantLogin:string;
  status:'pending'|'upheld'|'denied'; explanation:string; evidenceUrl:string|null;
  originalActorId:string|null; originalActorRole:string|null; reviewerId:string|null; reviewerLogin:string|null;
  response:string|null; createdAt:string; resolvedAt:string|null; articleStatus:string;
}
function message(value:unknown,min=10,max=2000):string{
  if(typeof value!=='string'||value.trim().length<min||value.length>max||value.includes('\0')) throw new AppealValidation();
  return value.trim().normalize('NFC');
}
function evidence(value:unknown):string|null{
  if(value===null||value===undefined||value==='') return null;
  if(typeof value!=='string'||value.length>2048)throw new AppealValidation('Укажи корректную HTTPS-ссылку.');
  try{const u=new URL(value);if(u.protocol!=='https:'||u.username||u.password||u.hash)throw Error();return u.toString();}
  catch{throw new AppealValidation('Укажи корректную HTTPS-ссылку.');}
}
function project(row:Record<string,unknown>):Appeal{
  return {
    id:String(row.id),articleId:String(row.article_id),title:String(row.title),
    appellantId:String(row.appellant_id),appellantLogin:String(row.appellant_login),
    status:row.status as Appeal['status'],explanation:String(row.explanation),
    evidenceUrl:row.evidence_url===null?null:String(row.evidence_url),
    originalActorId:row.original_actor_id===null?null:String(row.original_actor_id),
    originalActorRole:row.original_actor_role===null?null:String(row.original_actor_role),
    reviewerId:row.reviewer_id===null?null:String(row.reviewer_id),
    reviewerLogin:row.reviewer_login===null?null:String(row.reviewer_login),
    response:row.response===null?null:String(row.response),
    createdAt:String(row.created_at),resolvedAt:row.resolved_at===null?null:String(row.resolved_at),
    articleStatus:String(row.article_status)
  };
}
const FIELDS=`SELECT ap.*, a.title,a.status AS article_status, u.login AS appellant_login,
 ru.login AS reviewer_login,ou.role AS original_actor_role FROM article_appeals ap
 JOIN articles a ON a.id=ap.article_id
 JOIN users u ON u.id=ap.appellant_id
 LEFT JOIN users ru ON ru.id=ap.reviewer_id
 LEFT JOIN users ou ON ou.id=ap.original_actor_id`;

export async function appealArticle(db:Pick<Client,'transaction'>,actorId:string,articleId:string,explanation:unknown,proof:unknown):Promise<string>{
  const reason=message(explanation);
  const url=evidence(proof);
  const tx=await db.transaction('write');
  try{
    const actor=await tx.execute({sql:"SELECT status FROM users WHERE id=? LIMIT 1",args:[actorId]});
    if(actor.rows[0]?.status!=='active')throw new AppealDenied();
    const article=await tx.execute({sql:"SELECT id,submitter_id,status,version FROM articles WHERE id=? LIMIT 1",args:[articleId]});
    const row=article.rows[0];
    if(!row||row.submitter_id!==actorId)throw new AppealDenied();
    if(!['hidden','rejected','changes_requested'].includes(String(row.status)))throw new AppealConflict();
    const previous=await tx.execute({sql:`SELECT actor_id FROM (
       SELECT actor_id,created_at FROM audit_events WHERE target_type='article' AND target_id=?
         AND event_type IN ('article.hidden','article.rejected','article.changes_requested')
       UNION ALL
       SELECT resolved_by AS actor_id,resolved_at AS created_at FROM removal_requests
         WHERE article_id=? AND status='fulfilled'
       ) ORDER BY created_at DESC LIMIT 1`,args:[articleId,articleId]});
    const pending=await tx.execute({sql:"SELECT id FROM article_appeals WHERE article_id=? AND (status='pending' OR article_version=?) LIMIT 1",args:[articleId,Number(row.version)]});
    if(pending.rows.length)throw new AppealConflict();
    const id=randomUUID();
    await tx.execute({sql:`INSERT INTO article_appeals
      (id,article_id,appellant_id,article_version,original_actor_id,explanation,evidence_url)
      VALUES(?,?,?,?,?,?,?)`,args:[id,articleId,actorId,Number(row.version),
       previous.rows[0]?.actor_id===null||previous.rows[0]?.actor_id===undefined?null:String(previous.rows[0].actor_id),reason,url]});
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args:[randomUUID(),actorId,'appeal.submitted','article',articleId,'Пользователь оспорил решение']});
    await tx.commit();return id;
  }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
export async function listOwnAppeals(db:Pick<Client,'execute'>,actorId:string):Promise<Appeal[]>{
  const r=await db.execute({sql:FIELDS+" WHERE ap.appellant_id=? ORDER BY ap.created_at DESC LIMIT 100",args:[actorId]});
  return r.rows.map(project);
}
export async function listAppealsForReview(db:Pick<Client,'execute'>,actorId:string):Promise<Appeal[]>{
  const user=await db.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
  if(user.rows[0]?.status!=='active'||!['admin','superuser'].includes(String(user.rows[0]?.role)))throw new AppealDenied();
  const r=await db.execute({sql:FIELDS+" WHERE ap.status='pending' ORDER BY ap.created_at ASC LIMIT 100"});
  return r.rows.map(project);
}
export async function decideAppeal(db:Pick<Client,'transaction'>,actorId:string,id:string,decision:'upheld'|'denied',response:unknown,rightsConfirmed=false):Promise<void>{
  const reason=message(response);
  if(!['upheld','denied'].includes(decision))throw new AppealValidation('Неверное решение.');
  const tx=await db.transaction('write');
  try{
    const actor=await tx.execute({sql:"SELECT role,status FROM users WHERE id=? LIMIT 1",args:[actorId]});
    if(actor.rows[0]?.status!=='active'||!['admin','superuser'].includes(String(actor.rows[0]?.role)))throw new AppealDenied();
    const appeal=await tx.execute({sql:"SELECT * FROM article_appeals WHERE id=? LIMIT 1",args:[id]});
    const ap=appeal.rows[0];
    if(!ap||ap.status!=='pending')throw new AppealConflict();
    if(ap.appellant_id===actorId)throw new AppealDenied();
    const original=ap.original_actor_id===null?null:await tx.execute({sql:'SELECT role FROM users WHERE id=?',args:[ap.original_actor_id]});
    const originalOwner=original?.rows[0]?.role==='superuser';
    if(originalOwner&&actor.rows[0]?.role!=='superuser')throw new AppealDenied();
    if(ap.original_actor_id===actorId&&actor.rows[0]?.role!=='superuser')throw new AppealDenied();
    const article=await tx.execute({sql:"SELECT status,version,rights_status FROM articles WHERE id=?",args:[ap.article_id]});
    const a=article.rows[0];
    if(!a||Number(a.version)!==Number(ap.article_version)||!['hidden','rejected','changes_requested'].includes(String(a.status)))throw new AppealConflict();
    if(decision==='upheld'){
      if(a.status==='hidden'&&(!rightsConfirmed||!['own','permission'].includes(String(a.rights_status))))
        throw new AppealValidation('Для восстановления проверь авторство или разрешение на публикацию.');
      const next=a.status==='hidden'?'published':'changes_requested';
      const changed=await tx.execute({sql:`UPDATE articles SET status=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),
        rights_verified_at=CASE WHEN ?='published' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE rights_verified_at END,
        rights_verified_by=CASE WHEN ?='published' THEN ? ELSE rights_verified_by END
        WHERE id=? AND version=? AND status=?`,
        args:[next,next,next,actorId,ap.article_id,a.version,a.status]});
      if(changed.rowsAffected!==1)throw new AppealConflict();
    }
    const updated=await tx.execute({sql:`UPDATE article_appeals SET status=?,reviewer_id=?,response=?,
      resolved_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND status='pending'`,
      args:[decision,actorId,reason,id]});
    if(updated.rowsAffected!==1)throw new AppealConflict();
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args:[randomUUID(),actorId,'appeal.'+decision,'article',String(ap.article_id),reason]});
    await tx.commit();
  }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
export async function restoreHiddenArticle(db:Pick<Client,'transaction'>,actorId:string,articleId:string,expectedVersion:number,reasonValue:unknown,rightsConfirmed:boolean):Promise<void>{
  const reason=message(reasonValue);
  if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw new AppealValidation('Устарела версия статьи.');
  if(!rightsConfirmed)throw new AppealValidation('Для восстановления необходимо проверить права.');
  const tx=await db.transaction('write');
  try{
    const actor=await tx.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
    if(actor.rows[0]?.status!=='active'||actor.rows[0]?.role!=='superuser')throw new AppealDenied();
    const article=await tx.execute({sql:"SELECT status,version,rights_status FROM articles WHERE id=?",args:[articleId]});
    const a=article.rows[0];
    if(!a||a.status!=='hidden'||Number(a.version)!==expectedVersion)throw new AppealConflict();
    if(!['own','permission'].includes(String(a.rights_status)))throw new AppealValidation('Права на публикацию не подтверждены.');
    const changed=await tx.execute({sql:`UPDATE articles SET status='published',version=version+1,
     rights_verified_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),rights_verified_by=?,
     updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=? AND status='hidden'`,
     args:[actorId,articleId,expectedVersion]});
    if(changed.rowsAffected!==1)throw new AppealConflict();
    const pending=await tx.execute({sql:"UPDATE article_appeals SET status='upheld',reviewer_id=?,response=?,resolved_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE article_id=? AND status='pending'",
      args:[actorId,reason,articleId]});
    if(pending.rowsAffected){
      await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
        args:[randomUUID(),actorId,'appeal.upheld','article',articleId,reason]});
    }
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args:[randomUUID(),actorId,'article.restored','article',articleId,reason]});
    await tx.commit();
  }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
