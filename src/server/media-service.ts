import {createHash,randomUUID} from 'node:crypto';
import type {Client,Row} from '@libsql/client';
import {MEDIA_MAX_ACTIVE,MEDIA_TOTAL_CAP,referencedMedia,resolveMediaRef,type MediaItem} from '../lib/media.ts';
import {MediaError,inspectWebP} from './webp.ts';
import {publicPredicate} from './public-articles.ts';
import {requireOwnEdit,listEditMedia,EditConflict} from './article-edits.ts';
type Reader=Pick<Client,'execute'>;
type Writer=Pick<Client,'transaction'>;
const FIELDS='id,seq,sha256,width,height,bytes,alt,caption';
function project(row:Row):MediaItem{
  return {id:String(row.id),seq:Number(row.seq),sha256:String(row.sha256),width:Number(row.width),height:Number(row.height),bytes:Number(row.bytes),alt:String(row.alt),caption:String(row.caption)};
}
export async function listArticleMedia(db:Reader,articleId:string):Promise<MediaItem[]>{
  const result=await db.execute({sql:'SELECT '+FIELDS+' FROM media_files WHERE article_id=? AND deleted_at IS NULL ORDER BY created_at,id',args:[articleId]});
  return result.rows.map(project);
}
export async function listPublishedMedia(db:Reader,articleId:string):Promise<MediaItem[]>{
  const result=await db.execute({sql:'SELECT '+FIELDS+' FROM media_files WHERE article_id=? AND deleted_at IS NULL AND pending_edit_id IS NULL ORDER BY created_at,id',args:[articleId]});return result.rows.map(project);
}
export async function mediaUsage(db:Reader):Promise<number>{
  return Number((await db.execute('SELECT coalesce(sum(bytes),0) AS n FROM media_files WHERE deleted_at IS NULL')).rows[0].n);
}
export async function requireEditableMedia(db:Reader,actorId:string,articleId:string,editId?:string){
  if(editId){try{const edit=await requireOwnEdit(db,actorId,articleId);if(edit.editId!==editId)throw new EditConflict();return;}catch(e){if(e instanceof EditConflict)throw new MediaError(409,e.message);throw e;}}
  const r=await db.execute({sql:"SELECT a.status FROM articles a JOIN users u ON u.id=a.submitter_id AND u.status='active' WHERE a.id=? AND a.submitter_id=?",args:[articleId,actorId]});
  if(!r.rows[0])throw new MediaError(404,'Материал не найден.');
  if(!['draft','changes_requested'].includes(String(r.rows[0].status)))throw new MediaError(409,'Материал сейчас нельзя редактировать.');
}
async function audit(db:Reader,actorId:string,articleId:string,event:string,mediaId:string){
  await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'article',?,?)",args:[randomUUID(),actorId,event,articleId,mediaId]});
}
export async function uploadMedia(db:Writer,actorId:string,articleId:string,bytes:Uint8Array,editId?:string):Promise<{item:MediaItem;duplicate:boolean}>{
  const dims=inspectWebP(bytes),sha=createHash('sha256').update(bytes).digest('hex'),tx=await db.transaction('write');
  try{
    await requireEditableMedia(tx,actorId,articleId,editId);
    const existing=(await tx.execute({sql:'SELECT '+FIELDS+',deleted_at FROM media_files WHERE article_id=? AND sha256=?',args:[articleId,sha]})).rows[0];
    if(editId){
      const old=existing?(await tx.execute({sql:'SELECT * FROM article_edit_media WHERE edit_id=? AND media_id=?',args:[editId,existing.id]})).rows[0]:null;
      if(old&&Number(old.removed)===0&&existing?.deleted_at===null){const item=(await listEditMedia(tx,editId)).find(x=>x.id===String(existing.id));if(!item)throw new MediaError(409,'Иллюстрация недоступна.');await tx.commit();return {item,duplicate:true};}
      if((await listEditMedia(tx,editId)).length>=MEDIA_MAX_ACTIVE)throw new MediaError(409,'В одном материале можно хранить не более 20 иллюстраций.');
      if(old&&existing?.deleted_at===null){await tx.execute({sql:'UPDATE article_edit_media SET removed=0 WHERE edit_id=? AND media_id=?',args:[editId,existing.id]});const item=(await listEditMedia(tx,editId)).find(x=>x.id===String(existing.id));if(!item)throw new MediaError(409,'Иллюстрация недоступна.');await tx.commit();return {item,duplicate:true};}
    }else if(existing&&existing.deleted_at===null){await tx.commit();return {item:project(existing),duplicate:true};}
    const count=Number((await tx.execute({sql:'SELECT count(*) n FROM media_files WHERE article_id=? AND deleted_at IS NULL',args:[articleId]})).rows[0].n);
    if(!editId&&count>=MEDIA_MAX_ACTIVE)throw new MediaError(409,'В одном материале можно хранить не более 20 иллюстраций.');
    if(await mediaUsage(tx)+bytes.length>MEDIA_TOTAL_CAP)throw new MediaError(409,'Хранилище иллюстраций заполнено. Обратись в редакцию.');
    const id=existing?String(existing.id):randomUUID();
    if(existing)await tx.execute({sql:'UPDATE media_files SET deleted_at=NULL WHERE id=?',args:[id]});
    else{
      // Next figure number in this article; numbers of deleted images are not reused.
      const seq=Number((await tx.execute({sql:'SELECT coalesce(max(seq),0)+1 n FROM media_files WHERE article_id=?',args:[articleId]})).rows[0].n);
      await tx.execute({sql:"INSERT INTO media_files(id,seq,sha256,article_id,uploader_id,mime,width,height,bytes,data) VALUES(?,?,?,?,?,'image/webp',?,?,?,?)",args:[id,seq,sha,articleId,actorId,dims.width,dims.height,bytes.length,Buffer.from(bytes)]});
    }
    if(editId){await tx.execute({sql:'UPDATE media_files SET pending_edit_id=? WHERE id=?',args:[editId,id]});await tx.execute({sql:"INSERT INTO article_edit_media(edit_id,media_id,alt,caption,new_upload) SELECT ?,id,alt,caption,1 FROM media_files WHERE id=? ON CONFLICT(edit_id,media_id) DO UPDATE SET removed=0",args:[editId,id]});}
    await audit(tx,actorId,articleId,'media.uploaded',id);
    const row=(await tx.execute({sql:'SELECT '+FIELDS+' FROM media_files WHERE id=?',args:[id]})).rows[0];
    await tx.commit();return {item:project(row),duplicate:!!existing};
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
function text(value:unknown,max:number):string{
  if(typeof value!=='string'||value.length>max||value.includes('\0'))throw new MediaError(400,'Описание и подпись: не более 300 символов.');
  return value.normalize('NFC').trim();
}
export async function updateMedia(db:Writer,actorId:string,articleId:string,id:string,alt:unknown,caption:unknown,editId?:string):Promise<MediaItem>{
  const a=text(alt,300),c=text(caption,300),tx=await db.transaction('write');
  try{
    await requireEditableMedia(tx,actorId,articleId,editId);
    if(editId){
      const result=await tx.execute({sql:'UPDATE article_edit_media SET alt=?,caption=? WHERE edit_id=? AND media_id=? AND removed=0',args:[a,c,editId,id]});
      if(result.rowsAffected!==1)throw new MediaError(404,'Иллюстрация не найдена.');
      const item=(await listEditMedia(tx,editId)).find(x=>x.id===id);if(!item)throw new MediaError(404,'Иллюстрация не найдена.');
      await audit(tx,actorId,articleId,'media.updated',id);await tx.commit();return item;
    }
    const r=await tx.execute({sql:'UPDATE media_files SET alt=?,caption=? WHERE article_id=? AND id=? AND deleted_at IS NULL',args:[a,c,articleId,id]});
    if(r.rowsAffected!==1)throw new MediaError(404,'Иллюстрация не найдена.');
    await audit(tx,actorId,articleId,'media.updated',id);
    const row=(await tx.execute({sql:'SELECT '+FIELDS+' FROM media_files WHERE id=?',args:[id]})).rows[0];
    await tx.commit();return project(row);
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
export async function deleteMedia(db:Writer,actorId:string,articleId:string,id:string,editId?:string):Promise<void>{
  const tx=await db.transaction('write');
  try{
    await requireEditableMedia(tx,actorId,articleId,editId);
    if(editId){
      const r=await tx.execute({sql:'UPDATE article_edit_media SET removed=1 WHERE edit_id=? AND media_id=? AND removed=0',args:[editId,id]});
      if(r.rowsAffected!==1)throw new MediaError(404,'Иллюстрация не найдена.');
      await audit(tx,actorId,articleId,'media.removed',id);await tx.commit();return;
    }
    const r=await tx.execute({sql:"UPDATE media_files SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE article_id=? AND id=? AND deleted_at IS NULL",args:[articleId,id]});
    if(r.rowsAffected!==1)throw new MediaError(404,'Иллюстрация не найдена.');
    await audit(tx,actorId,articleId,'media.removed',id);await tx.commit();
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
export async function validateMediaReferences(db:Reader,articleId:string,body:string):Promise<string|null>{
  const refs=new Set(referencedMedia(body));if(!refs.size)return null;
  const items=await listArticleMedia(db,articleId);
  for(const ref of refs){const item=resolveMediaRef(ref,items);
    if(!item)return 'В тексте есть ссылка на недоступную иллюстрацию.';
  }return null;
}
/** The only BLOB-serving query. All other projections enumerate metadata. */
export async function serveMedia(db:Reader,sha:string,viewerId:string|null,publicEnabled:boolean):Promise<Response>{
  const base={'X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'",'Cache-Control':'private, no-store'};
  const missing=()=>new Response(null,{status:404,headers:base});
  if(!/^[0-9a-f]{64}$/.test(sha))return missing();
  const r=await db.execute({sql:`WITH candidates AS (
      SELECT m.id,m.article_id,a.submitter_id,CASE WHEN ?=1 AND m.pending_edit_id IS NULL AND ${publicPredicate}
        AND (instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис:'||m.id||']]'||char(10))>0
          OR instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис. '||m.seq||']]'||char(10))>0
          OR instr(char(10)||replace(a.body,char(13)||char(10),char(10))||char(10),char(10)||'[[рис.'||m.seq||']]'||char(10))>0)
        THEN 1 ELSE 0 END AS is_public
      FROM media_files m JOIN articles a ON a.id=m.article_id WHERE m.sha256=? AND m.deleted_at IS NULL
    ), eligible AS (
      SELECT c.id,c.article_id,c.is_public FROM candidates c
      WHERE c.is_public=1 OR EXISTS(SELECT 1 FROM users u WHERE u.id=? AND u.status='active'
        AND (u.id=c.submitter_id OR u.role IN ('moderator','admin','superuser')))
    )
    SELECT m.data,e.is_public,(SELECT group_concat(article_id) FROM eligible WHERE is_public=1) AS public_articles
    FROM eligible e JOIN media_files m ON m.id=e.id ORDER BY e.is_public DESC,e.id LIMIT 1`,args:[publicEnabled?1:0,sha,viewerId]});
  const row=r.rows[0];if(!row)return missing();
  const data=row.data;if(!(data instanceof ArrayBuffer)&&!ArrayBuffer.isView(data))throw new Error('Invalid stored BLOB');
  const bytes=data instanceof ArrayBuffer?new Uint8Array(data):new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
  const headers=new Headers({...base,'Content-Type':'image/webp','ETag':'"'+sha+'"','Content-Length':String(bytes.byteLength)});
  if(Number(row.is_public)===1){
    const tags=[...new Set(String(row.public_articles).split(',').map(id=>'article-'+id))];
    headers.set('Cache-Control','public, max-age=3600');
    headers.set('Vercel-CDN-Cache-Control','public, s-maxage=86400');
    headers.set('Vercel-Cache-Tag',tags.length>128?[...tags.slice(0,127),'media-overflow'].join(','):tags.join(','));
  }
  return new Response(new Uint8Array(bytes),{status:200,headers});
}
