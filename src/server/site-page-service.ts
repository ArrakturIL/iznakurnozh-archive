import type {Client,Row} from '@libsql/client';
import {randomUUID} from 'node:crypto';
import {can,isRole} from './roles.ts';
import {EDITABLE_PAGES,isPageSlug,PAGE_TITLE_MAX,PAGE_BODY_MAX,PAGE_CONFLICT,type PageSlug} from '../lib/site-pages.ts';
type Reader=Pick<Client,'execute'>;
export class PageError extends Error{
  readonly status:number;
  constructor(status:number,message:string){super(message);this.status=status;this.name='PageError';}
}
export interface SitePage{slug:PageSlug;title:string;body:string;version:number;updatedAt:string|null;updatedBy:string|null}
export interface PageRevision{version:number;title:string;body:string;createdAt:string|null;author:string|null}
const nullable=(v:unknown)=>v==null?null:String(v);
const project=(slug:PageSlug,r:Row):SitePage=>({slug,title:String(r.title),body:String(r.body),version:Number(r.version),updatedAt:nullable(r.updated_at),updatedBy:nullable(r.updated_by)});
export async function readSitePage(db:Reader,slug:PageSlug):Promise<SitePage|null>{
 const r=await db.execute({sql:'SELECT title,body,version,updated_at,updated_by FROM site_pages WHERE slug=?',args:[slug]});
 return r.rows[0]?project(slug,r.rows[0]):null;
}
export async function publicSitePage(db:Reader|null,slug:PageSlug):Promise<SitePage>{
 try{if(db){const page=await readSitePage(db,slug);if(page)return page;}}catch{/* Public fallback is intentionally independent of database availability. */}
 const {title,body}=EDITABLE_PAGES[slug];return {slug,title,body,version:1,updatedAt:null,updatedBy:null};
}
async function requireEditor(db:Reader,id:string){
 const r=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[id]});
 const role=r.rows[0]?.role;if(!isRole(role)||!can(role,'pages:edit'))throw new PageError(403,'Недостаточно прав.');
}
/** Page as the editor sees it: the stored row, or the built-in text as version 1 until the first save. */
export async function editableSitePage(db:Reader,slug:PageSlug):Promise<SitePage>{
 const page=await readSitePage(db,slug);if(page)return page;
 const {title,body}=EDITABLE_PAGES[slug];return {slug,title,body,version:1,updatedAt:null,updatedBy:null};
}
export async function pageHistory(db:Reader,actorId:string,slug:PageSlug):Promise<PageRevision[]>{
 await requireEditor(db,actorId);
 const r=await db.execute({sql:'SELECT r.version,r.title,r.body,r.created_at,u.login AS author FROM site_page_revisions r LEFT JOIN users u ON u.id=r.created_by WHERE r.slug=? ORDER BY r.version DESC',args:[slug]});
 if(!r.rows.length){const {title,body}=EDITABLE_PAGES[slug];return [{version:1,title,body,createdAt:null,author:null}];}
 return r.rows.map(x=>({version:Number(x.version),title:String(x.title),body:String(x.body),createdAt:String(x.created_at),author:nullable(x.author)}));
}
/** A page added in code has no row yet: store its built-in text as version 1, exactly like the 0008 seed. */
async function materializeDefault(tx:Reader,slug:PageSlug){
 const {title,body}=EDITABLE_PAGES[slug];
 await tx.execute({sql:'INSERT OR IGNORE INTO site_pages(slug,title,body) VALUES(?,?,?)',args:[slug,title,body]});
 await tx.execute({sql:"INSERT OR IGNORE INTO site_page_revisions(id,slug,version,title,body,created_at,created_by) SELECT 'seed-'||slug||'-1',slug,version,title,body,updated_at,updated_by FROM site_pages WHERE slug=? AND version=1",args:[slug]});
}
export async function changeSitePage(db:Pick<Client,'transaction'>,actorId:string,slug:unknown,expected:unknown,change:{title:unknown;body:unknown}|{revertTo:unknown}):Promise<SitePage>{
 if(!isPageSlug(slug))throw new PageError(404,'Страница не найдена.');
 if(typeof expected!=='number'||!Number.isSafeInteger(expected)||expected<1)throw new PageError(400,'Неверная версия.');
 const tx=await db.transaction('write');
 try{
  await requireEditor(tx,actorId);
  await materializeDefault(tx,slug);
  const current=await readSitePage(tx,slug);
  if(!current)throw new PageError(404,'Страница не найдена.');
  if(current.version!==expected)throw new PageError(409,PAGE_CONFLICT);
  let title:unknown,body:unknown,event='page.updated',description='Версия '+(expected+1);
  if('revertTo' in change){
   if(typeof change.revertTo!=='number'||!Number.isSafeInteger(change.revertTo)||change.revertTo<1)throw new PageError(400,'Неверная редакция.');
   const r=await tx.execute({sql:'SELECT title,body FROM site_page_revisions WHERE slug=? AND version=?',args:[slug,change.revertTo]});
   if(!r.rows[0])throw new PageError(404,'Редакция не найдена.');
   ({title,body}=r.rows[0]);event='page.reverted';description='Версия '+change.revertTo+' → '+(expected+1);
  }else({title,body}=change);
  if(typeof title!=='string'||typeof body!=='string'||!title.trim()||!body.trim()||title.length>PAGE_TITLE_MAX||body.length>PAGE_BODY_MAX||title.includes('\0')||body.includes('\0'))throw new PageError(400,'Заполните заголовок (до 150 символов) и текст (до 20 000 символов).');
  const version=expected+1,now=new Date().toISOString();
  const r=await tx.execute({sql:'UPDATE site_pages SET title=?,body=?,version=?,updated_at=?,updated_by=? WHERE slug=? AND version=?',args:[title.trim(),body,version,now,actorId,slug,expected]});
  if(r.rowsAffected!==1)throw new PageError(409,PAGE_CONFLICT);
  await tx.execute({sql:'INSERT INTO site_page_revisions(id,slug,version,title,body,created_at,created_by) VALUES(?,?,?,?,?,?,?)',args:[randomUUID(),slug,version,title.trim(),body,now,actorId]});
  await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,'site_page',?,?)",args:[randomUUID(),actorId,event,slug,description]});
  await tx.commit();return {slug,title:title.trim(),body,version,updatedAt:now,updatedBy:actorId};
 }catch(e){await tx.rollback().catch(()=>{});throw e;}
}
