/** «Связь с нами»: a public form that drops messages into an inbox only administrators read. */
import {randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {can,isRole} from './roles.ts';

type Reader=Pick<Client,'execute'>;
export const CONTACT_MIGRATION='0015_contact_messages';
export const CONTACT_BODY_MIN=10;
export const CONTACT_BODY_MAX=5000;
export const CONTACT_NAME_MAX=100;
export const CONTACT_CONTACT_MAX=254;
export class ContactError extends Error{
  readonly status:number;readonly field:string|null;
  constructor(status:number,message:string,field:string|null=null){super(message);this.name='ContactError';this.status=status;this.field=field;}
}
export interface ContactMessage{id:string;name:string;contact:string;body:string;createdAt:string;readAt:string|null;senderLogin:string|null}

export async function contactReady(db:Reader):Promise<boolean>{
  try{return (await db.execute({sql:'SELECT 1 AS ok FROM schema_migrations WHERE version=? LIMIT 1',args:[CONTACT_MIGRATION]})).rows.length>0;}
  catch{return false;}
}
function text(value:unknown,max:number,field:string,label:string):string{
  if(value===undefined||value===null)return '';
  if(typeof value!=='string')throw new ContactError(400,'Проверьте поле «'+label+'».',field);
  const v=value.normalize('NFC').replace(/\r\n?/g,'\n').trim();
  if(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u.test(v))throw new ContactError(400,'Проверьте поле «'+label+'».',field);
  if(v.length>max)throw new ContactError(400,'«'+label+'»: не больше '+max+' знаков.',field);
  return v;
}
export async function sendContactMessage(db:Reader,input:{name?:unknown;contact?:unknown;body?:unknown},userId:string|null):Promise<string>{
  if(!await contactReady(db))throw new ContactError(503,'Форма пока не подключена. Попробуйте позже.');
  const body=text(input.body,CONTACT_BODY_MAX,'body','Сообщение');
  if(body.length<CONTACT_BODY_MIN)throw new ContactError(400,'Напишите хотя бы пару слов (от '+CONTACT_BODY_MIN+' знаков).','body');
  const name=text(input.name,CONTACT_NAME_MAX,'name','Как к вам обращаться').replace(/\s+/g,' ');
  const contact=text(input.contact,CONTACT_CONTACT_MAX,'contact','Как вам ответить').replace(/\s+/g,' ');
  const id=randomUUID();
  await db.execute({sql:'INSERT INTO contact_messages(id,user_id,name,contact,body) VALUES(?,?,?,?,?)',args:[id,userId,name,contact,body]});
  return id;
}
async function requireReader(db:Reader,actorId:string){
  const r=await db.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]});
  const role=r.rows[0]?.role;
  if(!isRole(role)||!can(role,'contact:read'))throw new ContactError(403,'Недостаточно прав.');
}
export async function listContactMessages(db:Reader,actorId:string):Promise<{ready:boolean;messages:ContactMessage[];unread:number}>{
  await requireReader(db,actorId);
  if(!await contactReady(db))return {ready:false,messages:[],unread:0};
  const r=await db.execute(`SELECT c.id,c.name,c.contact,c.body,c.created_at,c.read_at,u.login AS sender_login
    FROM contact_messages c LEFT JOIN users u ON u.id=c.user_id ORDER BY c.created_at DESC,c.id DESC LIMIT 200`);
  const messages=r.rows.map(row=>({id:String(row.id),name:String(row.name),contact:String(row.contact),body:String(row.body),createdAt:String(row.created_at),readAt:row.read_at==null?null:String(row.read_at),senderLogin:row.sender_login==null?null:String(row.sender_login)}));
  const unread=Number((await db.execute('SELECT count(*) AS n FROM contact_messages WHERE read_at IS NULL')).rows[0]?.n??0);
  return {ready:true,messages,unread};
}
export async function countUnreadContact(db:Reader):Promise<number>{
  if(!await contactReady(db))return 0;
  return Number((await db.execute('SELECT count(*) AS n FROM contact_messages WHERE read_at IS NULL')).rows[0]?.n??0);
}
const validId=(id:unknown):id is string=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
export async function markContactRead(db:Reader,actorId:string,id:unknown):Promise<void>{
  await requireReader(db,actorId);
  if(!validId(id))throw new ContactError(404,'Сообщение не найдено.');
  const r=await db.execute({sql:"UPDATE contact_messages SET read_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),read_by=? WHERE id=? AND read_at IS NULL",args:[actorId,id]});
  if(r.rowsAffected===0&&!(await db.execute({sql:'SELECT 1 FROM contact_messages WHERE id=?',args:[id]})).rows.length)throw new ContactError(404,'Сообщение не найдено.');
}
/** Deletes the message itself; the audit trail keeps only that an administrator deleted one, not its text. */
export async function deleteContactMessage(db:Reader,actorId:string,id:unknown):Promise<void>{
  await requireReader(db,actorId);
  if(!validId(id))throw new ContactError(404,'Сообщение не найдено.');
  const r=await db.execute({sql:'DELETE FROM contact_messages WHERE id=?',args:[id]});
  if(r.rowsAffected!==1)throw new ContactError(404,'Сообщение не найдено.');
  await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'contact.deleted','contact',?,'')",args:[randomUUID(),actorId,id]});
}
