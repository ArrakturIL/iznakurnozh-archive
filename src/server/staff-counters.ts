/** Navigation counters for the editors' queues: only work the given member may actually decide. */
import type {Client} from '@libsql/client';
import type {PublicAccount} from './account-service.ts';
import {can} from './roles.ts';

export interface StaffCounters{review:number;removals:number;appeals:number}

/** The rules repeat the queues': no own texts except for the superuser, no appeal against one's own or the owner's decision. */
export async function countStaffQueues(db:Pick<Client,'execute'>,actor:Pick<PublicAccount,'id'|'role'>):Promise<StaffCounters>{
  if(!can(actor.role,'article:review'))return {review:0,removals:0,appeals:0};
  const owner=actor.role==='superuser'?1:0;
  const r=await db.execute({sql:`SELECT
    (SELECT count(*) FROM articles WHERE status IN ('submitted','under_review') AND (?1=1 OR submitter_id<>?2))
    +(SELECT count(*) FROM article_edits e JOIN articles a ON a.id=e.article_id
       WHERE e.status IN ('submitted','under_review') AND a.status='published' AND (?1=1 OR e.created_by<>?2)) AS review,
    (SELECT count(*) FROM removal_requests WHERE status IN ('pending','reviewing')) AS removals,
    (SELECT count(*) FROM article_appeals ap LEFT JOIN users o ON o.id=ap.original_actor_id
       WHERE ap.status='pending' AND ap.appellant_id<>?2
       AND (?1=1 OR (coalesce(ap.original_actor_id,'')<>?2 AND coalesce(o.role,'')<>'superuser')))
    +(SELECT count(*) FROM removal_appeals ap JOIN removal_requests r ON r.id=ap.request_id LEFT JOIN users o ON o.id=r.resolved_by
       WHERE ap.status='pending' AND (?1=1 OR (coalesce(r.resolved_by,'')<>?2 AND coalesce(o.role,'')<>'superuser'))) AS appeals`,
    args:[owner,actor.id]});
  const row=r.rows[0];
  return {review:Number(row.review),removals:Number(row.removals),appeals:can(actor.role,'user:manage')?Number(row.appeals):0};
}
