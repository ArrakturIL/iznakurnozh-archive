import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {previewImport,commitImport} from '../../src/server/article-import.ts';
import {parseTargets,purgeArticles} from '../../scripts/purge-articles.mjs';

async function fresh(t){
 const s=new DatabaseSync(':memory:');t.after(()=>s.close());
 s.exec('PRAGMA foreign_keys=ON');
 for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())s.exec(readFileSync('db/migrations/'+f,'utf8'));
 const db={async execute(stmt){const {sql,args=[]}=typeof stmt==='string'?{sql:stmt}:stmt;const q=s.prepare(sql);return q.columns().length?{rows:q.all(...args),rowsAffected:0}:{rows:[],rowsAffected:q.run(...args).changes};},
  async transaction(){s.exec('BEGIN IMMEDIATE');return{execute:db.execute,commit:async()=>s.exec('COMMIT'),rollback:async()=>s.exec('ROLLBACK')};}};
 s.exec("INSERT INTO users(id,login,email,password_hash,role) VALUES('owner','nemo','o@example.org','x','superuser')");
 const text=[1,2,3].map(n=>JSON.stringify({title:'Пост '+n,author:'Автор',author_url:'facebook.com/someauthor',body:'Текст '+n,source_url:'https://www.facebook.com/groups/g/posts/'+(10000+n)})).join('\n');
 const {created}=await commitImport(db,'owner',{text,rightsStatus:'permission',expectedCreate:3});
 return {s,db,text,ids:created.map(c=>c.id)};
}
const reason='По просьбе владельца';
const left=s=>s.prepare('SELECT id FROM articles').all().map(r=>r.id).sort();

test('check only reports; apply deletes the named articles, keeps the rest and records it in the journal',async t=>{
 const {s,db,text,ids}=await fresh(t);
 const targets=parseTargets(`${ids[0]}=10001, ${ids[1]}=10002`);
 const check=await purgeArticles(db,targets,{apply:false,reason});
 assert.deepEqual([check.deleted,check.before,check.after],[0,3,3]);
 assert.equal(left(s).length,3);
 assert.ok(!JSON.stringify(check).includes('Пост 1'),'public log carries no titles');
 const done=await purgeArticles(db,targets,{apply:true,reason});
 assert.deepEqual([done.deleted,done.after],[2,1]);
 assert.deepEqual(left(s),[ids[2]]);
 assert.equal(s.prepare("SELECT count(*) n FROM audit_events WHERE event_type='article.purged' AND description=?").get(reason).n,2);
 assert.deepEqual((await previewImport(db,'owner',text)).counts,{create:0,update:0,skip:3,error:0});
});

test('one wrong target stops the whole run before anything is deleted',async t=>{
 const {s,db,ids}=await fresh(t);
 await assert.rejects(purgeArticles(db,parseTargets(`${ids[0]}=10001 ${ids[1]}=10003`),{apply:true,reason}),/is not post/);
 await assert.rejects(purgeArticles(db,parseTargets(`${ids[0]}=10001 ${'0'.repeat(8)}-0000-0000-0000-${'0'.repeat(12)}=10002`),{apply:true,reason}),/no such article/);
 assert.equal(left(s).length,3);
 for(const bad of ['','*',ids[0],ids[0]+"=1' OR 1",`${ids[0]}=10001 ${ids[0]}=10001`])assert.throws(()=>parseTargets(bad),/Refusing/);
});
