import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {reviewArticle} from '../../src/server/moderation-service.ts';
import {getPublishedArticle} from '../../src/server/public-articles.ts';
import {getOwnArticle,readArticleCase} from '../../src/server/article-service.ts';
import {appealArticle,listOwnAppeals,listAppealsForReview,decideAppeal,restoreHiddenArticle,AppealDenied,AppealConflict,AppealValidation} from '../../src/server/appeal-service.ts';
import {permanentlyDeleteArticle} from '../../src/server/permanent-delete.ts';
import {readArticleHistory} from '../../src/server/article-history.ts';
import {requestRemoval,resolveRemoval,listRemovalRequests} from '../../src/server/removal-service.ts';

const id='11111111-1111-4111-8111-111111111111';
async function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'izna-appeal-'));
  const db=createClient({url:'file:'+join(dir,'db.sqlite')});
  t.after(()=>{db.close();rmSync(dir,{force:true,recursive:true});});
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0006_rubrics.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0007_media.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0004_author_profiles.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0002_article_appeals.sql','utf8'));
  for(const [uid,role] of [['u','user'],['m','moderator'],['a','admin'],['s','superuser']]){
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',
      args:[uid,uid,uid+'@example.org','hash',role]});
  }
  await db.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status)
    VALUES(?,'u','Private text','Author','Some private text','own','submitted')`,args:[id]});
  return db;
}
test('author can appeal a rejected article once, with private evidence and reviewer separation',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'m',id,1,'rejected','Insufficient attribution');
  assert.equal(await readArticleCase(db,'u',id).then(a=>a?.body),'Some private text');
  assert.equal(await readArticleCase(db,'a',id).then(a=>a?.status),'rejected');
  assert.equal(await readArticleCase(db,'nonexistent',id),null);
  await assert.rejects(()=>appealArticle(db,'a',id,'I disagree with the verdict',null),AppealDenied);
  const aid=await appealArticle(db,'u',id,'I have documentary proof','https://example.org/proof');
  assert.equal((await listOwnAppeals(db,'u')).length,1);
  assert.equal((await listOwnAppeals(db,'a')).length,0);
  await assert.rejects(()=>appealArticle(db,'u',id,'Another appeal already pending',null),AppealConflict);
  assert.equal((await listAppealsForReview(db,'a'))[0].evidenceUrl,'https://example.org/proof');
  await assert.rejects(()=>decideAppeal(db,'m',aid,'upheld','I reviewed details'),AppealDenied);
  await decideAppeal(db,'a',aid,'upheld','Incorrect rejection after reconsideration');
  assert.equal((await getOwnArticle(db,'u',id)).status,'changes_requested');
  assert.equal((await listOwnAppeals(db,'u'))[0].status,'upheld');
  assert.equal((await listOwnAppeals(db,'u'))[0].response,'Incorrect rejection after reconsideration');
  assert.equal((await listAppealsForReview(db,'a')).length,0);
  assert.equal((await readArticleHistory(db,'u',id)).some(e=>e.eventType==='appeal.upheld'),true);
  await assert.rejects(()=>decideAppeal(db,'s',aid,'denied','Already reviewed'),AppealConflict);
});
test('original reviewer cannot decide appeal; hidden content stays private until checked restoration',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'a',id,1,'approved','Rights verified',true);
  await reviewArticle(db,'m',id,2,'hidden','Rights disputed');
  assert.equal(await getPublishedArticle(db,id),null);
  assert.equal((await getOwnArticle(db,'u',id)).status,'hidden');
  const aid=await appealArticle(db,'u',id,'Rights are actually valid',null);
  await assert.rejects(()=>decideAppeal(db,'m',aid,'upheld','I changed my mind',true),AppealDenied);
  await assert.rejects(()=>decideAppeal(db,'a',aid,'upheld','Checked restored rights',false),AppealValidation);
  await decideAppeal(db,'a',aid,'upheld','Permission rechecked and valid',true);
  assert.equal((await getOwnArticle(db,'u',id)).status,'published');
  assert.ok(await getPublishedArticle(db,id));
  assert.equal((await readArticleHistory(db,'u',id)).some(e=>e.eventType==='appeal.upheld'),true);
});
test('owner can reverse hidden article while regular admin cannot',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'a',id,1,'approved','Rights verified',true);
  await reviewArticle(db,'m',id,2,'hidden','Claim made');
  await assert.rejects(()=>restoreHiddenArticle(db,'a',id,3,'Reviewed rights and claim',true),AppealDenied);
  await assert.rejects(()=>restoreHiddenArticle(db,'s',id,3,'Reviewed rights and claim',false),AppealValidation);
  await restoreHiddenArticle(db,'s',id,3,'Claim is unfounded and rights verified',true);
  assert.ok(await getPublishedArticle(db,id));
  await assert.rejects(()=>restoreHiddenArticle(db,'s',id,3,'Duplicate restore',true),AppealConflict);
});
test('hard delete can only be performed by owner with typed confirmation, on offline SQLite',async t=>{
  const db=await fixture(t);
  await reviewArticle(db,'m',id,1,'rejected','Not suitable');
  await appealArticle(db,'u',id,'I would like a recheck',null);
  await db.execute({sql:"INSERT INTO article_revisions(id,article_id,version,editor_id,title,body) VALUES('revision',?,2,'u','Earlier','Very private')",args:[id]});
  await db.execute({sql:"INSERT INTO provenance(id,article_id,method) VALUES('prov',?,'author_submission')",args:[id]});
  await assert.rejects(()=>permanentlyDeleteArticle(db,'a',id,2,'УДАЛИТЬ','Owner only action'),AppealDenied);
  await assert.rejects(()=>permanentlyDeleteArticle(db,'s',id,2,'DELETE','A reason for removal'),AppealValidation);
  await permanentlyDeleteArticle(db,'s',id,2,'УДАЛИТЬ','Owner reviewed the permanent removal');
  assert.equal((await getOwnArticle(db,'u',id)),null);
  for(const table of ['articles','article_revisions','provenance','reviews','article_appeals'])
    assert.equal(Number((await db.execute('SELECT COUNT(*) AS n FROM '+table)).rows[0].n),0);
  const audit=await db.execute("SELECT target_id,description FROM audit_events WHERE event_type='article.purged'");
  assert.equal(audit.rows.length,1);
  assert.equal(String(audit.rows[0].target_id).length,16);
  assert.equal(JSON.stringify(audit.rows).includes('Very private'),false);
});

test('admin cannot overrule the unique owner; owner can reconsider owner decision',async t=>{
 const db=await fixture(t);
 await reviewArticle(db,'s',id,1,'rejected','Insufficient permission');
 const aid=await appealArticle(db,'u',id,'Owner ruling should be rechecked',null);
 await assert.rejects(()=>decideAppeal(db,'a',aid,'upheld','Regular administrator overrule',true),AppealDenied);
 await decideAppeal(db,'s',aid,'upheld','Reconsidered with new supporting information');
 assert.equal((await getOwnArticle(db,'u',id)).status,'changes_requested');
});
test('direct owner restore resolves pending appeal atomically',async t=>{
 const db=await fixture(t);
 await reviewArticle(db,'a',id,1,'approved','Rights verified',true);
 await reviewArticle(db,'m',id,2,'hidden','Claim made');
 await appealArticle(db,'u',id,'Wrong removal based on old info',null);
 await restoreHiddenArticle(db,'s',id,3,'Rights checked and claim rejected',true);
 assert.equal((await listOwnAppeals(db,'u'))[0].status,'upheld');
 assert.equal((await listAppealsForReview(db,'a')).length,0);
});

test('takedown decision stays available in author history; restoration updates public visibility',async t=>{
 const db=await fixture(t);
 await reviewArticle(db,'a',id,1,'approved','Rights verified',true);
 const requestId=await requestRemoval(db,{sourceUrl:'https://archive.example/archive/p/'+id,contact:'private contact'},'https://archive.example');
 await resolveRemoval(db,'m',requestId,'hide','Verified author complaint');
 assert.equal(await getPublishedArticle(db,id),null);
 const history=await readArticleHistory(db,'u',id);
 assert.ok(history.some(e=>e.eventType==='removal.hide'&&e.description==='Verified author complaint'));
 const appealId=await appealArticle(db,'u',id,'The claim is not by the author',null);
 assert.equal((await listAppealsForReview(db,'a'))[0].originalActorId,'m');
 await decideAppeal(db,'a',appealId,'upheld','Checked the claimant and restored rights',true);
 assert.ok(await getPublishedArticle(db,id));
 const requests=await listRemovalRequests(db,'m');
 assert.equal(requests.filter(r=>r.id===requestId).length,1);
 assert.equal(requests[0].status,'fulfilled');
 assert.equal(requests[0].articleStatus,'published');
});
