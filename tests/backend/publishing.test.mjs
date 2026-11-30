import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,readFileSync,rmSync } from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {reviewArticle,ReviewValidationError,ReviewDenied} from '../../src/server/moderation-service.ts';
import {getPublishedArticle,listPublishedArticles,searchPublishedArticles} from '../../src/server/public-articles.ts';
import {requestRemoval,listRemovalRequests,resolveRemoval,RemovalConflictError,RemovalDeniedError,RemovalValidationError} from '../../src/server/removal-service.ts';

async function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'izna-publish-'));
  const db=createClient({url:'file:'+join(dir,'archive.sqlite')});
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0006_rubrics.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0004_author_profiles.sql','utf8'));
  for(const [id,role] of [['owner','user'],['mod','moderator'],['admin','admin'],['super','superuser']]){
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)',
      args:[id,id,id+'@example.org','testhash',role]});
  }
  await db.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,submitted_at)
    VALUES ('33333333-3333-4333-8333-333333333333','owner','Test story','Author','Secret text','permission','under_review','2026-01-01T00:00:00Z')`});
  return db;
}
const id='33333333-3333-4333-8333-333333333333';

test('final approval atomically publishes only when rights confirmed',async t=>{
  const db=await fixture(t);
  assert.equal((await listPublishedArticles(db)).length,0);
  await assert.rejects(()=>reviewArticle(db,'admin',id,1,'approved','Checked rights'),ReviewValidationError);
  await assert.rejects(()=>reviewArticle(db,'mod',id,1,'approved','Checked rights',true),ReviewDenied);
  assert.equal(await getPublishedArticle(db,id),null);
  const state=await reviewArticle(db,'admin',id,1,'approved','I verified permission',true);
  assert.deepEqual(state,{status:'published',version:2});
  const published=await getPublishedArticle(db,id);
  assert.equal(published.title,'Test story');
  assert.ok(published.publishedAt);
  assert.equal((await listPublishedArticles(db)).length,1);
  const dbRow=(await db.execute({sql:'SELECT rights_verified_by,rights_verified_at FROM articles WHERE id=?',args:[id]})).rows[0];
  assert.equal(dbRow.rights_verified_by,'admin');
  assert.ok(dbRow.rights_verified_at);
  assert.equal((await db.execute('SELECT count(*) AS n FROM reviews')).rows[0].n,1);
  assert.equal((await db.execute('SELECT count(*) AS n FROM audit_events')).rows[0].n,1);
  await assert.rejects(()=>reviewArticle(db,'admin',id,1,'approved','Again',true));
  assert.equal((await listPublishedArticles(db)).length,1);
});

test('public catalogue search filters before rendering and ignores SQL wildcard input',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'admin',id,1,'approved','Rights verified',true);
  assert.equal((await searchPublishedArticles(db,{query:'test story'})).length,1);
  assert.equal((await searchPublishedArticles(db,{query:'someone else'})).length,0);
  assert.equal((await searchPublishedArticles(db,{query:'%'})).length,0);
  assert.equal((await searchPublishedArticles(db,{year:'2026'})).length,1);
  assert.equal((await searchPublishedArticles(db,{year:'2025'})).length,0);
});
test('uncertain rights block publication even if staff confirms',async t=>{
  const db=await fixture(t);
  await db.execute({sql:"UPDATE articles SET rights_status='review' WHERE id=?",args:[id]});
  await assert.rejects(()=>reviewArticle(db,'admin',id,1,'approved','Checked rights',true),ReviewValidationError);
  assert.equal(await getPublishedArticle(db,id),null);
});

test('hidden and unverified records never leak through public queries',async t=>{
  const db=await fixture(t);
  await db.execute({sql:"UPDATE articles SET status='published',published_at='2026-01-01',version=3 WHERE id=?",args:[id]});
  assert.equal(await getPublishedArticle(db,id),null);
  await db.execute({sql:"UPDATE articles SET rights_verified_by='admin',rights_verified_at='2026-01-01' WHERE id=?",args:[id]});
  assert.ok(await getPublishedArticle(db,id));
  await reviewArticle(db,'mod',id,3,'hidden','Reported author request');
  assert.equal(await getPublishedArticle(db,id),null);
  assert.equal((await listPublishedArticles(db)).length,0);
  assert.equal(await getPublishedArticle(db,'not-an-id'),null);
});

test('anonymous request intake stores private contact without hiding or leaking it',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'admin',id,1,'approved','Checked source rights',true);
  const url='https://archive.example/archive/p/'+id;
  await requestRemoval(db,{sourceUrl:url,contact:'Private contact',comment:'I am the author'},'https://archive.example');
  assert.ok(await getPublishedArticle(db,id));
  const rows=(await db.execute('SELECT * FROM removal_requests')).rows;
  assert.equal(rows.length,1);
  assert.equal(rows[0].requester_contact,'Private contact');
  assert.equal(rows[0].article_id,id);
  assert.equal(rows[0].status,'pending');
  assert.equal(JSON.stringify(await getPublishedArticle(db,id)).includes('Private contact'),false);
  await assert.rejects(()=>listRemovalRequests(db,'owner'),RemovalDeniedError);
  const queue=await listRemovalRequests(db,'mod');
  assert.equal(queue.length,1);
  assert.equal(queue[0].contact,'Private contact');
  await assert.rejects(()=>resolveRemoval(db,'owner',String(rows[0].id),'hide','Verified claim'),RemovalDeniedError);
  await resolveRemoval(db,'mod',String(rows[0].id),'hide','Verified author claim');
  assert.equal(await getPublishedArticle(db,id),null);
  assert.equal((await db.execute('SELECT status FROM removal_requests')).rows[0].status,'fulfilled');
  assert.equal((await db.execute('SELECT count(*) AS n FROM audit_events')).rows[0].n,2);
  await assert.rejects(()=>resolveRemoval(db,'mod',String(rows[0].id),'hide','Again'),RemovalConflictError);
});

test('external source URL may be reported without exposing or guessing an article',async t=>{
  const db=await fixture(t);
  const requestId=await requestRemoval(db,{sourceUrl:'https://www.facebook.com/groups/example/posts/123',contact:'Person'},'https://archive.example');
  const stored=(await db.execute({sql:'SELECT article_id FROM removal_requests WHERE id=?',args:[requestId]})).rows[0];
  assert.equal(stored.article_id,null);
  await assert.rejects(()=>resolveRemoval(db,'admin',requestId,'hide','Verified request'),RemovalConflictError);
  await resolveRemoval(db,'admin',requestId,'reject','Source not found in archive');
  assert.equal((await db.execute({sql:'SELECT status FROM removal_requests WHERE id=?',args:[requestId]})).rows[0].status,'rejected');
});

test('invalid removal submissions are rejected',async t=>{
  const db=await fixture(t);
  for(const input of [
    {sourceUrl:'javascript:alert(1)',contact:'Someone'},
    {sourceUrl:'https://example.com',contact:''},
    {sourceUrl:'http://example.com',contact:'Someone'},
    {sourceUrl:'https://example.com',contact:'Someone',comment:'x'.repeat(2001)},
  ]) await assert.rejects(()=>requestRemoval(db,input,'https://archive.example'),RemovalValidationError);
  assert.equal((await db.execute('SELECT count(*) AS n FROM removal_requests')).rows[0].n,0);
});
