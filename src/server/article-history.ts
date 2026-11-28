/** Restricted, minimal history for authored articles and staff review. */
import type {Client} from '@libsql/client';
import {AppealDenied} from './appeal-service.ts';
export interface ArticleEvent {eventType:string;actorLogin:string|null;description:string|null;createdAt:string;}
export async function readArticleHistory(db:Pick<Client,'execute'>,actorId:string,articleId:string):Promise<ArticleEvent[]>{
 const viewer=await db.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
 if(viewer.rows[0]?.status!=='active')throw new AppealDenied();
 const a=await db.execute({sql:"SELECT submitter_id FROM articles WHERE id=?",args:[articleId]});
 if(!a.rows[0]||(a.rows[0].submitter_id!==actorId&&!['moderator','admin','superuser'].includes(String(viewer.rows[0].role))))throw new AppealDenied();
 const events=await db.execute({sql:`SELECT e.event_type,e.description,e.created_at,u.login AS actor_login
  FROM audit_events e LEFT JOIN users u ON u.id=e.actor_id
  WHERE (e.target_type='article' AND e.target_id=?) OR
   (e.target_type='removal_request' AND e.target_id IN (SELECT id FROM removal_requests WHERE article_id=?))
  ORDER BY e.created_at DESC LIMIT 100`,args:[articleId,articleId]});
 return events.rows.map(e=>({eventType:String(e.event_type),description:e.description===null?null:String(e.description),
  createdAt:String(e.created_at),actorLogin:e.actor_login===null?null:String(e.actor_login)}));
}
