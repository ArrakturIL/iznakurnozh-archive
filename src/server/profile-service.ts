/** Member dossiers belong to users; public attribution requires an explicit authors.linked_user_id. */
import { createHash, randomUUID } from 'node:crypto';
import {DEFAULT_STAMP_COLOR,isStampColor} from '../lib/stamp-inks.ts';
import type { Client } from '@libsql/client';
import {compareAuthors} from '../lib/author-directory.ts';
import { can, isRole, type Role } from './roles.ts';
import {archiveAuthorAliasesReady} from './facebook-authors.ts';
import {
  defaultProfileSlug, validateProfile, type ProfileInput, type ProfileAvatar, type ProfileLink,
  ProfileValidationError,
} from './profile-validation.ts';

export class ProfileConflict extends Error {
  constructor(message = 'Профиль изменён в другом окне. Обнови страницу.') { super(message); this.name = 'ProfileConflict'; }
}
export class ProfileDenied extends Error {
  constructor(message = 'Недостаточно прав.') { super(message); this.name = 'ProfileDenied'; }
}
export interface OwnProfile extends ProfileInput {
  login: string;
  role: Role;
  joinedAt: string;
  slugChangedAt: string | null;
  hiddenReason: string | null;
  hidden: boolean;
  updatedAt: string | null;
}
export interface PublicProfile {
  userId: string;
  slug: string;
  name: string;
  position: string;
  occupation: string;
  location: string;
  bio: string;
  links: ProfileLink[];
  avatar: ProfileAvatar;
  role: Role;
  joinedAt: string;
  hidden: boolean;
  showEmail: boolean;
  count: number;
  years: string[];
  firstPublication: string | null;
  articles: {id:string;title:string;rubricLabel:string;publishedAt:string}[];
}
const avatarDefault: ProfileAvatar = { initials: '', color: DEFAULT_STAMP_COLOR, emblem: 'none' };
function decodeLinks(value: unknown): ProfileLink[] {
  try { const v: unknown = JSON.parse(String(value)); return Array.isArray(v) ? v as ProfileLink[] : []; }
  catch { return []; }
}
function decodeAvatar(value: unknown): ProfileAvatar {
  try {
    const v: unknown = JSON.parse(String(value));
    if (!v || typeof v !== 'object' || Array.isArray(v)) return avatarDefault;
    const a = v as Partial<ProfileAvatar>;
    return {
      initials:typeof a.initials==='string'?a.initials:avatarDefault.initials,
      color:isStampColor(a.color)?a.color:DEFAULT_STAMP_COLOR,
      emblem:a.emblem??avatarDefault.emblem,
    };
  } catch { return avatarDefault; }
}
async function slugTaken(db: Pick<Client,'execute'>, slug: string, userId: string): Promise<boolean> {
  const res = await db.execute({
    sql: 'SELECT 1 AS found FROM profiles WHERE slug = ? COLLATE NOCASE AND user_id != ? ' +
      'UNION ALL SELECT 1 FROM slug_redirects WHERE old_slug = ? COLLATE NOCASE LIMIT 1',
    args: [slug,userId,slug],
  });
  return res.rows.length !== 0;
}
export async function suggestProfileSlug(db: Pick<Client,'execute'>, login: string, userId: string): Promise<string> {
  const base = defaultProfileSlug(login);
  if (!await slugTaken(db,base,userId)) return base;
  for (let n=2;n<10000;n++) {
    const suffix = '-' + n;
    const slug = base.slice(0,40-suffix.length).replace(/-+$/,'') + suffix;
    if (!await slugTaken(db,slug,userId)) return slug;
  }
  throw new ProfileConflict('Свободный адрес профиля не найден.');
}
export async function getOwnProfile(db: Pick<Client,'execute'>, userId:string):Promise<OwnProfile|null> {
  const res = await db.execute({
    sql: "SELECT u.login,u.role,u.created_at AS joined_at,p.* FROM users u LEFT JOIN profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' LIMIT 1",
    args:[userId],
  });
  const row=res.rows[0];
  if (!row || !isRole(row.role)) return null;
  const version=row.user_id===null?0:Number(row.version);
  return {
    login:String(row.login),role:row.role,joinedAt:String(row.joined_at),
    displayName:row.display_name===null?'':String(row.display_name),
    slug:row.slug===null?await suggestProfileSlug(db,String(row.login),userId):String(row.slug),
    position:row.position===null?'':String(row.position),
    occupation:row.occupation===null?'':String(row.occupation),
    location:row.location===null?'':String(row.location),
    bio:row.bio===null?'':String(row.bio),
    links:row.links_json===null?[]:decodeLinks(row.links_json),
    avatar:row.avatar_json===null?avatarDefault:decodeAvatar(row.avatar_json),
    showEmail:Number(row.show_email)===1,
    version, slugChangedAt:row.slug_changed_at===null?null:String(row.slug_changed_at),
    hiddenReason:row.hidden_reason===null?null:String(row.hidden_reason),
    hidden:row.hidden_by_staff_at!==null,updatedAt:row.updated_at===null?null:String(row.updated_at),
  };
}
export async function saveProfile(db: Pick<Client,'transaction'|'execute'>, actorId:string, untrusted:unknown, now=new Date()):Promise<OwnProfile> {
  const input=validateProfile(untrusted);
  const tx=await db.transaction('write');
  try {
    const user=await tx.execute({sql:"SELECT login FROM users WHERE id=? AND status='active' LIMIT 1",args:[actorId]});
    if (!user.rows[0]) throw new ProfileDenied();
    const oldResult=await tx.execute({sql:'SELECT slug,version,slug_changed_at FROM profiles WHERE user_id=? LIMIT 1',args:[actorId]});
    const old=oldResult.rows[0];
    if (input.version !== (old?Number(old.version):0)) throw new ProfileConflict();
    if ((/^member-[a-f0-9]{24}$/.test(input.slug)&&(!old||String(old.slug)!==input.slug))||await slugTaken(tx,input.slug,actorId)) throw new ProfileConflict('Адрес профиля уже занят.');
    const changed=!!old && String(old.slug)!==input.slug;
    if (changed && old.slug_changed_at &&
        now.getTime()-new Date(String(old.slug_changed_at)).getTime() < 30*86400000)
      throw new ProfileConflict('Адрес профиля можно менять один раз в 30 дней.');
    const values=[input.displayName,input.slug,input.position,input.occupation,input.location,input.bio,
      JSON.stringify(input.links),JSON.stringify(input.avatar),input.showEmail?1:0];
    const iso=now.toISOString();
    if (old) {
      const result=await tx.execute({
        sql:'UPDATE profiles SET display_name=?,slug=?,position=?,occupation=?,location=?,bio=?,links_json=?,avatar_json=?,show_email=?,' +
          'slug_changed_at=CASE WHEN ?=1 THEN ? ELSE slug_changed_at END,version=version+1,updated_at=? WHERE user_id=? AND version=?',
        args:[...values,changed?1:0,iso,iso,actorId,input.version],
      });
      if (result.rowsAffected!==1) throw new ProfileConflict();
      if (changed) await tx.execute({
        sql:'INSERT INTO slug_redirects(old_slug,user_id) VALUES(?,?)',
        args:[String(old.slug),actorId],
      });
    } else {
      await tx.execute({
        sql:'INSERT INTO profiles(user_id,display_name,slug,position,occupation,location,bio,links_json,avatar_json,show_email,version) VALUES(?,?,?,?,?,?,?,?,?,?,1)',
        args:[actorId,...values],
      });
    }
    await tx.execute({
      sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
      args:[randomUUID(),actorId,'profile.updated','user',actorId,null],
    });
    if (changed) await tx.execute({
      sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
      args:[randomUUID(),actorId,'profile.slug_changed','user',actorId,null],
    });
    await tx.commit();
  } catch (error) { await tx.rollback().catch(()=>{}); throw error; }
  const result=await getOwnProfile(db,actorId);
  if (!result) throw new ProfileConflict('Профиль временно недоступен.');
  return result;
}
function articleVisiblePredicate(alias='a'): string {
  return alias+".status='published' AND "+alias+".rights_verified_at IS NOT NULL AND "+
    alias+".rights_verified_by IS NOT NULL AND "+alias+".published_at IS NOT NULL";
}
/** Separate stable address for members who have not chosen a profile address. */
export function memberSlug(id:string):string {
  return 'member-'+createHash('sha256').update(id).digest('hex').slice(0,24);
}

/** Public dossiers are independent of publication. Article attribution still requires a link. */
export async function publicDossierForUser(db: Pick<Client,'execute'>,userId:string):Promise<PublicProfile|null> {
  const user=await db.execute({
    sql:"SELECT u.id,u.login,u.role,u.created_at,p.slug,p.display_name,p.position,p.occupation,p.location,p.bio,"+
      "p.links_json,p.avatar_json,p.hidden_by_staff_at,p.show_email FROM users u "+
      "LEFT JOIN profiles p ON p.user_id=u.id "+
      "WHERE u.id=? AND u.status='active' LIMIT 1",args:[userId],
  });
  const row=user.rows[0];
  if (!row || !isRole(row.role)) return null;
  const articles=await db.execute({
    sql:'SELECT a.id,a.title,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label,a.published_at,coalesce(a.source_published_at,a.published_at) AS dated FROM articles a '+
      'JOIN authors au ON au.id=a.author_id WHERE au.linked_user_id=? AND '+articleVisiblePredicate('a')+
      ' ORDER BY a.published_at DESC,a.id DESC',
    args:[userId],
  });
  const hidden=row.hidden_by_staff_at!==null;
  const name=!hidden && row.display_name?String(row.display_name):String(row.login);
  const items=articles.rows.map(a=>({id:String(a.id),title:String(a.title),rubricLabel:String(a.rubric_label ?? 'Без рубрики'),publishedAt:String(a.published_at)}));
  const years=[...new Set(articles.rows.map(a=>String(a.dated).slice(0,4)))].sort();
  const dates=articles.rows.map(a=>String(a.dated)).sort();
  return {
    userId,slug:row.slug?String(row.slug):defaultProfileSlug(String(row.login)),
    name,role:row.role,joinedAt:String(row.created_at),hidden,showEmail:!hidden && Number(row.show_email)===1,
    position:hidden?'':String(row.position??''),occupation:hidden?'':String(row.occupation??''),
    location:hidden?'':String(row.location??''),bio:hidden?'':String(row.bio??''),
    links:hidden?[]:decodeLinks(row.links_json??'[]'),
    avatar:hidden?avatarDefault:decodeAvatar(row.avatar_json??'{}'),
    count:hidden?0:items.length,years:hidden?[]:years,firstPublication:hidden?null:(dates[0]??null),
    articles:hidden?[]:items,
  };
}
export interface PublicDossierResult { profile:PublicProfile; redirect:string|null }
export async function getPublicDossier(db:Pick<Client,'execute'>,slug:string):Promise<PublicDossierResult|null> {
  if (!/^[a-z0-9-]{3,40}$/.test(slug)) return null;
  const stable=/^member-[a-f0-9]{24}$/.test(slug);
  const matched=await db.execute({
    sql:"SELECT user_id,slug FROM profiles WHERE slug=? COLLATE NOCASE LIMIT 1",
    args:[slug],
  });
  if (matched.rows[0]) {
    const profile=await publicDossierForUser(db,String(matched.rows[0].user_id));
    return profile?{profile,redirect:profile.slug===slug?null:profile.slug}:null;
  }
  const previous=await db.execute({
    sql:'SELECT user_id FROM slug_redirects WHERE old_slug=? COLLATE NOCASE LIMIT 1',args:[slug],
  });
  if (previous.rows[0]) {
    const profile=await publicDossierForUser(db,String(previous.rows[0].user_id));
    return profile?{profile,redirect:profile.slug}:null;
  }
  const fallback=await db.execute({sql:"SELECT u.id,u.login,p.slug FROM users u "+
    "LEFT JOIN profiles p ON p.user_id=u.id WHERE u.status='active'"+(stable?'':' AND p.user_id IS NULL')});
  const candidates=fallback.rows.filter(row=>stable
    ?memberSlug(String(row.id))===slug:defaultProfileSlug(String(row.login))===slug);
  if(candidates.length!==1)return null;
  const row=candidates[0];
  const profile=await publicDossierForUser(db,String(row.id));
  if(!profile)return null;
  if(stable&&!row.slug)return {profile:{...profile,slug},redirect:null};
  return {profile,redirect:profile.slug===slug?null:profile.slug};
}
export async function authorForPublishedArticle(db:Pick<Client,'execute'>, articleId:string):Promise<PublicProfile|null> {
  const result=await db.execute({
    sql:'SELECT au.linked_user_id FROM articles a JOIN authors au ON au.id=a.author_id '+
      'WHERE a.id=? AND '+articleVisiblePredicate('a')+' AND au.linked_user_id IS NOT NULL LIMIT 1',
    args:[articleId],
  });
  if (!result.rows[0]) return null;
  const profile=await publicDossierForUser(db,String(result.rows[0].linked_user_id));
  return profile && !profile.hidden?profile:null;
}
export interface PublicAuthorCard { name:string;slug:string|null;position:string;initials:string;color:ProfileAvatar['color'];emblem:ProfileAvatar['emblem'];count:number;linked:boolean;hidden:boolean }
export interface ArchiveAuthorDossier {
  name:string; slug:string; articles:{id:string;title:string;rubricLabel:string;publishedAt:string}[];
}
export function archiveAuthorSlug(name:string,id:string):string {
  const suffix=id.replace(/[^a-z0-9]/gi,'').slice(-6).toLowerCase() || 'archive';
  return 'archive-'+defaultProfileSlug(name).slice(0,26).replace(/-+$/,'')+'-'+suffix;
}
/** Keep old public archive-card URLs usable without exposing unpublished material. */
export async function getArchiveAuthorRedirect(db:Pick<Client,'execute'>,slug:string):Promise<string|null> {
  if (!/^archive-[a-z0-9-]{2,57}$/.test(slug)||!await archiveAuthorAliasesReady(db)) return null;
  const result=await db.execute({
    sql:'SELECT au.id,au.display_name FROM archive_author_aliases alias JOIN authors au ON au.id=alias.author_id '+
      'WHERE alias.previous_slug=? AND au.linked_user_id IS NULL AND EXISTS(SELECT 1 FROM articles a WHERE a.author_id=au.id AND '+
      articleVisiblePredicate('a')+') LIMIT 1',args:[slug],
  });
  const row=result.rows[0];
  if(!row)return null;
  const target=archiveAuthorSlug(String(row.display_name),String(row.id));
  return target!==slug?target:null;
}
export async function getArchiveOnlyDossier(db:Pick<Client,'execute'>,slug:string):Promise<ArchiveAuthorDossier|null> {
  if (!/^[a-z0-9-]{3,65}$/.test(slug) || !slug.startsWith('archive-')) return null;
  const authors=await db.execute({
    sql:'SELECT id,display_name FROM authors WHERE linked_user_id IS NULL',
  });
  for(const row of authors.rows) {
    const id=String(row.id),name=String(row.display_name);
    if (archiveAuthorSlug(name,id)!==slug) continue;
    const articles=await db.execute({
      sql:'SELECT a.id,a.title,(SELECT label FROM rubrics WHERE slug=a.rubric_slug) AS rubric_label,a.published_at FROM articles a WHERE a.author_id=? AND '+
        articleVisiblePredicate('a')+' ORDER BY a.published_at DESC',args:[id],
    });
    if (!articles.rows.length) return null;
    return {name,slug,articles:articles.rows.map(a=>({
      id:String(a.id),title:String(a.title),rubricLabel:String(a.rubric_label ?? 'Без рубрики'),publishedAt:String(a.published_at),
    }))};
  }
  return null;
}

export async function listPublicAuthorCards(db:Pick<Client,'execute'>):Promise<PublicAuthorCard[]> {
  const res=await db.execute({
    sql:'SELECT CASE WHEN au.id IS NULL OR au.linked_user_id IS NOT NULL THEN a.attributed_author_name ELSE au.display_name END AS archive_name,au.id AS archive_author_id,au.display_name AS archive_display_name,au.linked_user_id,u.login,u.status AS user_status,'+
      'p.slug,p.display_name,p.position,p.avatar_json,p.hidden_by_staff_at,COUNT(*) AS n FROM articles a '+
      'LEFT JOIN authors au ON au.id=a.author_id '+
      'LEFT JOIN users u ON u.id=au.linked_user_id '+
      'LEFT JOIN profiles p ON p.user_id=u.id WHERE '+articleVisiblePredicate('a')+
      ' GROUP BY CASE WHEN au.id IS NULL OR au.linked_user_id IS NOT NULL THEN a.attributed_author_name ELSE au.display_name END,au.id,au.display_name,au.linked_user_id,u.login,p.slug,p.display_name,p.position,p.avatar_json,p.hidden_by_staff_at',
  });
  return res.rows.map(row=>{
    const linked=!!row.linked_user_id && row.user_status==='active';
    const hidden=!!row.hidden_by_staff_at;
    const name=linked && !hidden?(row.display_name?String(row.display_name):String(row.login)):String(row.archive_name);
    const slug=linked?(row.slug?String(row.slug):defaultProfileSlug(String(row.login))):
      (row.archive_author_id?archiveAuthorSlug(String(row.archive_display_name),String(row.archive_author_id)):null);
    const avatar=linked&&!hidden?decodeAvatar(row.avatar_json??'{}'):avatarDefault;
    return {name,slug,position:linked&&!hidden?String(row.position??''):'',
      initials:avatar.initials||name.split(/\s+/u).map(p=>p[0]??'').slice(0,2).join('').toUpperCase(),
      color:avatar.color,emblem:avatar.emblem,count:Number(row.n),linked,hidden};
  }).sort((a,b)=>compareAuthors(a.name,b.name));
}
export type RegisterCategory='author'|'member'|'staff';
export type RegisterCard=PublicAuthorCard & {category:RegisterCategory};
export async function listPublicRegisterCards(db:Pick<Client,'execute'>):Promise<RegisterCard[]> {
  const [archive,members]=await Promise.all([
    listPublicAuthorCards(db),
    db.execute({sql:"SELECT u.id,u.login,u.role,p.slug,p.display_name,p.position,p.avatar_json,"+
      "(SELECT COUNT(*) FROM authors au JOIN articles a ON a.author_id=au.id "+
      "WHERE au.linked_user_id=u.id AND "+articleVisiblePredicate('a')+") AS n "+
      "FROM users u LEFT JOIN profiles p ON p.user_id=u.id "+
      "WHERE u.status='active' AND p.hidden_by_staff_at IS NULL"}),
  ]);
  const archived=archive.filter(card=>!card.linked).map(card=>({...card,category:'author' as const}));
  const accounts=members.rows.map((row):RegisterCard=>{
    const name=String(row.display_name||row.login),count=Number(row.n);
    const avatar=decodeAvatar(row.avatar_json??'{}');
    return {name,slug:row.slug?String(row.slug):memberSlug(String(row.id)),position:String(row.position??''),
      initials:avatar.initials||name.split(/\s+/u).map(part=>part[0]??'').slice(0,2).join('').toUpperCase(),
      color:avatar.color,emblem:avatar.emblem,count,linked:true,hidden:false,
      category:row.role!=='user'?'staff':count>0?'author':'member'};
  });
  return [...archived,...accounts].sort((a,b)=>compareAuthors(a.name,b.name)||(a.slug??'').localeCompare(b.slug??''));
}
/** Email is fetched in this separate query; never join it into a profile or page response. */
export async function revealPublicEmail(db:Pick<Client,'execute'>,slug:string):Promise<string|null> {
  const dossier=await getPublicDossier(db,slug);
  if (!dossier || dossier.redirect || dossier.profile.hidden) return null;
  const res=await db.execute({
    sql:"SELECT u.email FROM users u "+
      "JOIN profiles p ON p.user_id=u.id WHERE u.id=? AND u.status='active' AND p.show_email=1 LIMIT 1",
    args:[dossier.profile.userId],
  });
  return res.rows[0]?String(res.rows[0].email):null;
}
export async function moderateProfile(
  db:Pick<Client,'transaction'>,actorId:string,targetId:string,action:'hide'|'restore',reason:string,
):Promise<void> {
  if (typeof targetId!=='string' || targetId.length===0 || targetId.length>64 || typeof reason!=='string' ||
      (action==='hide' && (reason.trim().length<5 || reason.length>1000)) || reason.length>1000)
    throw new ProfileValidationError('Укажи причину (5–1000 символов).','reason');
  const tx=await db.transaction('write');
  try {
    const a=await tx.execute({sql:"SELECT role FROM users WHERE id=? AND status='active' LIMIT 1",args:[actorId]});
    const actor=a.rows[0]?.role;
    const t=await tx.execute({
      sql:'SELECT u.role,p.hidden_by_staff_at FROM users u JOIN profiles p ON p.user_id=u.id WHERE u.id=? LIMIT 1',
      args:[targetId],
    });
    if (!isRole(actor) || !can(actor,'article:review') || !t.rows[0] ||
        (t.rows[0].role==='superuser' && actor!=='superuser') || actorId===targetId)
      throw new ProfileDenied();
    const hidden=t.rows[0].hidden_by_staff_at!==null;
    if (hidden===(action==='hide')) throw new ProfileConflict('Состояние профиля уже изменилось.');
    if (action==='hide') await tx.execute({
      sql:"UPDATE profiles SET hidden_by_staff_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),hidden_by=?,hidden_reason=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=?",
      args:[actorId,reason.trim(),targetId],
    });
    else await tx.execute({
      sql:"UPDATE profiles SET hidden_by_staff_at=NULL,hidden_by=NULL,hidden_reason=NULL,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE user_id=?",
      args:[targetId],
    });
    await tx.execute({
      sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
      args:[randomUUID(),actorId,action==='hide'?'profile.hidden':'profile.restored','user',targetId,reason.trim()||null],
    });
    await tx.commit();
  } catch(error) { await tx.rollback().catch(()=>{}); throw error; }
}
