/** Review queue with server-side permissions, optimistic versions and atomic audit. */
import { randomUUID } from 'node:crypto';
import type { Client } from '@libsql/client';
import { inWrite } from './write-transaction.ts';
import type { PublicAccount } from './account-service.ts';
import { can, canPublishOwn, isRole, type Permission, type Role } from './roles.ts';

export type ReviewAction = 'take' | 'changes_requested' | 'rejected' | 'approved' | 'hidden';
export class ReviewDenied extends Error {
  constructor() { super('Недостаточно прав для модерации.'); this.name = 'ReviewDenied'; }
}
export class ReviewConflict extends Error {
  constructor() { super('Статья изменилась или переход состояния запрещён.'); this.name = 'ReviewConflict'; }
}
export class ReviewValidationError extends Error {
  constructor(message = 'Укажи причину решения (от 5 до 2000 символов).') { super(message); this.name = 'ReviewValidationError'; }
}

export function moderationPermission(action: ReviewAction): Permission {
  return action === 'approved' ? 'article:publish' :
    action === 'hidden' ? 'article:hide' : 'article:review';
}

export function canModerate(role: Role, action: ReviewAction): boolean {
  return can(role, moderationPermission(action));
}

/** Returning, rejecting and hiding must be explained to the author; a comment on approval is optional. */
export function validReason(action: ReviewAction, reason: unknown): reason is string {
  return typeof reason === 'string' && reason.length <= 2000 &&
    (action === 'take' || action === 'approved' || reason.trim().length >= 5);
}

export async function listReviewQueue(
  db: Pick<Client, 'execute'>, actor: PublicAccount,
): Promise<{ id: string; title: string; subtitle: string | null; body: string; sourceUrl: string | null; attributedAuthor: string; status: string; version: number; rightsStatus: string; submittedAt: string | null; submitterId: string }[]> {
  if (!can(actor.role, 'article:review')) throw new ReviewDenied();
  const result = await db.execute({
    sql: `SELECT id, title, subtitle, body, source_url, attributed_author_name, status, version, rights_status, submitted_at, submitter_id
          FROM articles WHERE status IN ('submitted','under_review') AND (? = 'superuser' OR submitter_id != ?)
          ORDER BY submitted_at ASC, id ASC LIMIT 100`,
    args: [actor.role, actor.id],
  });
  return result.rows.map(row => ({
    id: String(row.id), title: String(row.title), subtitle: row.subtitle == null ? null : String(row.subtitle), body: String(row.body),
    sourceUrl: row.source_url === null ? null : String(row.source_url), attributedAuthor: String(row.attributed_author_name),
    status: String(row.status), version: Number(row.version),
    rightsStatus: String(row.rights_status), submitterId: String(row.submitter_id),
    submittedAt: row.submitted_at === null ? null : String(row.submitted_at),
  }));
}

const transitions: Record<ReviewAction, readonly string[]> = {
  take: ['submitted'],
  changes_requested: ['submitted','under_review'],
  rejected: ['submitted','under_review'],
  approved: ['submitted','under_review'],
  hidden: ['published'],
};
const toStatus: Record<ReviewAction, string> = {
  take: 'under_review',
  changes_requested: 'changes_requested',
  rejected: 'rejected',
  approved: 'approved',
  hidden: 'hidden',
};

export async function reviewArticle(
  db: Pick<Client, 'transaction'>, actorId: string, articleId: string,
  expectedVersion: number, action: ReviewAction, reason: string, rightsConfirmed = false,
): Promise<{ status: string; version: number }> {
  return inWrite(db, tx => reviewArticleIn(tx, actorId, articleId, expectedVersion, action, reason, rightsConfirmed));
}

/** The same decision inside a transaction of the caller. */
export async function reviewArticleIn(
  tx: Pick<Client, 'execute'>, actorId: string, articleId: string,
  expectedVersion: number, action: ReviewAction, reason: string, rightsConfirmed = false,
): Promise<{ status: string; version: number }> {
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1 ||
      !Object.hasOwn(transitions, action) || !validReason(action, reason)) {
    throw new ReviewValidationError();
  }
  const actor = await tx.execute({
    sql: "SELECT role FROM users WHERE id = ? AND status = 'active' LIMIT 1",
    args: [actorId],
  });
  const role = actor.rows[0]?.role;
  if (!isRole(role) || !canModerate(role, action)) throw new ReviewDenied();

  // Only final approval, with verified rights, publishes atomically.
  const previous = await tx.execute({
    sql: 'SELECT status, version, submitter_id, rights_status FROM articles WHERE id = ? LIMIT 1',
    args: [articleId],
  });
  const previousStatus = previous.rows[0]?.status;
  if (previous.rows[0]?.submitter_id === actorId && !canPublishOwn(role)) throw new ReviewDenied();
  if (typeof previousStatus !== 'string' || !transitions[action].includes(previousStatus) ||
      Number(previous.rows[0]?.version) !== expectedVersion) throw new ReviewConflict();
  if (action === 'approved' && (!rightsConfirmed ||
    !['own','permission'].includes(String(previous.rows[0]?.rights_status)))) {
    throw new ReviewValidationError('Для публикации нужно подтвердить авторство или разрешение автора. Если прав пока нет, верни текст на доработку.');
  }
  const next = action === 'approved' ? 'published' : toStatus[action];
  const update = await tx.execute({
    sql: `UPDATE articles SET status = ?, version = version + 1,
      published_at = CASE WHEN ? = 'approved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE published_at END,
      rights_verified_at = CASE WHEN ? = 'approved' THEN strftime('%Y-%m-%dT%H:%M:%fZ','now') ELSE rights_verified_at END,
      rights_verified_by = CASE WHEN ? = 'approved' THEN ? ELSE rights_verified_by END,
      updated_at = strftime('%Y-%m-%dT%H:%M:%fZ','now')
      WHERE id = ? AND version = ? AND status = ?`,
    args: [next, action, action, action, actorId, articleId, expectedVersion, previousStatus],
  });
  if (update.rowsAffected !== 1) throw new ReviewConflict();

  if (action !== 'take') {
    await tx.execute({
      sql: 'INSERT INTO reviews(id,article_id,moderator_id,decision,reason) VALUES (?,?,?,?,?)',
      args: [randomUUID(), articleId, actorId, action, reason.trim() || null],
    });
  }
  await tx.execute({
    sql: 'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES (?,?,?,?,?,?)',
    args: [randomUUID(), actorId, 'article.' + action, 'article', articleId, reason.trim() || null],
  });
  return { status: next, version: expectedVersion + 1 };
}
