// Removes one disposable test account (login prefix «proverka-») and everything it created.
// Run by .github/workflows/turso-migrate.yml (task purge-test-account), owner-approved per run.
// mode=check does the same work in a transaction and rolls it back, so its report is exact; mode=apply commits.
// Refuses, without writing, when the account reached anything that is not its own: see the guards below.
// Logs are public (public repo): only the login, table names and counts are printed.
import {createHash,randomUUID} from 'node:crypto';
import {pathToFileURL} from 'node:url';

export const TEST_LOGIN=/^proverka-[a-z0-9-]{3,40}$/;
const hash=id=>createHash('sha256').update(id).digest('hex').slice(0,16);
// Rows that belong to the account alone. Any other table that still points at it stops the purge.
const PERSONAL=['sessions','profiles','slug_redirects','facebook_links','author_claims','article_notice_reads'];

async function rows(db,sql,args=[]){return (await db.execute({sql,args})).rows;}
async function tables(db){
  return (await rows(db,"SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")).map(r=>String(r.name));
}
/** Every foreign key in the live schema, so that a table added later is noticed and not silently orphaned. */
async function references(db,names,parent){
  const found=[];
  for(const table of names)for(const key of await rows(db,`SELECT "from" AS col,"table" AS parent FROM pragma_foreign_key_list('${table}')`))
    if(String(key.parent)===parent)found.push({table,column:String(key.col)});
  return found;
}

export async function purgeTestAccount(db,login,{apply}){
  if(typeof login!=='string'||!TEST_LOGIN.test(login))throw Error('Refusing: only a login that starts with «proverka-» can be purged');
  const names=await tables(db),toUsers=await references(db,names,'users'),toArticles=await references(db,names,'articles');
  const tx=await db.transaction('write');
  try{
    const user=(await rows(tx,'SELECT id,role FROM users WHERE login=?',[login]))[0];
    if(!user){await tx.rollback();return {login,found:false,applied:false,deleted:{}};}
    if(!['user','moderator'].includes(String(user.role)))throw Error('Refusing: the account has the role '+user.role);
    const id=String(user.id),deleted={};
    const remove=async(table,where,args)=>{
      const n=Number((await tx.execute({sql:`DELETE FROM ${table} WHERE ${where}`,args})).rowsAffected);
      if(n)deleted[table]=(deleted[table]??0)+n;
    };
    if((await rows(tx,"SELECT 1 FROM articles WHERE submitter_id=? AND (status='published' OR published_at IS NOT NULL) LIMIT 1",[id])).length)
      throw Error('Refusing: the account has a published article');
    if(names.includes('author_claims')&&(await rows(tx,"SELECT 1 FROM author_claims WHERE user_id=? AND decision='mine' LIMIT 1",[id])).length)
      throw Error('Refusing: the account claimed a post from the archive');
    for(const article of await rows(tx,'SELECT id FROM articles WHERE submitter_id=?',[id])){
      const articleId=String(article.id);
      await remove('article_edit_media','edit_id IN (SELECT id FROM article_edits WHERE article_id=?)',[articleId]);
      for(const {table,column} of toArticles)
        if(table==='removal_requests'){
          if((await rows(tx,`SELECT 1 FROM removal_requests WHERE ${column}=? LIMIT 1`,[articleId])).length)throw Error('Refusing: a removal request names a test article');
        }else if(table!=='article_edits')await remove(table,column+'=?',[articleId]);
      await remove('article_edits','article_id=?',[articleId]);
      // What others did to the test text (a review decision) stays in the log without the text's id, as after a normal purge.
      await tx.execute({sql:"UPDATE audit_events SET target_id=?,description=NULL WHERE target_id=? AND target_type='article' AND actor_id IS NOT ?",args:[hash(articleId),articleId,id]});
      await remove('articles','id=?',[articleId]);
    }
    for(const table of PERSONAL)if(names.includes(table))await remove(table,'user_id=?',[id]);
    await remove('audit_events','actor_id=?',[id]);
    await tx.execute({sql:"UPDATE audit_events SET target_id=?,description=NULL WHERE target_id=? AND target_type='user'",args:[hash(id),id]});
    // One query for all tables: a remote write transaction has only a few seconds.
    const left=await rows(tx,toUsers.map(({table,column})=>`SELECT '${table}.${column}' AS place WHERE EXISTS(SELECT 1 FROM ${table} WHERE ${column}=?1)`).join(' UNION ALL '),[id]);
    if(left.length)throw Error(`Refusing: ${left.map(r=>r.place).join(', ')} still points at the account`);
    await remove('users','id=?',[id]);
    if(deleted.users!==1)throw Error('The account vanished during the purge');
    if(apply)await tx.commit();else await tx.rollback();
    return {login,found:true,applied:apply,deleted};
  }catch(e){await tx.rollback().catch(()=>{});throw e;}
}

if(import.meta.url===pathToFileURL(process.argv[1]??'').href){
  const {createClient}=await import('@libsql/client');
  const [login,mode]=process.argv.slice(2);
  if(!['check','apply'].includes(mode))throw Error('mode must be check or apply');
  const url=process.env.MIGRATE_DB_URL,authToken=process.env.MIGRATE_DB_TOKEN;
  if(!url||!authToken)throw Error('Database URL or token missing');
  const db=createClient({url,authToken});
  const count=async()=>Object.fromEntries(await Promise.all(['users','articles','media_files','audit_events'].map(async t=>[t,Number((await db.execute(`SELECT count(*) n FROM ${t}`)).rows[0].n)])));
  const before=await count();
  const report=await purgeTestAccount(db,login,{apply:mode==='apply'});
  console.log(JSON.stringify({mode,...report,before,after:await count()},null,1));
  db.close();
}
