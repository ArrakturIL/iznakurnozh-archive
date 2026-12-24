import {randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {validateRubric} from './article-service.ts';
import {ReviewConflict, ReviewDenied} from './moderation-service.ts';
import {can,isRole} from './roles.ts';

export async function changeArticleRubric(db: Pick<Client,'transaction'>, actorId: string, id: string, version: number, value: unknown) {
  const tx = await db.transaction('write');
  try {
    const actor = await tx.execute({sql:"SELECT role FROM users WHERE id=? AND status='active'",args:[actorId]});
    const role = actor.rows[0]?.role;
    if (!isRole(role) || !can(role,'article:review')) throw new ReviewDenied();
    const result = await tx.execute({
      sql: `SELECT title,subtitle,body,submitter_id,rubric_slug FROM articles WHERE id=? AND version=?
        AND status IN ('submitted','under_review','published')`, args:[id,version],
    });
    const article = result.rows[0];
    if (!article) throw new ReviewConflict();
    if (role !== 'superuser' && article.submitter_id === actorId) throw new ReviewDenied();
    const slug = await validateRubric(tx,value,true);
    if (slug !== article.rubric_slug) {
      await tx.execute({sql:"UPDATE articles SET rubric_slug=?,version=version+1,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?",args:[slug,id]});
      await tx.execute({sql:'INSERT INTO article_revisions(id,article_id,version,editor_id,title,subtitle,body,rubric_slug) VALUES(?,?,?,?,?,?,?,?)',
        args:[randomUUID(),id,version+1,actorId,article.title,article.subtitle,article.body,slug]});
      await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,'article.rubric_changed','article',?,?)",
        args:[randomUUID(),actorId,id,`${article.rubric_slug ?? 'Без рубрики'} → ${slug}`]});
    }
    await tx.commit();
  } catch (error) {
    await tx.rollback().catch(()=>{});
    throw error;
  }
}
