import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readdirSync,readFileSync} from 'node:fs';
import {createDraft,submitArticle} from '../../src/server/article-service.ts';
import {changeArticleRubric} from '../../src/server/rubric-review.ts';
import {listRubrics,searchPublishedArticles} from '../../src/server/public-articles.ts';

// All service calls share this real in-memory SQLite connection, including transactions.
function client(sqlite) {
  const db = {
    async execute(statement) {
      const {sql,args=[]} = typeof statement === 'string' ? {sql:statement} : statement;
      const query = sqlite.prepare(sql);
      if (query.columns().length) return {rows:query.all(...args),rowsAffected:0};
      return {rows:[],rowsAffected:query.run(...args).changes};
    },
    async transaction() {
      sqlite.exec('BEGIN IMMEDIATE');
      return {execute:db.execute,commit:async()=>sqlite.exec('COMMIT'),rollback:async()=>sqlite.exec('ROLLBACK')};
    },
  };
  return db;
}
for (const seeded of [false,true]) test('rubric migration and lifecycle, seeded='+seeded,async t=>{
  const sqlite = new DatabaseSync(':memory:');
  t.after(()=>sqlite.close());
  const apply = name=>sqlite.exec(readFileSync('db/migrations/'+name,'utf8'));
  for (const name of readdirSync('db/migrations').filter(n=>n<'0006').sort()) apply(name);
  function users() {
    sqlite.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('writer','writer','w@example.org','test','user'),('staff','staff','s@example.org','test','moderator')");
    sqlite.exec("INSERT INTO profiles(user_id,slug) VALUES('writer','writer')");
  }
  if (seeded) {
    users();
    for (let i=0;i<3;i++) sqlite.prepare("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_by,rights_verified_at,published_at) VALUES(?,'writer','Legacy','Author','Text','own','published','staff','2026','2026')").run(String(i));
  }
  apply('0006_rubrics.sql');
  for (const name of readdirSync('db/migrations').filter(n=>n>'0006_rubrics.sql').sort()) apply(name);
  if (!seeded) users();
  const db=client(sqlite);
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM articles WHERE rubric_slug IS NULL').get().n,seeded?3:0);
  const fields={title:'Title',author:'Author',body:'Text',rightsStatus:'own'};
  const empty=await createDraft(db,'writer',fields);
  await assert.rejects(submitArticle(db,'writer',empty.id,1),/Выберите рубрику/);
  await assert.rejects(createDraft(db,'writer',{...fields,rubricSlug:'unknown'}),/Выберите рубрику/);
  const a=await createDraft(db,'writer',{...fields,rubricSlug:'history'});
  await submitArticle(db,'writer',a.id,1);
  await changeArticleRubric(db,'staff',a.id,2,'physics');
  assert.equal(sqlite.prepare("SELECT description FROM audit_events WHERE event_type='article.rubric_changed'").get().description,'history → physics');
  sqlite.prepare("UPDATE articles SET status='published',rights_verified_by='staff',rights_verified_at='2026',published_at='2026' WHERE id=?").run(a.id);
  assert.equal((await searchPublishedArticles(db,{rubric:'physics'})).length,1);
  assert.equal((await searchPublishedArticles(db,{rubric:'history'})).length,0);
  for(const status of ['published','hidden','removed']) {
    sqlite.prepare('UPDATE articles SET status=? WHERE id=?').run(status,a.id);
    assert.equal((await listRubrics(db)).find(r=>r.slug==='physics').count,status==='published'?1:0);
  }
});
