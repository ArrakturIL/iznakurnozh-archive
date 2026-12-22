/** Public removal intake and editorial resolution. Never expose requester contact publicly. */
import { randomUUID, randomBytes, createHash } from 'node:crypto';
import type { Client } from '@libsql/client';
import { can, isRole } from './roles.ts';

export class RemovalValidationError extends Error {
  constructor(message = 'Проверьте ссылку и контакт для ответа.') { super(message); this.name='RemovalValidationError'; }
}
export class RemovalDeniedError extends Error {
  constructor() { super('Нет доступа к обработке заявлений.'); this.name='RemovalDeniedError'; }
}
export class RemovalConflictError extends Error {
  constructor() { super('Запрос уже обработан или материал недоступен.'); this.name='RemovalConflictError'; }
}

function normalizeUrl(value: unknown): string {
  if (typeof value !== 'string' || value.length > 2048) throw new RemovalValidationError();
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) throw new Error('bad url');
    if (!url.hostname.includes('.')) throw new Error('bad host');
    // «…/archive/p/<id>#content» is the same text; the fragment must not cost the claimant the form.
    url.hash = '';
    return url.toString();
  } catch { throw new RemovalValidationError('Укажите корректную ссылку HTTPS на текст.'); }
}
function validateContact(value: unknown): string {
  if (typeof value !== 'string' || value.trim().length < 3 || value.length > 254 || value.includes('\0'))
    throw new RemovalValidationError('Укажите контакт для ответа (3–254 символа).');
  return value.trim();
}
export interface RemovalInput { sourceUrl: string; contact: string; comment?: string; }
/** Issued once; never persisted in plaintext. */
export const createRemovalClaimCode = () => randomBytes(32).toString('base64url');

export function validateRemoval(input: RemovalInput) {
  if (!input || typeof input !== 'object') throw new RemovalValidationError();
  const comment = input.comment == null ? '' : input.comment;
  if (typeof comment !== 'string' || comment.length > 2000) throw new RemovalValidationError('Комментарий слишком длинный.');
  return {
    url: normalizeUrl(input.sourceUrl),
    contact: validateContact(input.contact),
    reason: ('Заявление об изъятии текста. ' + comment.trim()).trim(),
  };
}

export async function requestRemoval(
  db: Pick<Client,'execute'|'transaction'>, input: RemovalInput, siteOrigin: string, claimCode?: string,
): Promise<string> {
  const values = validateRemoval(input);
  const id = randomUUID();
  const url = new URL(values.url);
  const origin = new URL(siteOrigin);
  let articleId: string | null = null;
  const match = /^\/archive\/p\/([a-f0-9-]{36})\/?$/i.exec(url.pathname);
  if (url.origin === origin.origin && match) {
    const article = await db.execute({ sql: 'SELECT id FROM articles WHERE id = ? LIMIT 1', args: [match[1]] });
    if (article.rows[0]) articleId = String(article.rows[0].id);
  }
  if (!articleId) {
    const matchSource = await db.execute({
      sql: 'SELECT id FROM articles WHERE source_url = ? AND status IN (\'published\',\'hidden\') LIMIT 1',
      args: [values.url],
    });
    if (matchSource.rows[0]) articleId = String(matchSource.rows[0].id);
  }
  const insertion={sql:'INSERT INTO removal_requests(id,article_id,source_url,reason,requester_contact) VALUES(?,?,?,?,?)',
    args:[id,articleId,values.url,values.reason,values.contact]};
  if(claimCode){
    const tx=await db.transaction('write');
    try{
      await tx.execute(insertion);
      await tx.execute({sql:'INSERT INTO removal_claims(request_id,token_hash) VALUES(?,?)',
        args:[id,createHash('sha256').update(claimCode).digest('hex')]});
      await tx.commit();
    }catch(err){await tx.rollback().catch(()=>{});throw err;}
  }else await db.execute(insertion);
  return id;
}

export async function listRemovalRequests(
  db: Pick<Client,'execute'>, actorId: string,
) {
  const actor = await db.execute({
    sql: "SELECT role FROM users WHERE id=? AND status='active' LIMIT 1", args: [actorId],
  });
  const role = actor.rows[0]?.role;
  if (!isRole(role) || !can(role,'article:hide')) throw new RemovalDeniedError();
  const rows = await db.execute({
    sql: `SELECT rr.id,rr.article_id,rr.source_url,rr.reason,rr.requester_contact,rr.status,rr.created_at,rr.resolved_at,
          u.login AS resolver_login, a.status AS article_status,
          (SELECT e.description FROM audit_events e WHERE e.target_type='removal_request' AND e.target_id=rr.id
            AND e.event_type IN ('removal.hide','removal.reject') ORDER BY e.created_at DESC,e.id DESC LIMIT 1) AS resolution_reason
          FROM removal_requests rr LEFT JOIN users u ON u.id=rr.resolved_by
          LEFT JOIN articles a ON a.id=rr.article_id
          ORDER BY CASE WHEN rr.status IN ('pending','reviewing') THEN 0 ELSE 1 END,rr.created_at DESC LIMIT 100`,
  });
  return rows.rows.map(row=>({
    id:String(row.id), articleId:row.article_id === null ? null : String(row.article_id),
    sourceUrl:row.source_url === null ? null : String(row.source_url),
    reason:String(row.reason), contact:row.requester_contact === null ? null : String(row.requester_contact),
    status:String(row.status), createdAt:String(row.created_at),
    resolvedAt:row.resolved_at===null?null:String(row.resolved_at),
    resolverLogin:row.resolver_login===null?null:String(row.resolver_login),
    resolutionReason:row.resolution_reason===null?null:String(row.resolution_reason),
    articleStatus:row.article_status===null?null:String(row.article_status),
  }));
}

/** Only verified staff can remove public visibility. Never auto-hide from anonymous reports. */
export async function resolveRemoval(
  db: Pick<Client,'transaction'>, actorId: string, requestId: string,
  decision: 'hide' | 'reject', explanation: string,
): Promise<string|null> {
  if (typeof explanation !== 'string' || explanation.trim().length < 5 || explanation.length > 2000)
    throw new RemovalValidationError('Добавь обоснование решения.');
  if (decision !== 'hide' && decision !== 'reject') throw new RemovalValidationError();
  const tx = await db.transaction('write');
  try {
    const actor = await tx.execute({sql:"SELECT role FROM users WHERE id=? AND status='active' LIMIT 1",args:[actorId]});
    const role=actor.rows[0]?.role;
    if (!isRole(role) || !can(role,'article:hide')) throw new RemovalDeniedError();
    const request=await tx.execute({sql:"SELECT article_id,status FROM removal_requests WHERE id=? LIMIT 1",args:[requestId]});
    const row=request.rows[0];
    if (!row || !['pending','reviewing'].includes(String(row.status))) throw new RemovalConflictError();
    const target=row.article_id === null ? null : String(row.article_id);
    if (decision === 'hide') {
      if (!target) throw new RemovalConflictError();
      const update=await tx.execute({
        sql:`UPDATE articles SET status='hidden',version=version+1,
          updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
          WHERE id=? AND status='published'`,
        args:[target],
      });
      if (update.rowsAffected !== 1) {
        // Another claim or an editor has already hidden it: the claim is still justified, so it can be granted.
        const article=await tx.execute({sql:'SELECT status FROM articles WHERE id=?',args:[target]});
        if (article.rows[0]?.status !== 'hidden') throw new RemovalConflictError();
      }
    }
    const update=await tx.execute({
      sql:`UPDATE removal_requests SET status=?,resolved_by=?,resolved_at=strftime('%Y-%m-%dT%H:%M:%fZ','now')
           WHERE id=? AND status IN ('pending','reviewing')`,
      args:[decision==='hide'?'fulfilled':'rejected',actorId,requestId],
    });
    if (update.rowsAffected !== 1) throw new RemovalConflictError();
    await tx.execute({
      sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)',
      args:[randomUUID(),actorId,'removal.'+decision,'removal_request',requestId,explanation.trim()],
    });
    await tx.commit();
    return decision==='hide'?target:null;
  } catch(error){await tx.rollback().catch(()=>{});throw error;}
}

export function removalIntakeEnabled(): boolean {
  return process.env.TAKEDOWN_ENABLED === 'true';
}
