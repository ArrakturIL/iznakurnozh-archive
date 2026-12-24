import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {previewImport,commitImport} from '../../src/server/article-import.ts';
import {purgeImportedDrafts} from '../../scripts/purge-imported-drafts.mjs';
import {listOwnArticles} from '../../src/server/article-service.ts';

function fresh(t,upTo){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 s.exec('PRAGMA foreign_keys=ON');
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())if(!upTo||f<=upTo||f==='0020_article_subtitle.sql')s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},
  async transaction(){s.exec('BEGIN IMMEDIATE');return{execute:db.execute,commit:async()=>s.exec('COMMIT'),rollback:async()=>s.exec('ROLLBACK')};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser')");
 s.exec("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES('demo','owner','Демо','немо','Демонстрационный текст','own','published','2026-01-01','owner','2026-01-02')");
 return {s,db};
}
const rec=n=>JSON.stringify({title:'Пост '+n,author:'Автор',author_url:'facebook.com/someauthor',body:'Текст '+n,source_url:'https://www.facebook.com/groups/g/posts/'+(100+n)});
async function importDrafts(s,db,n){
 const text=Array.from({length:n},(_,i)=>rec(i+1)).join('\n');
 const p=await previewImport(db,'owner',text);
 const {created}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:p.counts.create});
 s.prepare("INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,alt,caption,data,seq) VALUES('m1',?,?,'owner','image/webp',1,1,1,'','',x'00',1)").run('a'.repeat(64),created[0].id);
 s.prepare("INSERT INTO article_revisions(id,article_id,version,editor_id,title,body) VALUES('r1',?,2,'owner','t','b')").run(created[0].id);
 return {created,text};
}

for(const [label,upTo] of [['with migration 0014',null],['before migration 0014','0013_rubric_sociology.sql']])
test('purge lists imported drafts, check writes nothing, apply removes them with photos and keeps other texts — '+label,async t=>{
 const {s,db}=fresh(t,upTo);
 const {created,text}=await importDrafts(s,db,3);
 const check=await purgeImportedDrafts(db,{apply:false});
 assert.deepEqual(check.targets.map(x=>x.id).sort(),created.map(c=>c.id).sort());
 assert.equal(check.targets.find(x=>x.id===created[0].id).media,1);
 assert.equal(check.deleted,0);
 assert.equal(s.prepare('SELECT count(*) n FROM articles').get().n,4);
 const done=await purgeImportedDrafts(db,{apply:true});
 assert.equal(done.deleted,3);
 assert.deepEqual(done.after,{articles:1,media:0,imported:0});
 assert.equal(s.prepare("SELECT id FROM articles").get().id,'demo');
 assert.equal(s.prepare('SELECT count(*) n FROM article_revisions').get().n,0);
 assert.equal(s.prepare("SELECT count(*) n FROM audit_events WHERE event_type='import.purged'").get().n,1);
 for(const c of created)assert.equal(s.prepare('SELECT count(*) n FROM audit_events WHERE target_id=?').get(c.id).n,0,'audit keeps no old article id');
 assert.equal((await purgeImportedDrafts(db,{apply:true})).deleted,0,'repeat is a no-op');
 assert.equal((await previewImport(db,'owner',text)).counts.create,3,'the same export can be imported again afterwards');
});

test('purge refuses to touch an imported post that is already published',async t=>{
 const {s,db}=fresh(t);
 const {created}=await importDrafts(s,db,2);
 s.prepare("UPDATE articles SET status='published' WHERE id=?").run(created[1].id);
 await assert.rejects(purgeImportedDrafts(db,{apply:true}),/Refusing/);
 assert.equal(s.prepare('SELECT count(*) n FROM articles').get().n,3);
});

test('imported drafts are not the importer’s own materials: listed separately',async t=>{
 const {s,db}=fresh(t);
 const {created}=await importDrafts(s,db,3);
 assert.deepEqual((await listOwnArticles(db,'owner')).map(a=>a.id),['demo']);
 assert.deepEqual((await listOwnArticles(db,'owner','imported')).map(a=>a.id).sort(),created.map(c=>c.id).sort());
 assert.equal((await listOwnArticles(db,'owner','all')).length,4);
});
