/** Read-only staff dashboard. All numbers derive from the current database, never the browser. */
import type { Client } from '@libsql/client';
import { can, isRole } from './roles.ts';

export class StaffAccessDenied extends Error {
  constructor() { super('Доступ к панели управления запрещён.'); this.name='StaffAccessDenied'; }
}

export interface StaffOverview {
  awaitingReview: number;
  inReview: number;
  pendingRemovals: number;
  pendingArticleAppeals: number | null;
  pendingRemovalAppeals: number | null;
  published: number;
  hidden: number;
  users: number | null;
  recentEvents: number;
  mediaBytes:number;
}

export interface AuditEntry {
  id: string;
  eventType: string;
  targetType: string;
  targetId: string;
  description: string | null;
  actorLogin: string | null;
  targetLabel: string | null;
  targetPublished: boolean;
  createdAt: string;
}

/** Never accept a client-provided role. This function rechecks active user in SQLite. */
export async function loadStaffOverview(
  db: Pick<Client,'execute'>, actorId: string,
): Promise<StaffOverview> {
  const actor=await db.execute({
    sql: "SELECT role FROM users WHERE id = ? AND status = 'active' LIMIT 1",
    args:[actorId],
  });
  const role=actor.rows[0]?.role;
  if (!isRole(role) || !can(role,'article:review')) throw new StaffAccessDenied();

  // The review counters follow the queue: staff do not see their own texts there, except the superuser.
  const articles=await db.execute({
    sql: `SELECT status, COUNT(*) AS n FROM articles
      WHERE status IN ('published','hidden') OR (status IN ('submitted','under_review') AND (?='superuser' OR submitter_id<>?))
      GROUP BY status`,
    args:[role,actorId],
  });
  const counts=new Map(articles.rows.map(row=>[String(row.status),Number(row.n)]));
  const edits=(await db.execute({sql:"SELECT name FROM sqlite_master WHERE type='table' AND name='article_edits'"})).rows.length?await db.execute({sql:"SELECT e.status,COUNT(*) n FROM article_edits e JOIN articles a ON a.id=e.article_id WHERE e.status IN ('submitted','under_review') AND a.status='published' AND (?='superuser' OR e.created_by<>?) GROUP BY e.status",args:[role,actorId]}):null;
  for(const row of edits?.rows??[])counts.set(String(row.status),(counts.get(String(row.status))??0)+Number(row.n));
  const removals=await db.execute({
    sql:"SELECT COUNT(*) AS n FROM removal_requests WHERE status IN ('pending','reviewing')",
  });
  const events=await db.execute({
    sql:"SELECT COUNT(*) AS n FROM audit_events WHERE created_at >= strftime('%Y-%m-%dT%H:%M:%fZ','now','-7 days')",
  });
  const media=await db.execute('SELECT coalesce(sum(bytes),0) AS n FROM media_files WHERE deleted_at IS NULL');
  let users:number|null=null;
  let pendingArticleAppeals:number|null=null;
  let pendingRemovalAppeals:number|null=null;
  if (can(role,'user:manage')) {
    const pending=await db.execute({
      sql:`SELECT (SELECT COUNT(*) FROM article_appeals WHERE status='pending') AS article_appeals,
        (SELECT COUNT(*) FROM removal_appeals WHERE status='pending') AS removal_appeals`,
    });
    pendingArticleAppeals=Number(pending.rows[0].article_appeals);
    pendingRemovalAppeals=Number(pending.rows[0].removal_appeals);
    const total=await db.execute({sql:'SELECT COUNT(*) AS n FROM users'});
    users=Number(total.rows[0].n);
  }
  return {
    awaitingReview:counts.get('submitted')??0,
    inReview:counts.get('under_review')??0,
    pendingRemovals:Number(removals.rows[0].n),
    pendingArticleAppeals,
    pendingRemovalAppeals,
    published:counts.get('published')??0,
    hidden:counts.get('hidden')??0,
    users,
    recentEvents:Number(events.rows[0].n),
    mediaBytes:Number(media.rows[0].n),
  };
}

/** Audit is admin/owner only. Never include passwords, emails or removal contacts. */
export async function listStaffAudit(
  db: Pick<Client,'execute'>, actorId:string, limit=50,
):Promise<AuditEntry[]> {
  const actor=await db.execute({
    sql:"SELECT role FROM users WHERE id = ? AND status = 'active' LIMIT 1",
    args:[actorId],
  });
  const role=actor.rows[0]?.role;
  if(!isRole(role) || !can(role,'user:manage')) throw new StaffAccessDenied();
  const size=Number.isSafeInteger(limit)?Math.max(1,Math.min(limit,100)):50;
  const result=await db.execute({
    sql:`SELECT e.id,e.event_type,e.target_type,e.target_id,e.description,
      e.created_at,u.login AS actor_login,
      CASE WHEN e.target_type = 'article' THEN a.title WHEN e.target_type = 'user' THEN tu.login
      WHEN e.target_type = 'removal_request' THEN coalesce(ra.title,'Заявление об изъятии') ELSE NULL END AS target_label,
      CASE WHEN e.target_type = 'article' AND a.status = 'published' THEN 1 ELSE 0 END AS target_published
      FROM audit_events e LEFT JOIN users u ON u.id = e.actor_id
      LEFT JOIN articles a ON e.target_type = 'article' AND a.id = e.target_id
      LEFT JOIN users tu ON e.target_type = 'user' AND tu.id = e.target_id
      LEFT JOIN removal_requests rr ON e.target_type='removal_request' AND rr.id=e.target_id
      LEFT JOIN articles ra ON ra.id=rr.article_id
      ORDER BY e.created_at DESC,e.id DESC LIMIT ?`,
    args:[size],
  });
  return result.rows.map(row=>({
    id:String(row.id),
    eventType:String(row.event_type),
    targetType:String(row.target_type),
    targetId:String(row.target_id),
    description:row.description===null?null:String(row.description),
    actorLogin:row.actor_login===null?null:String(row.actor_login),
    targetLabel:row.target_label===null?null:String(row.target_label),
    targetPublished:Number(row.target_published)===1,
    createdAt:String(row.created_at),
  }));
}
