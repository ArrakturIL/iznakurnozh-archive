// Permanently deletes the named articles, exactly as «Удалить навсегда» on the site does (same server function).
// Run by .github/workflows/turso-migrate.yml (task purge-articles), owner-approved per run.
// Each target is <article id>=<Facebook post number>: both must match, otherwise nothing is deleted.
// Logs are public (public repo): only ids, statuses and sizes are printed, never titles, names or text.
import {pathToFileURL} from 'node:url';
import {permanentlyDeleteArticle} from '../src/server/permanent-delete.ts';

const TARGET=/^([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12})=(\d{5,25})$/;
const MAX=10;

export function parseTargets(text){
  const items=String(text??'').split(/[\s,]+/).filter(Boolean).map(item=>{
    const m=TARGET.exec(item);
    if(!m)throw Error('Refusing: a target must look like <article id>=<post number>');
    return {id:m[1],post:m[2]};
  });
  if(!items.length||items.length>MAX)throw Error(`Refusing: name 1 to ${MAX} articles`);
  if(new Set(items.map(i=>i.id)).size!==items.length)throw Error('Refusing: an article is named twice');
  return items;
}

export async function purgeArticles(db,targets,{apply,reason}){
  const count=async()=>Number((await db.execute('SELECT count(*) n FROM articles')).rows[0].n);
  const before=await count(),found=[];
  for(const {id,post} of targets){
    const row=(await db.execute({sql:`SELECT id,version,status,source_url,length(body) AS chars,
      (SELECT count(*) FROM media_files m WHERE m.article_id=articles.id) AS media,
      (SELECT count(*) FROM article_edits e WHERE e.article_id=articles.id) AS edits FROM articles WHERE id=?`,args:[id]})).rows[0];
    if(!row)throw Error('Refusing: no such article '+id);
    if(!new RegExp(`/(?:posts|permalink)/${post}/?$`).test(String(row.source_url??'')))throw Error(`Refusing: ${id} is not post ${post}`);
    if(Number(row.edits))throw Error(`Refusing: ${id} has edits made on the site`);
    found.push({id,post,version:Number(row.version),status:String(row.status),chars:Number(row.chars),media:Number(row.media)});
  }
  if(apply){
    const owner=(await db.execute("SELECT id FROM users WHERE role='superuser' AND status='active'")).rows;
    if(owner.length!==1)throw Error('Refusing: expected exactly one owner account');
    for(const a of found)await permanentlyDeleteArticle(db,String(owner[0].id),a.id,a.version,'УДАЛИТЬ',reason);
  }
  const after=await count();
  if(before-after!==(apply?found.length:0))throw Error('Counts after purge do not match');
  return {before,targets:found,deleted:apply?found.length:0,after};
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const {createClient}=await import('@libsql/client');
  const [text,mode]=process.argv.slice(2);
  if(!['check','apply'].includes(mode))throw Error('mode must be check or apply');
  const targets=parseTargets(text);
  const url=process.env.MIGRATE_DB_URL,authToken=process.env.MIGRATE_DB_TOKEN;
  if(!url||!authToken)throw Error('Database URL or token missing');
  const db=createClient({url,authToken});
  const report=await purgeArticles(db,targets,{apply:mode==='apply',reason:'По просьбе владельца, через GitHub Actions.'});
  console.log(JSON.stringify({mode,...report},null,1));
  db.close();
}
