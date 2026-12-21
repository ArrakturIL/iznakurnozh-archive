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
  open?: string | null;
  more?: string | null;
  less?: string | null;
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
    open:readBoundedId(params.get('open')),
    more:params.get('more'),
    less:params.get('less'),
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

type AuditDb=Pick<Client,'execute'>;
type AuditRow=Awaited<ReturnType<Client['execute']>>['rows'][number];
const readBoundedId=(value:string|null)=>value&&value.length<=128?value:null;

async function requireAuditViewer(db:AuditDb,viewer:string){
  const result=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active' LIMIT 1",args:[viewer]});
  const role=result.rows[0]?.role;
  if(!isRole(role)||!can(role,'user:manage'))throw new StaffAccessDenied();
}
function filterParts(filter:AuditFilter,prepared=false){
  const parts:string[]=[];
  const args:InValue[]=[];
  if(filter.category&&Object.hasOwn(AUDIT_CATEGORIES,filter.category)){
    if(prepared){parts.push('e.category=?');args.push(filter.category);}
    else if(filter.category==='other')parts.push(`NOT (${Object.values(definitions).map(v=>v.sql).join(' OR ')})`);
    else parts.push(definitions[filter.category].sql);
  }
  if(filter.who==='users')parts.push("u.role='user'");
  if(filter.who==='staff')parts.push("u.role IN ('moderator','admin','superuser')");
  if(filter.actor){parts.push('e.actor_id=?');args.push(filter.actor);}
  return {parts,args};
}
const auditSelect=(extra="")=>`SELECT ${extra}e.id,e.event_type,e.target_type,e.target_id,e.description,e.created_at,
        u.login AS actor_login,${name('u','p')} AS actor_name,
        CASE ${categorySql} ELSE 'other' END AS category,
        CASE e.target_type WHEN 'article' THEN a.title WHEN 'user' THEN ${name('tu','tp')}
          WHEN 'removal_request' THEN coalesce(ra.title,'Заявление об изъятии') ELSE NULL END AS target_label,
        CASE WHEN e.target_type='article' AND a.status='published' THEN 1 ELSE 0 END AS target_published
        FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id ${visibleProfile('u','p')}
        LEFT JOIN articles a ON e.target_type='article' AND a.id=e.target_id
        LEFT JOIN users tu ON e.target_type='user' AND tu.id=e.target_id ${visibleProfile('tu','tp')}
        LEFT JOIN removal_requests rr ON e.target_type='removal_request' AND rr.id=e.target_id
        LEFT JOIN articles ra ON ra.id=rr.article_id`;
function mapEntry(row:AuditRow):AuditHistoryEntry{
  return {
    id:String(row.id),eventType:String(row.event_type),targetType:String(row.target_type),
    targetId:String(row.target_id),description:stringOrNull(row.description),
    actorLogin:stringOrNull(row.actor_login),actorName:stringOrNull(row.actor_name),
    categoryLabel:AUDIT_CATEGORIES[String(row.category) as AuditCategory],
    targetLabel:stringOrNull(row.target_label),targetPublished:Number(row.target_published)===1,createdAt:String(row.created_at),
  };
}
const auditRoster=(db:AuditDb)=>db.execute(`SELECT u.id,u.role,u.login,${name('u','p')} AS name FROM
      (SELECT DISTINCT actor_id FROM audit_events WHERE actor_id IS NOT NULL) seen
      JOIN users u ON u.id=seen.actor_id ${visibleProfile('u','p')}`);
function mapRoster(roster:Awaited<ReturnType<typeof auditRoster>>):AuditPerson[]{
  const people=roster.rows.map(row=>({id:String(row.id),name:String(row.name),login:String(row.login),
    group:row.role==='user'?'users' as const:'staff' as const})).sort((a,b)=>collator.compare(a.name,b.name)||collator.compare(a.login,b.login));
  const duplicates=new Map<string,number>();
  for(const person of people){
    const key=person.group+':'+person.name.toLocaleLowerCase('ru');
    duplicates.set(key,(duplicates.get(key)??0)+1);
  }
  return people.map(p=>({...p,login:(duplicates.get(p.group+':'+p.name.toLocaleLowerCase('ru'))??0)>1?p.login:null}));
}

/** Audit filters run before pagination. Existing /api/admin/audit data shape is unchanged. */
export async function listAuditHistory(db:Pick<Client,'execute'>,viewer:string,filter:AuditFilter={}):Promise<AuditHistory>{
  await requireAuditViewer(db,viewer);

  const {parts,args}=filterParts(filter);
  const older=readCursor(filter.older);
  const newer=older?null:readCursor(filter.newer);
  const cursor=older??newer;
  if(cursor){parts.push(`(e.created_at,e.id) ${newer?'>':'<'} (?,?)`);args.push(...cursor);}
  const where=parts.length?'WHERE '+parts.join(' AND '):'';
  const order=newer?'ASC':'DESC';

  const [page,roster]=await Promise.all([
    db.execute({
      sql:`${auditSelect()}
        ${where} ORDER BY e.created_at ${order},e.id ${order} LIMIT ?`,
      args:[...args,AUDIT_PAGE_SIZE+1],
    }),
    auditRoster(db),
  ]);
  const entries=page.rows.slice(0,AUDIT_PAGE_SIZE).map(mapEntry);
  if(newer)entries.reverse();
  const more=page.rows.length>AUDIT_PAGE_SIZE;
  const actors=mapRoster(roster);
  return {
    entries,actors,
    older:entries.length&&(more&&!newer||!!newer)?encodeCursor(entries.at(-1)!):null,
    newer:entries.length&&(more&&!!newer||!!older)?encodeCursor(entries[0]):null,
  };
}

export const AUDIT_DETAIL_SIZE=20;
export interface AuditGroupEntry extends AuditHistoryEntry {count:number;lastAt:string}
export interface GroupedAuditHistory extends AuditHistory {
  entries:AuditGroupEntry[];
  expanded:{id:string;entries:AuditHistoryEntry[];older:string|null;newer:string|null}|null;
}

/** Groups consecutive entries in the unfiltered timeline before role/category filters hide gaps. */
const runsSql=`WITH classified AS (
  SELECT e.id,e.created_at,e.actor_id,e.event_type,e.target_type,
    CASE ${categorySql} ELSE 'other' END AS category
  FROM audit_events e
), boundaries AS (
  SELECT *,
    row_number() OVER ordered AS ordinal,
    CASE WHEN actor_id IS NOT NULL AND actor_id=lag(actor_id) OVER ordered
      AND event_type=lag(event_type) OVER ordered AND target_type=lag(target_type) OVER ordered
      AND category=lag(category) OVER ordered THEN 0 ELSE 1 END AS changed
  FROM classified WINDOW ordered AS (ORDER BY created_at DESC,id DESC)
), marked AS (
  SELECT *,sum(changed) OVER (ORDER BY ordinal ROWS UNBOUNDED PRECEDING) AS run
  FROM boundaries
), spans AS (
  SELECT min(ordinal) AS head,max(ordinal) AS tail,count(*) AS n FROM marked GROUP BY run
)`;

function pageCursors<T extends AuditHistoryEntry>(entries:T[],hasMore:boolean,backwards:boolean,forwards:boolean){
  return {
    older:entries.length&&(hasMore&&!forwards||forwards)?encodeCursor(entries.at(-1)!):null,
    newer:entries.length&&(hasMore&&forwards||backwards)?encodeCursor(entries[0]):null,
  };
}

async function groupDetails(db:AuditDb,head:AuditGroupEntry,lastId:string,actorId:string,filter:AuditFilter){
  const before=readCursor(filter.more),after=before?null:readCursor(filter.less);
  const cursor=before??after;
  const inGroup=cursor&&(cursor[0]>head.lastAt||cursor[0]===head.lastAt&&cursor[1]>=lastId)&&
    (cursor[0]<head.createdAt||cursor[0]===head.createdAt&&cursor[1]<=head.id);
  const older=!!(inGroup&&before),newer=!!(inGroup&&after);
  const order=newer?'ASC':'DESC';
  const page=await db.execute({
    sql:`${auditSelect()} WHERE (e.created_at,e.id) <= (?,?) AND (e.created_at,e.id) >= (?,?)
      AND e.actor_id=? AND e.event_type=? AND e.target_type=?
      AND (CASE ${categorySql} ELSE 'other' END)=?
      ${older||newer?`AND (e.created_at,e.id) ${newer?'>':'<'} (?,?)`:''}
      ORDER BY e.created_at ${order},e.id ${order} LIMIT ?`,
    args:[head.createdAt,head.id,head.lastAt,lastId,actorId,head.eventType,head.targetType,
      Object.entries(AUDIT_CATEGORIES).find(entry=>entry[1]===head.categoryLabel)?.[0]??'other',...(inGroup&&cursor?cursor:[]),AUDIT_DETAIL_SIZE+1],
  });
  const entries=page.rows.slice(0,AUDIT_DETAIL_SIZE).map(mapEntry);
  if(newer)entries.reverse();
  return {id:head.id,entries,...pageCursors(entries,page.rows.length>AUDIT_DETAIL_SIZE,older,newer)};
}

export async function listGroupedAuditHistory(db:AuditDb,viewer:string,filter:AuditFilter={}):Promise<GroupedAuditHistory>{
  await requireAuditViewer(db,viewer);
  const {parts,args}=filterParts(filter,true);
  const older=readCursor(filter.older);
  const newer=older?null:readCursor(filter.newer);
  const cursor=older??newer;
  if(cursor){parts.push(`(e.created_at,e.id) ${newer?'>':'<'} (?,?)`);args.push(...cursor);}
  const where=parts.length?'WHERE '+parts.join(' AND '):'';
  const order=newer?'ASC':'DESC';
  const [page,roster]=await Promise.all([
    db.execute({
      sql:`${runsSql}, page AS (
        SELECT e.id,s.tail,s.n FROM spans s JOIN marked e ON e.ordinal=s.head
        LEFT JOIN users u ON u.id=e.actor_id
        ${where} ORDER BY e.created_at ${order},e.id ${order} LIMIT ?
      )
      ${auditSelect('page.n,tail.id AS tail_id,tail.created_at AS tail_at,e.actor_id AS run_actor,')}
      JOIN page ON page.id=e.id JOIN marked tail ON tail.ordinal=page.tail
      ORDER BY e.created_at ${order},e.id ${order}`,
      args:[...args,AUDIT_PAGE_SIZE+1],
    }),
    auditRoster(db),
  ]);
  const rows=page.rows.slice(0,AUDIT_PAGE_SIZE);
  const entries=rows.map(row=>({...mapEntry(row),count:Number(row.n),lastAt:String(row.tail_at)}));
  const active=entries.find(entry=>entry.count>1&&entry.id===filter.open);
  const boundary=active&&rows.find(row=>row.id===active.id);
  const expanded=active&&boundary&&boundary.run_actor!=null?
    await groupDetails(db,active,String(boundary.tail_id),String(boundary.run_actor),filter):null;
  if(newer)entries.reverse();
  return {entries,expanded,actors:mapRoster(roster),...pageCursors(entries,page.rows.length>AUDIT_PAGE_SIZE,!!older,!!newer)};
}
