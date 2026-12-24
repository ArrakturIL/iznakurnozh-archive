import {randomUUID} from 'node:crypto';
import type {Client,Row} from '@libsql/client';
import {validateDraft,validateRubric,ArticleValidationError,type DraftInput,type OwnArticle} from './article-service.ts';
import {canModerate,validReason,ReviewDenied,ReviewConflict,ReviewValidationError,type ReviewAction} from './moderation-service.ts';
import {canPublishOwn,isRole} from './roles.ts';
import {inWrite} from './write-transaction.ts';
import {rightsBasisChanged} from '../lib/rights-basis.ts';
import {referencedMedia,resolveMediaRef,MEDIA_MAX_ACTIVE,type MediaItem} from '../lib/media.ts';

type Reader=Pick<Client,'execute'>;
type Writer=Pick<Client,'execute'|'transaction'>;
export const openStatuses="('draft','submitted','under_review','changes_requested')";
const clock="strftime('%Y-%m-%dT%H:%M:%fZ','now')";
export class EditConflict extends Error{constructor(message='Правка недоступна или устарела версия.'){super(message);this.name='EditConflict';}}
export interface ArticleEdit extends OwnArticle{editId:string;baseVersion:number;reason:string|null;originalStatus:string;originalVersion:number;}
const project=(r:Row):ArticleEdit=>({
 id:String(r.article_id),editId:String(r.id),submitterId:String(r.created_by),baseVersion:Number(r.base_version),
 title:String(r.title),subtitle:r.subtitle==null?null:String(r.subtitle),attributedAuthor:String(r.attributed_author_name),body:String(r.body),
 rubricSlug:r.rubric_slug==null?null:String(r.rubric_slug),sourceUrl:r.source_url==null?null:String(r.source_url),
 publishedAtSource:r.source_published_at==null?null:String(r.source_published_at),rightsStatus:r.rights_status as OwnArticle['rightsStatus'],
 status:String(r.status),version:Number(r.version),submittedAt:r.submitted_at==null?null:String(r.submitted_at),
 publishedAt:r.published_at==null?null:String(r.published_at),updatedAt:String(r.updated_at),
 reason:r.reason==null?null:String(r.reason),changeRequestComment:r.reason==null?null:String(r.reason),
 originalStatus:String(r.original_status),originalVersion:Number(r.original_version)
});
const select='SELECT e.*,a.status original_status,a.version original_version,a.published_at FROM article_edits e JOIN articles a ON a.id=e.article_id ';
export async function getOpenEdit(db:Reader,articleId:string):Promise<ArticleEdit|null>{
 const r=(await db.execute({sql:select+'WHERE e.article_id=? AND e.status IN '+openStatuses,args:[articleId]})).rows[0];
 return r?project(r):null;
}
export async function getLatestEdit(db:Reader,articleId:string):Promise<ArticleEdit|null>{
 const open=await getOpenEdit(db,articleId);if(open)return open;
 const r=(await db.execute({sql:select+'WHERE e.article_id=? ORDER BY e.created_at DESC,e.id DESC LIMIT 1',args:[articleId]})).rows[0];
 return r?project(r):null;
}
export async function getEditById(db:Reader,id:string):Promise<ArticleEdit|null>{
 const r=(await db.execute({sql:select+'WHERE e.id=?',args:[id]})).rows[0];return r?project(r):null;
}
async function owner(db:Reader,userId:string,articleId:string){
 const r=(await db.execute({sql:"SELECT a.* FROM articles a JOIN users u ON u.id=a.submitter_id AND u.status='active' WHERE a.id=? AND a.submitter_id=?",args:[articleId,userId]})).rows[0];
 if(!r)throw new EditConflict('Материал недоступен.');return r;
}
async function audit(db:Reader,actor:string,article:string,event:string,reason:string|null=null){
 await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'article',?,?)",args:[randomUUID(),actor,event,article,reason]});
}
export async function withdrawArticle(db:Writer,userId:string,articleId:string,version:number){
 const tx=await db.transaction('write');try{
  const a=await owner(tx,userId,articleId);
  if(a.status==='under_review')throw new EditConflict('Материал уже на проверке.');
  if(a.status!=='submitted'||Number(a.version)!==version)throw new EditConflict();
  await tx.execute({sql:"UPDATE articles SET status='draft',submitted_at=NULL,version=version+1,updated_at="+clock+" WHERE id=?",args:[articleId]});
  await audit(tx,userId,articleId,'article.withdrawn');await tx.commit();
 }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
export async function openEdit(db:Writer,userId:string,articleId:string):Promise<ArticleEdit>{
 const tx=await db.transaction('write');try{
  const a=await owner(tx,userId,articleId);
  if(a.status!=='published')throw new EditConflict('Править можно только опубликованный материал.');
  let e=await getOpenEdit(tx,articleId);
  if(!e){
   const id=randomUUID();
   await tx.execute({sql:"INSERT INTO article_edits(id,article_id,created_by,base_version,title,subtitle,attributed_author_name,body,rubric_slug,source_url,source_published_at,rights_status) VALUES(?,?,?,?,?,?,?,?,?,?,?,?)",args:[id,articleId,userId,a.version,a.title,a.subtitle,a.attributed_author_name,a.body,a.rubric_slug,a.source_url,a.source_published_at,a.rights_status]});
   await tx.execute({sql:"INSERT INTO article_edit_media(edit_id,media_id,alt,caption) SELECT ?,id,alt,caption FROM media_files WHERE article_id=? AND deleted_at IS NULL AND pending_edit_id IS NULL",args:[id,articleId]});
   await audit(tx,userId,articleId,'article.edit.opened');e=await getEditById(tx,id);
  }
  if(!e)throw new EditConflict();await tx.commit();return e;
 }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
export async function requireOwnEdit(db:Reader,userId:string,articleId:string,editable=true){
 const a=await owner(db,userId,articleId),e=await getOpenEdit(db,articleId);
 if(!e||a.status!=='published'||e.submitterId!==userId)throw new EditConflict('Правка недоступна или заморожена.');
 if(editable&&e.originalVersion!==e.baseVersion)throw new EditConflict('Исходный материал изменился. Отмени правку и создай новую.');
 if(editable&&!['draft','changes_requested'].includes(e.status))throw new EditConflict(e.status==='under_review'?'Материал уже на проверке.':undefined);
 return e;
}
export async function listEditMedia(db:Reader,editId:string):Promise<MediaItem[]>{
 const r=await db.execute({sql:"SELECT m.id,m.seq,m.sha256,m.width,m.height,m.bytes,em.alt,em.caption FROM article_edit_media em JOIN media_files m ON m.id=em.media_id WHERE em.edit_id=? AND em.removed=0 AND m.deleted_at IS NULL ORDER BY m.seq",args:[editId]});
 return r.rows.map(x=>({id:String(x.id),seq:Number(x.seq),sha256:String(x.sha256),width:Number(x.width),height:Number(x.height),bytes:Number(x.bytes),alt:String(x.alt),caption:String(x.caption)}));
}
function validateMedia(body:string,items:MediaItem[]){
 if(items.length>MEDIA_MAX_ACTIVE)throw new ArticleValidationError('Не более 20 иллюстраций.');
 for(const ref of referencedMedia(body))if(!resolveMediaRef(ref,items))throw new ArticleValidationError('В тексте есть ссылка на недоступную иллюстрацию.');
}
export async function saveEdit(db:Writer,userId:string,articleId:string,version:number,input:DraftInput,editId:string):Promise<ArticleEdit>{
 const data=validateDraft(input),tx=await db.transaction('write');try{
  const e=await requireOwnEdit(tx,userId,articleId);
  if(e.version!==version||e.editId!==editId)throw new EditConflict();
  const rubric=await validateRubric(tx,input.rubricSlug);
  await tx.execute({sql:"UPDATE article_edits SET title=?,subtitle=?,attributed_author_name=?,body=?,rubric_slug=?,source_url=?,source_published_at=?,rights_status=?,version=version+1,updated_at="+clock+" WHERE id=?",args:[data.title,data.subtitle,data.author,data.body,rubric,data.sourceUrl,data.publishedAt,data.rightsStatus,e.editId]});
  const updated=await getEditById(tx,e.editId);if(!updated)throw new EditConflict();
  await tx.commit();return updated;
 }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
async function discardMedia(db:Reader,id:string){
 await db.execute({sql:"UPDATE media_files SET deleted_at="+clock+",pending_edit_id=NULL WHERE id IN (SELECT media_id FROM article_edit_media WHERE edit_id=? AND new_upload=1)",args:[id]});
 await db.execute({sql:"DELETE FROM article_edit_media WHERE edit_id=?",args:[id]});
}
export async function changeEditStatus(db:Writer,userId:string,articleId:string,version:number,action:'submit'|'withdraw'|'discard',editId:string):Promise<ArticleEdit>{
 return inWrite(db,tx=>changeEditStatusIn(tx,userId,articleId,version,action,editId));
}
/** The same change inside a transaction of the caller. */
export async function changeEditStatusIn(tx:Reader,userId:string,articleId:string,version:number,action:'submit'|'withdraw'|'discard',editId:string):Promise<ArticleEdit>{
 const e=await requireOwnEdit(tx,userId,articleId,false);
 if(e.version!==version||e.editId!==editId)throw new EditConflict();
 if(e.status==='under_review')throw new EditConflict('Материал уже на проверке.');
 if(action==='submit'&&!['draft','changes_requested'].includes(e.status)||action==='withdraw'&&e.status!=='submitted'||action==='discard'&&!['draft','changes_requested','submitted'].includes(e.status))throw new EditConflict();
 if(action==='submit'){if(e.originalVersion!==e.baseVersion)throw new EditConflict('Исходный материал изменился. Отмени правку и создай новую.');await validateRubric(tx,e.rubricSlug,true);validateMedia(e.body,await listEditMedia(tx,e.editId));}
 if(action==='discard')await discardMedia(tx,e.editId);
 const status=action==='submit'?'submitted':action==='withdraw'?'draft':'discarded';
 await tx.execute({sql:"UPDATE article_edits SET status=?,submitted_at="+(action==='submit'?clock:"NULL")+",version=version+1,updated_at="+clock+" WHERE id=?",args:[status,e.editId]});
 await audit(tx,userId,articleId,'article.edit.'+action);
 const updated=await getEditById(tx,e.editId);if(!updated)throw new EditConflict();
 return updated;
}
export async function listEditQueue(db:Reader,actorId:string,role:string){
 const current=(await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]})).rows[0]?.role;
 if(!isRole(current)||current!==role||!canModerate(current,'take'))throw new ReviewDenied();
 const r=await db.execute({sql:select+"WHERE e.status IN ('submitted','under_review') AND (?='superuser' OR e.created_by<>?) ORDER BY e.submitted_at,e.id LIMIT 100",args:[role,actorId]});
 return r.rows.map(project);
}
export async function reviewEdit(db:Writer,actorId:string,editId:string,version:number,action:ReviewAction,reason:string,rightsConfirmed=false){
 return inWrite(db,tx=>reviewEditIn(tx,actorId,editId,version,action,reason,rightsConfirmed));
}
/** The same decision inside a transaction of the caller. */
export async function reviewEditIn(tx:Reader,actorId:string,editId:string,version:number,action:ReviewAction,reason:string,rightsConfirmed=false){
 if(!['take','approved','rejected','changes_requested'].includes(action)||!validReason(action,reason))throw new ReviewValidationError();
 const role=(await tx.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]})).rows[0]?.role;
 if(!isRole(role)||!canModerate(role,action))throw new ReviewDenied();
 const e=await getEditById(tx,editId);if(!e)throw new ReviewConflict();
 if(e.submitterId===actorId&&!canPublishOwn(role))throw new ReviewDenied();
 if(e.originalStatus!=='published'||e.version!==version||!['submitted','under_review'].includes(e.status)||action==='take'&&e.status!=='submitted')throw new ReviewConflict();
 if(action==='take'&&e.originalVersion!==e.baseVersion)throw new ReviewConflict();
 if(action==='approved'){
  const current=(await tx.execute({sql:"SELECT * FROM articles WHERE id=?",args:[e.id]})).rows[0];
  if(Number(current?.version)!==e.baseVersion)throw new ReviewConflict();
  if(!['own','permission'].includes(e.rightsStatus))throw new ReviewValidationError('Пока права не уточнены, публиковать нельзя.');
  const before={rightsStatus:String(current.rights_status),attributedAuthor:String(current.attributed_author_name),sourceUrl:current.source_url==null?null:String(current.source_url)};
  if(!rightsConfirmed&&(current.rights_verified_at==null||rightsBasisChanged(before,e)))throw new ReviewValidationError('Подтверди права на публикацию.');
  await validateRubric(tx,e.rubricSlug,true);
  const items=await listEditMedia(tx,editId);validateMedia(e.body,items);
  const used=new Set(referencedMedia(e.body).map(ref=>resolveMediaRef(ref,items)?.id));
  const rows=(await tx.execute({sql:"SELECT * FROM article_edit_media WHERE edit_id=?",args:[editId]})).rows;
  for(const row of rows){
   if(Number(row.removed)===1){
    if(used.has(String(row.media_id)))throw new ReviewValidationError('Удалённая иллюстрация осталась в тексте.');
    await tx.execute({sql:"UPDATE media_files SET deleted_at="+clock+",pending_edit_id=NULL WHERE id=?",args:[row.media_id]});
   }else await tx.execute({sql:"UPDATE media_files SET alt=?,caption=?,pending_edit_id=NULL WHERE id=?",args:[row.alt,row.caption,row.media_id]});
  }
  const count=Number((await tx.execute({sql:"SELECT count(*) n FROM media_files WHERE article_id=? AND deleted_at IS NULL",args:[e.id]})).rows[0].n);
  if(count>MEDIA_MAX_ACTIVE)throw new ReviewValidationError('Не более 20 иллюстраций.');
  await tx.execute({sql:"UPDATE articles SET title=?,subtitle=?,author_id=CASE WHEN attributed_author_name=? THEN author_id ELSE NULL END,attributed_author_name=?,body=?,rubric_slug=?,source_url=?,source_published_at=?,rights_status=?,"+(rightsConfirmed?"rights_verified_at="+clock+",rights_verified_by=?,":"")+"version=version+1,edited_at="+clock+",updated_at="+clock+" WHERE id=?",args:[e.title,e.subtitle,e.attributedAuthor,e.attributedAuthor,e.body,e.rubricSlug,e.sourceUrl,e.publishedAtSource,e.rightsStatus,...(rightsConfirmed?[actorId]:[]),e.id]});
  await tx.execute({sql:"INSERT INTO article_revisions(id,article_id,version,editor_id,title,subtitle,body,rubric_slug,edit_snapshot) VALUES(?,?,?,?,?,?,?,?,?)",args:[randomUUID(),e.id,e.baseVersion+1,actorId,e.title,e.subtitle,e.body,e.rubricSlug,JSON.stringify({before:current,after:e,media:rows})]});
 }
 if(action==='rejected')await discardMedia(tx,editId);
 const status=action==='take'?'under_review':action;
 await tx.execute({sql:"UPDATE article_edits SET status=?,reason=?,version=version+1,updated_at="+clock+",decided_at="+(action==='take'?'NULL':clock)+",decided_by=? WHERE id=?",args:[status,reason.trim()||null,actorId,editId]});
 await audit(tx,actorId,e.id,'article.edit.'+action,reason.trim()||null);
 return {status,version:version+1,articleId:e.id};
}
