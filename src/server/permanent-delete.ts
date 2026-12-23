/** Permanent purge is owner-only and intentionally never called without explicit interactive confirmation. */
import {createHash,randomUUID} from 'node:crypto';
import type {Client} from '@libsql/client';
import {AppealConflict,AppealDenied,AppealValidation} from './appeal-service.ts';
import {authorNoticesReady} from './author-notices.ts';
import {facebookAuthorsReady} from './facebook-authors.ts';
import {rememberPurgedSource} from './purged-sources.ts';

export async function permanentlyDeleteArticle(
  db:Pick<Client,'transaction'>,actorId:string,articleId:string,expectedVersion:number,confirmation:unknown,reason:unknown,
):Promise<void>{
  if(confirmation!=='УДАЛИТЬ')throw new AppealValidation('Для удаления введи УДАЛИТЬ.');
  if(!Number.isSafeInteger(expectedVersion)||expectedVersion<1)throw new AppealConflict();
  if(typeof reason!=='string'||reason.trim().length<10||reason.length>2000||reason.includes('\0'))
    throw new AppealValidation('Напиши причину удаления (от 10 до 2000 символов).');
  const tx=await db.transaction('write');
  try{
    const actor=await tx.execute({sql:"SELECT role,status FROM users WHERE id=?",args:[actorId]});
    if(actor.rows[0]?.status!=='active'||actor.rows[0]?.role!=='superuser')throw new AppealDenied();
    const a=await tx.execute({sql:"SELECT id,version,source_url FROM articles WHERE id=?",args:[articleId]});
    if(!a.rows[0]||Number(a.rows[0].version)!==expectedVersion)throw new AppealConflict();
    // Dependent editorial copies are removed in the same transaction.
    await tx.execute({sql:"DELETE FROM media_files WHERE article_id=?",args:[articleId]});
    await tx.execute({sql:"DELETE FROM article_appeals WHERE article_id=?",args:[articleId]});
    await tx.execute({sql:"DELETE FROM article_revisions WHERE article_id=?",args:[articleId]});
    await tx.execute({sql:"DELETE FROM reviews WHERE article_id=?",args:[articleId]});
    await tx.execute({sql:"DELETE FROM provenance WHERE article_id=?",args:[articleId]});
    if(await facebookAuthorsReady(tx))await tx.execute({sql:"DELETE FROM author_claims WHERE article_id=?",args:[articleId]});
    if(await authorNoticesReady(tx))await tx.execute({sql:"DELETE FROM article_notice_reads WHERE article_id=?",args:[articleId]});
    // Legal requests remain as separate restricted documents, but no longer link to a deleted article.
    await tx.execute({sql:"UPDATE removal_requests SET article_id=NULL WHERE article_id=?",args:[articleId]});
    // Keep the append-only audit trail without the old target identifier, description or body.
    await tx.execute({sql:"UPDATE audit_events SET target_id=?,description=NULL WHERE target_id=? AND target_type='article'",
      args:[createHash('sha256').update(articleId).digest('hex').slice(0,16),articleId]});
    const deleted=await tx.execute({sql:"DELETE FROM articles WHERE id=? AND version=?",args:[articleId,expectedVersion]});
    if(deleted.rowsAffected!==1)throw new AppealConflict();
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,?,?,?,?,?)",
      args:[randomUUID(),actorId,'article.purged','article_deleted',
        createHash('sha256').update(articleId).digest('hex').slice(0,16),reason.trim()]});
    await rememberPurgedSource(tx,a.rows[0].source_url,reason.trim());
    await tx.commit();
  }catch(err){await tx.rollback().catch(()=>{});throw err;}
}
