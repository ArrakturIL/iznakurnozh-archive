import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {
 getPublishedArticle,listPublishedArticles,searchPublishedArticles,
} from '../../src/server/public-articles.ts';
import {archiveReturnPath} from '../../src/server/archive-navigation.ts';
import {publishedArticlePaths} from '../../src/server/public-sitemap.ts';

test('hidden, removed and unverified texts never appear in article, search, author list or sitemap',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'izna-public-'));
 const db=createClient({url:'file:'+join(dir,'public.sqlite')});
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
 await db.executeMultiple(readFileSync('db/migrations/0006_rubrics.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0004_author_profiles.sql','utf8'));
 for(const [id,role] of [['writer','user'],['editor','admin']])
   await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',args:[id,id,id+'@example.org','testhash',role]});
 const kinds=['published','hidden','removed','draft','under_review'];
 for(let i=0;i<kinds.length;i++){
   const id='00000000-0000-4000-8000-'+String(i+1).padStart(12,'0');
   await db.execute({
     sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,
       rights_verified_by,rights_verified_at,published_at,status)
       VALUES(?,'writer',?,?,?,'permission','editor','2026-11-01','2026-11-01',?)`,
     args:[id,'Secret visibility '+kinds[i],'Archive Writer','Body '+kinds[i],kinds[i]],
   });
 }
 const all=await listPublishedArticles(db);
 assert.equal(all.length,1);
 const id=all[0].id;
 assert.match(all[0].title,/published/);
 assert.equal((await searchPublishedArticles(db,{query:'Secret visibility'})).length,1);
 assert.equal((await searchPublishedArticles(db,{query:'hidden'})).length,0);
 assert.deepEqual(await publishedArticlePaths(db),['/archive/p/'+id]);
 for(let i=2;i<=5;i++){
   const other='00000000-0000-4000-8000-'+String(i).padStart(12,'0');
   assert.equal(await getPublishedArticle(db,other),null);
 }
 // The same database article, not a client-side stale catalogue snapshot.
 await db.execute({sql:"UPDATE articles SET status='hidden' WHERE id=?",args:[id]});
 assert.equal(await getPublishedArticle(db,id),null);
 assert.deepEqual(await listPublishedArticles(db),[]);
 assert.deepEqual(await searchPublishedArticles(db,{query:'published'}),[]);
 assert.deepEqual(await publishedArticlePaths(db),[]);
 await db.execute({sql:"UPDATE articles SET status='removed' WHERE id=?",args:[id]});
 assert.deepEqual(await publishedArticlePaths(db),[]);
 // Status alone is not sufficient: rights verification must exist.
 await db.execute({sql:"UPDATE articles SET status='published',rights_verified_at=NULL WHERE id=?",args:[id]});
 assert.equal(await getPublishedArticle(db,id),null);
 assert.deepEqual(await publishedArticlePaths(db),[]);
});

test('sitemap lists every published article, however many there are',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'izna-sitemap-'));
 const db=createClient({url:'file:'+join(dir,'public.sqlite')});
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 for(const m of ['0001_initial','0004_author_profiles','0006_rubrics'])await db.executeMultiple(readFileSync('db/migrations/'+m+'.sql','utf8'));
 await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('writer','writer','writer@example.org','testhash')");
 const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
 await db.batch(Array.from({length:250},(_,i)=>({
   sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,rights_verified_by,rights_verified_at,published_at,status) VALUES(?,'writer',?,'Автор','Текст','permission','writer','2026-01-01',?,?)",
   args:[id(i),'Статья '+i,'2026-01-01T00:00:'+String(i).padStart(3,'0'),i===249?'hidden':'published'],
 })),'write');
 const paths=await publishedArticlePaths(db);
 assert.equal(paths.length,249);
 assert.equal(new Set(paths).size,249);
 assert.equal(paths[0],'/archive/p/'+id(248),'newest first');
 assert.ok(!paths.includes('/archive/p/'+id(249)));
});

test('search folds Cyrillic case in titles, bodies and authors and treats glob characters literally',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'izna-cyrillic-'));
 const db=createClient({url:'file:'+join(dir,'public.sqlite')});
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 for (const name of ['0001_initial','0004_author_profiles','0006_rubrics']) await db.executeMultiple(readFileSync('db/migrations/'+name+'.sql','utf8'));
 await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('writer','writer','writer@example.org','testhash')");
 await db.execute(`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,rights_verified_by,rights_verified_at,published_at,status,rubric_slug)
  VALUES('00000000-0000-4000-8000-000000000001','writer','Ёж и CHaT','СтЕпАн','ПеРеКрЁсТоК [*?]','own','writer','2026-11-01','2026-11-01','published','history'),
  ('00000000-0000-4000-8000-000000000002','writer','Еж и чаты','Автор','Другое','own','writer','2026-11-02','2026-11-02','published',NULL)`);
 for(const query of ['ёж','ЁЖ И chat','перекрёсток','СТЕПАН','[*?]']){
  assert.deepEqual((await searchPublishedArticles(db,{query,rubric:'history',year:'2026'})).map(row=>row.title),['Ёж и CHaT']);
 }
 assert.deepEqual((await searchPublishedArticles(db,{query:'ЕЖ'})).map(row=>row.title),['Еж и чаты']);
 assert.deepEqual(await searchPublishedArticles(db,{query:'[Ёё]'}),[]);
 assert.deepEqual(await searchPublishedArticles(db,{query:'%'}),[]);
});


test('article return navigation accepts only catalogue routes and public filters',()=>{
 assert.equal(archiveReturnPath('/archive/r/history/?year=2025&sort=old&private=1'),'/archive/r/history?year=2025&sort=old#archive-results');
 assert.equal(archiveReturnPath('/archive/p/private-id'),null);
 assert.equal(archiveReturnPath('/archive/../cabinet'),null);
 assert.equal(archiveReturnPath('//other.example/archive'),null);
 assert.equal(archiveReturnPath('https://other.example/archive'),null);
});
