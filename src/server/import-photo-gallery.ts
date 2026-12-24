import {createHash,randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {galleryCaption,IMPORT_GALLERY_MAX_BYTES} from '../lib/import-photos.ts';
import {MEDIA_MAX_ACTIVE,MEDIA_TOTAL_CAP,mediaToken,tokenId} from '../lib/media.ts';
import {ImportError,IMAGE_CAPTION_MAX,requireGalleryReplacement} from './article-import.ts';
import {listPublishedMedia,mediaUsage,validateMediaReferences} from './media-service.ts';
import {inspectWebP,MediaError} from './webp.ts';

type Writer=Pick<Client,'transaction'>;
export interface GalleryPhoto{bytes:Uint8Array;caption:string}

/** Keep other lines and embedded gallery positions; place extra frames after the last old one. */
function galleryBody(body:string,seqs:number[]):string{
 const lines=body.split('\n'),marks=seqs.map(s=>mediaToken(s)),last=lines.findLastIndex(l=>!!tokenId(l.trim()));
 if(last<0)return body.trimEnd()+'\n\n'+marks.join('\n');
 let i=0;
 return lines.flatMap((line,index)=>{
  if(!tokenId(line.trim()))return [line];
  if(index===last)return marks.slice(i);
  return i<marks.length?[marks[i++]]:[];
 }).join('\n');
}

/** Validation happens before the transaction; status, ownership and version are checked again in it. */
export async function replaceImportedGallery(db:Writer,actorId:string,articleId:string,input:{sourceUrl:string;version:number;photos:GalleryPhoto[]}):Promise<{count:number;changed:boolean}>{
 if(!Number.isSafeInteger(input.version)||input.version<1)throw new ImportError(400,'Сначала проверь выгрузку.');
 if(!input.photos.length||input.photos.length>MEDIA_MAX_ACTIVE)throw new MediaError(400,'Для замены нужно от 1 до 20 фото.');
 if(input.photos.reduce((n,p)=>n+p.bytes.byteLength,0)>IMPORT_GALLERY_MAX_BYTES)throw new MediaError(413,'Фото одной публикации слишком велики для замены.');
 const unique=new Map<string,GalleryPhoto&{width:number;height:number}>();
 for(const p of input.photos){
  const caption=galleryCaption(p.caption);
  if(caption.length>IMAGE_CAPTION_MAX||caption.includes('\0'))throw new MediaError(400,'Подпись: не более 300 символов.');
  const dims=inspectWebP(p.bytes),sha=createHash('sha256').update(p.bytes).digest('hex');
  if(!unique.has(sha))unique.set(sha,{...p,...dims,caption});
 }
 const tx=await db.transaction('write');
 try{
  const post=await requireGalleryReplacement(tx,actorId,articleId,input.sourceUrl,input.version);
  const active=await listPublishedMedia(tx,articleId);
  const all=(await tx.execute({sql:'SELECT id,seq,sha256,alt,caption,pending_edit_id FROM media_files WHERE article_id=?',args:[articleId]})).rows;
  const byHash=new Map(all.map(r=>[String(r.sha256),r]));
  let seq=Math.max(0,...all.map(r=>Number(r.seq)));
  const next=[...unique].map(([sha,p])=>{
   const old=byHash.get(sha);
   if(old?.pending_edit_id!=null)throw new MediaError(409,'Фото ещё относится к правке. Замена не выполнена.');
   return {sha,p,old,id:old?String(old.id):randomUUID(),seq:old?Number(old.seq):++seq};
  });
  if(seq>9999)throw new MediaError(409,'Исчерпаны номера иллюстраций.');
  const body=galleryBody(post.body,next.map(p=>p.seq));
  if(body===post.body&&active.length===next.length&&next.every(n=>active.some(a=>a.id===n.id&&a.caption===n.p.caption))){
   await tx.commit();return {count:next.length,changed:false};
  }
  const currentBytes=active.reduce((n,p)=>n+p.bytes,0);
  const newBytes=next.reduce((n,p)=>n+p.p.bytes.byteLength,0);
  if(await mediaUsage(tx)-currentBytes+newBytes>MEDIA_TOTAL_CAP)throw new MediaError(409,'Хранилище иллюстраций заполнено.');
  const keep=new Set(next.map(n=>n.id));
  for(const old of active)if(!keep.has(old.id))await tx.execute({sql:"UPDATE media_files SET deleted_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE article_id=? AND id=?",args:[articleId,old.id]});
  for(const n of next){
   if(n.old)await tx.execute({sql:'UPDATE media_files SET deleted_at=NULL,caption=? WHERE article_id=? AND id=?',args:[n.p.caption,articleId,n.id]});
   else await tx.execute({sql:"INSERT INTO media_files(id,seq,sha256,article_id,uploader_id,mime,width,height,bytes,data,caption) VALUES(?,?,?,?,?,'image/webp',?,?,?,?,?)",
    args:[n.id,n.seq,n.sha,articleId,actorId,n.p.width,n.p.height,n.p.bytes.byteLength,Buffer.from(n.p.bytes),n.p.caption]});
  }
  const problem=await validateMediaReferences(tx,articleId,body);
  if(problem)throw new MediaError(409,problem);
  const update=await tx.execute({sql:"UPDATE articles SET body=?,version=version+1,edited_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=? AND version=? AND status='published'",
   args:[body,articleId,post.version]});
  if(update.rowsAffected!==1)throw new ImportError(409,'Материал изменился. Фото не изменены.');
  await tx.execute({sql:'INSERT INTO article_revisions(id,article_id,version,editor_id,title,subtitle,body,rubric_slug) VALUES(?,?,?,?,?,?,?,?)',
   args:[randomUUID(),articleId,post.version+1,actorId,post.title,post.subtitle,body,post.rubricSlug]});
  await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.import_gallery_replaced','article',?,?)",
   args:[randomUUID(),actorId,articleId,`Фото по исправленной выгрузке: ${active.length} → ${next.length}.`]});
  await tx.commit();
  return {count:next.length,changed:true};
 }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
