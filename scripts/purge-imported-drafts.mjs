// Removes every article created by the bulk import (audit event «article.imported») with its dependent rows.
// Owner-requested cleanup of test imports, 20.12.2026. Run by .github/workflows/turso-migrate.yml (task purge-imported-drafts).
// mode=check only lists; mode=apply deletes in one transaction. Published imports are never deleted here.
// Logs are public (public repo): only ids, statuses and sizes are printed, never titles, names or text.
import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

const hash=id=>createHash('sha256').update(id).digest('hex').slice(0,16);
const SAFE_STATUSES=new Set(['draft','changes_requested','submitted','under_review','approved','rejected','hidden','removed']);

async function hasTable(db,name){
  return (await db.execute({sql:"SELECT 1 AS t FROM sqlite_master WHERE type='table' AND name=? LIMIT 1",args:[name]})).rows.length>0;
}
export async function listImported(db){
  const rows=(await db.execute(`SELECT a.id,a.status,a.created_at,length(a.body) AS body_chars,
      (SELECT count(*) FROM media_files m WHERE m.article_id=a.id) AS media
    FROM articles a WHERE a.id IN (SELECT target_id FROM audit_events WHERE event_type='article.imported' AND target_type='article')
    ORDER BY a.created_at,a.id`)).rows;
  return rows.map(r=>({id:String(r.id),status:String(r.status),createdAt:String(r.created_at),bodyChars:Number(r.body_chars),media:Number(r.media)}));
}
async function counts(db){
  const one=async sql=>Number((await db.execute(sql)).rows[0].n);
  return {articles:await one('SELECT count(*) n FROM articles'),media:await one('SELECT count(*) n FROM media_files'),
    imported:(await listImported(db)).length};
}

export async function purgeImportedDrafts(db,{apply}){
  const before=await counts(db);
  const targets=await listImported(db);
  const report={before,targets,deleted:0,after:null};
  const blocked=targets.filter(t=>!SAFE_STATUSES.has(t.status));
  if(blocked.length)throw Error(`Refusing: ${blocked.length} imported article(s) are published: ${blocked.map(b=>b.id).join(', ')}`);
  if(!apply||!targets.length){report.after=before;return report;}
  const claims=await hasTable(db,'author_claims'),notices=await hasTable(db,'article_notice_reads');
  const tx=await db.transaction('write');
  try{
    for(const {id} of targets){
      const edits=(await tx.execute({sql:'SELECT id FROM article_edits WHERE article_id=?',args:[id]})).rows.map(r=>String(r.id));
      for(const edit of edits)await tx.execute({sql:'DELETE FROM article_edit_media WHERE edit_id=?',args:[edit]});
      await tx.execute({sql:'DELETE FROM article_edits WHERE article_id=?',args:[id]});
      for(const table of ['media_files','article_appeals','article_revisions','reviews','provenance'])
        await tx.execute({sql:`DELETE FROM ${table} WHERE article_id=?`,args:[id]});
      if(claims)await tx.execute({sql:'DELETE FROM author_claims WHERE article_id=?',args:[id]});
      if(notices)await tx.execute({sql:'DELETE FROM article_notice_reads WHERE article_id=?',args:[id]});
      await tx.execute({sql:'UPDATE removal_requests SET article_id=NULL WHERE article_id=?',args:[id]});
      await tx.execute({sql:"UPDATE audit_events SET target_id=?,description=NULL WHERE target_id=? AND target_type='article'",args:[hash(id),id]});
      const gone=await tx.execute({sql:'DELETE FROM articles WHERE id=?',args:[id]});
      if(gone.rowsAffected!==1)throw Error('Article vanished during purge: '+id);
      report.deleted++;
    }
    await tx.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES(?,NULL,'import.purged','import',?,?)",
      args:[randomUUID(),randomUUID(),`По просьбе владельца удалены импортированные черновики: ${report.deleted}.`]});
    await tx.commit();
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
  report.after=await counts(db);
  if(report.after.imported!==0||report.after.articles!==before.articles-report.deleted)throw Error('Counts after purge do not match');
  return report;
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const {createClient}=await import('@libsql/client');
  const mode=process.argv[2];
  if(!['check','apply'].includes(mode))throw Error('mode must be check or apply');
  const url=process.env.MIGRATE_DB_URL,authToken=process.env.MIGRATE_DB_TOKEN;
  if(!url||!authToken)throw Error('Database URL or token missing');
  const db=createClient({url,authToken});
  const report=await purgeImportedDrafts(db,{apply:mode==='apply'});
  console.log(JSON.stringify({mode,before:report.before,targets:report.targets,deleted:report.deleted,after:report.after},null,1));
  db.close();
}
