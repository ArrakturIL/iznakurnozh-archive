import type {Client, InValue} from '@libsql/client';
import {isRole,can} from './roles.ts';
import {StaffAccessDenied,type AuditEntry} from './staff-dashboard.ts';

const importPublication = "e.event_type='article.approved' AND coalesce(e.description,'')='Опубликовано при импорте.'";
const definitions = {
  import: {label:'Импорт', sql:`(e.event_type GLOB 'import.*' OR e.event_type GLOB 'article.import*' OR (${importPublication}))`},
  publications: {label:'Публикации и правки', sql:`(e.event_type GLOB 'article.*' AND e.event_type NOT GLOB 'article.import*' AND NOT (${importPublication}))`},
  media: {label:'Иллюстрации', sql:"e.event_type GLOB 'media.*'"},
  facebook: {label:'Facebook и авторство', sql:"(e.event_type GLOB 'facebook_link.*' OR e.event_type GLOB 'author_claim.*')"},
  profiles: {label:'Личные дела', sql:"e.event_type GLOB 'profile.*'"},
  access: {label:'Роли и доступ', sql:"(e.event_type GLOB 'role.*' OR e.event_type='role_bootstrap' OR e.event_type GLOB 'user.*')"},
  pages: {label:'Страницы сайта', sql:"e.event_type GLOB 'page.*'"},
  appeals: {label:'Изъятия и обжалования', sql:"(e.event_type GLOB 'removal.*' OR e.event_type GLOB 'appeal.*')"},
  contact: {label:'Сообщения', sql:"e.event_type GLOB 'contact.*'"},
} as const;
export const AUDIT_CATEGORIES = {
  ...Object.fromEntries(Object.entries(definitions).map(([key,{label}])=>[key,label])) as Record<keyof typeof definitions,string>,
  other:'Прочее',
};
export type AuditCategory=keyof typeof AUDIT_CATEGORIES;
export type AuditGroup='users'|'staff';
export const AUDIT_GROUPS: Record<AuditGroup,string>={users:'Пользователи',staff:'Администрация'};
export const AUDIT_PAGE_SIZE=50;
const categorySql=Object.entries(definitions).map(([key,value])=>`WHEN ${value.sql} THEN '${key}'`).join(' ');

export interface AuditFilter {
  category?: AuditCategory | null;
  who?: AuditGroup | null;
  actor?: string | null;
  older?: string | null;
  newer?: string | null;
}
interface AuditPerson {id:string;name:string;group:AuditGroup;login:string | null}
interface AuditHistoryEntry extends AuditEntry {actorName:string|null;categoryLabel:string}
export interface AuditHistory {
  entries:AuditHistoryEntry[];
  actors:AuditPerson[];
  older:string|null;
  newer:string|null;
}

export function readAuditFilter(params:URLSearchParams):AuditFilter {
  const category=params.get('category');
  const group=params.get('who');
  const actor=params.get('actor');
  return {
    category:category&&Object.hasOwn(AUDIT_CATEGORIES,category)?category as AuditCategory:null,
    who:group==='users'||group==='staff'?group:null,
    actor:actor&&actor.length<=128?actor:null,
    older:params.get('older'),
    newer:params.get('newer'),
  };
}

function encodeCursor(row:AuditHistoryEntry):string {
  return Buffer.from(JSON.stringify([row.createdAt,row.id])).toString('base64url');
}
function readCursor(value:string|null|undefined):[string,string]|null {
  if(!value||value.length>320||!/^[0-9A-Za-z_-]+$/.test(value))return null;
  try{
    const key:unknown=JSON.parse(Buffer.from(value,'base64url').toString('utf8'));
    if(Array.isArray(key)&&key.length===2&&typeof key[0]==='string'&&Number.isFinite(Date.parse(key[0]))&&
      typeof key[1]==='string'&&key[1].length>0&&key[1].length<=128)return [key[0],key[1]];
  }catch{/* Invalid cursors start at the latest matching entries. */}
  return null;
}

const name = (account:string,profile:string) =>
  `coalesce(nullif(trim(${profile}.display_name),''),${account}.login)`;
const stringOrNull=(value:unknown)=>value==null?null:String(value);
const visibleProfile=(account:string,profile:string) =>
  `LEFT JOIN profiles ${profile} ON ${profile}.user_id=${account}.id AND ${profile}.hidden_by_staff_at IS NULL`;
const collator=new Intl.Collator('ru',{sensitivity:'base',numeric:true});

/** Audit filters run before pagination. Existing /api/admin/audit data shape is unchanged. */
export async function listAuditHistory(db:Pick<Client,'execute'>,viewer:string,filter:AuditFilter={}):Promise<AuditHistory>{
  const result=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active' LIMIT 1",args:[viewer]});
  const role=result.rows[0]?.role;
  if(!isRole(role)||!can(role,'user:manage'))throw new StaffAccessDenied();

  const parts:string[]=[];
  const args:InValue[]=[];
  if(filter.category==='other')parts.push(`NOT (${Object.values(definitions).map(v=>v.sql).join(' OR ')})`);
  else if(filter.category&&Object.hasOwn(definitions,filter.category))parts.push(definitions[filter.category].sql);
  if(filter.who==='users')parts.push("u.role='user'");
  if(filter.who==='staff')parts.push("u.role IN ('moderator','admin','superuser')");
  if(filter.actor){parts.push('e.actor_id=?');args.push(filter.actor);}
  const older=readCursor(filter.older);
  const newer=older?null:readCursor(filter.newer);
  const cursor=older??newer;
  if(cursor){parts.push(`(e.created_at,e.id) ${newer?'>':'<'} (?,?)`);args.push(...cursor);}
  const where=parts.length?'WHERE '+parts.join(' AND '):'';
  const order=newer?'ASC':'DESC';

  const [page,roster]=await Promise.all([
    db.execute({
      sql:`SELECT e.id,e.event_type,e.target_type,e.target_id,e.description,e.created_at,
        u.login AS actor_login,${name('u','p')} AS actor_name,
        CASE ${categorySql} ELSE 'other' END AS category,
        CASE e.target_type WHEN 'article' THEN a.title WHEN 'user' THEN ${name('tu','tp')}
          WHEN 'removal_request' THEN coalesce(ra.title,'Заявление об изъятии') ELSE NULL END AS target_label,
        CASE WHEN e.target_type='article' AND a.status='published' THEN 1 ELSE 0 END AS target_published
        FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id ${visibleProfile('u','p')}
        LEFT JOIN articles a ON e.target_type='article' AND a.id=e.target_id
        LEFT JOIN users tu ON e.target_type='user' AND tu.id=e.target_id ${visibleProfile('tu','tp')}
        LEFT JOIN removal_requests rr ON e.target_type='removal_request' AND rr.id=e.target_id
        LEFT JOIN articles ra ON ra.id=rr.article_id
        ${where} ORDER BY e.created_at ${order},e.id ${order} LIMIT ?`,
      args:[...args,AUDIT_PAGE_SIZE+1],
    }),
    db.execute(`SELECT u.id,u.role,u.login,${name('u','p')} AS name FROM
      (SELECT DISTINCT actor_id FROM audit_events WHERE actor_id IS NOT NULL) seen
      JOIN users u ON u.id=seen.actor_id ${visibleProfile('u','p')}`),
  ]);
  const entries=page.rows.slice(0,AUDIT_PAGE_SIZE).map(row=>({
    id:String(row.id),eventType:String(row.event_type),targetType:String(row.target_type),
    targetId:String(row.target_id),description:stringOrNull(row.description),
    actorLogin:stringOrNull(row.actor_login),actorName:stringOrNull(row.actor_name),
    categoryLabel:AUDIT_CATEGORIES[String(row.category) as AuditCategory],
    targetLabel:stringOrNull(row.target_label),targetPublished:Number(row.target_published)===1,createdAt:String(row.created_at),
  }));
  if(newer)entries.reverse();
  const more=page.rows.length>AUDIT_PAGE_SIZE;
  const people=roster.rows.map(row=>({id:String(row.id),name:String(row.name),login:String(row.login),
    group:row.role==='user'?'users' as const:'staff' as const})).sort((a,b)=>collator.compare(a.name,b.name)||collator.compare(a.login,b.login));
  const duplicates=new Map<string,number>();
  for(const person of people){
    const key=person.group+':'+person.name.toLocaleLowerCase('ru');
    duplicates.set(key,(duplicates.get(key)??0)+1);
  }
  const actors=people.map(p=>({...p,login:(duplicates.get(p.group+':'+p.name.toLocaleLowerCase('ru'))??0)>1?p.login:null}));
  return {
    entries,actors,
    older:entries.length&&(more&&!newer||!!newer)?encodeCursor(entries.at(-1)!):null,
    newer:entries.length&&(more&&!!newer||!!older)?encodeCursor(entries[0]):null,
  };
}
