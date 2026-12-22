/**
 * Unread editors' decisions for authors. Derived from the audit trail, so no writer has to remember to notify.
 * An author's own actions and texts created by the bulk import are never notices.
 */
import type {Client} from '@libsql/client';
import {DECISION_NOTICES,type DecisionEvent} from '../lib/decision-notices.ts';

type Reader=Pick<Client,'execute'>;
export const AUTHOR_NOTICES_MIGRATION='0018_article_notice_reads';
export interface AuthorNotice{articleId:string;event:DecisionEvent;at:string}

/** Decisions older than the migration are history, not news. Null until the migration is applied. */
async function baseline(db:Reader):Promise<string|null>{
  const r=await db.execute({sql:'SELECT applied_at FROM schema_migrations WHERE version=? LIMIT 1',args:[AUTHOR_NOTICES_MIGRATION]});
  return r.rows[0]?String(r.rows[0].applied_at):null;
}
export async function authorNoticesReady(db:Reader):Promise<boolean>{return await baseline(db)!==null;}

const articleEvents=Object.keys(DECISION_NOTICES).filter(e=>e!=='removal.hide').map(e=>`'${e}'`).join(',');
const own="a.submitter_id=? AND NOT EXISTS(SELECT 1 FROM audit_events i WHERE i.target_type='article' AND i.target_id=a.id AND i.event_type='article.imported')";
const foreign='e.actor_id IS NOT NULL AND e.actor_id<>a.submitter_id AND e.created_at>?';

/** The latest unread decision per article, newest first. */
export async function listAuthorNotices(db:Reader,userId:string):Promise<AuthorNotice[]>{
  const since=await baseline(db);
  if(since===null)return [];
  const r=await db.execute({sql:`WITH decisions AS (
      SELECT a.id AS article_id,e.event_type,e.created_at FROM articles a
        JOIN audit_events e ON e.target_type='article' AND e.target_id=a.id
        WHERE ${own} AND e.event_type IN (${articleEvents}) AND ${foreign}
      UNION ALL
      SELECT a.id,e.event_type,e.created_at FROM removal_requests r
        JOIN articles a ON a.id=r.article_id
        JOIN audit_events e ON e.target_type='removal_request' AND e.target_id=r.id
        WHERE ${own} AND e.event_type='removal.hide' AND ${foreign}
    )
    SELECT d.article_id,d.event_type,max(d.created_at) AS at FROM decisions d
      LEFT JOIN article_notice_reads n ON n.user_id=? AND n.article_id=d.article_id
      WHERE n.seen_at IS NULL OR d.created_at>n.seen_at
      GROUP BY d.article_id ORDER BY at DESC,d.article_id`,args:[userId,since,userId,since,userId]});
  return r.rows.map(row=>({articleId:String(row.article_id),event:String(row.event_type) as DecisionEvent,at:String(row.at)}));
}

/**
 * Marks decisions on the member's own article as read, up to the one that was on the opened page:
 * a decision made while the page was open stays unread. Returns the number of articles still unread.
 */
export async function markAuthorNoticesSeen(db:Reader,userId:string,articleId:string,through:string):Promise<number>{
  if(!await authorNoticesReady(db))return 0;
  await db.execute({sql:`INSERT INTO article_notice_reads(user_id,article_id,seen_at)
    SELECT a.submitter_id,a.id,min(?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) FROM articles a WHERE a.id=? AND a.submitter_id=?
    ON CONFLICT(user_id,article_id) DO UPDATE SET seen_at=max(seen_at,excluded.seen_at)`,args:[through,articleId,userId]});
  return (await listAuthorNotices(db,userId)).length;
}
