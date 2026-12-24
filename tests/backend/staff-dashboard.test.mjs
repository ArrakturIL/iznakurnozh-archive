import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {loadStaffOverview,listStaffAudit,StaffAccessDenied} from '../../src/server/staff-dashboard.ts';
import {listReviewQueue} from '../../src/server/moderation-service.ts';
import {listEditQueue} from '../../src/server/article-edits.ts';

async function fixture(t){
  const dir=mkdtempSync(join(tmpdir(),'izna-dashboard-'));
  const db=createClient({url:'file:'+join(dir,'staff.sqlite')});
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0002_article_appeals.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0003_removal_appeals.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0007_media.sql','utf8'));
  for(const [id,role] of [['u','user'],['m','moderator'],['a','admin'],['s','superuser']]){
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',
      args:[id,id,id+'@example.org','testhash',role]});
  }
  for(const [id,status] of [['d','draft'],['sub','submitted'],['rev','under_review'],['pub','published'],['hid','hidden']]){
    await db.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status)
      VALUES(?,'u','Title','Author','Test article','own',?)`,args:[id,status]});
  }
  await db.execute({sql:"INSERT INTO removal_requests(id,source_url,reason,requester_contact) VALUES('req','https://example.org/post','Claim','private@example.org')"});
  await db.execute({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description) VALUES('audit','a','article.hidden','article','hid','Editorial note')"});
  return db;
}
test('dashboard counts active work from database, without private contacts',async t=>{
  const db=await fixture(t);
  await assert.rejects(()=>loadStaffOverview(db,'u'),StaffAccessDenied);
  const mod=await loadStaffOverview(db,'m');
  assert.equal(mod.awaitingReview,1);
  assert.equal(mod.inReview,1);
  assert.equal(mod.pendingRemovals,1);
  assert.equal(mod.pendingArticleAppeals,null);
  assert.equal(mod.pendingRemovalAppeals,null);
  assert.equal(mod.published,1);
  assert.equal(mod.hidden,1);
  assert.equal(mod.users,null);
  assert.equal(mod.recentEvents,1);
  assert.equal(JSON.stringify(mod).includes('private@example.org'),false);
  const admin=await loadStaffOverview(db,'a');
  assert.equal(admin.users,4);
  assert.equal(admin.pendingArticleAppeals,0);
  assert.equal(admin.pendingRemovalAppeals,0);
  await db.execute({sql:"UPDATE removal_requests SET status='fulfilled' WHERE id='req'"});
  assert.equal((await loadStaffOverview(db,'a')).pendingRemovals,0);
});
test('review counters match the queue: own texts and edits count only for the superuser',async t=>{
  const db=await fixture(t);
  for(const f of ['0006_rubrics','0009_media_seq','0010_article_edits','0020_article_subtitle'])await db.executeMultiple(readFileSync('db/migrations/'+f+'.sql','utf8'));
  for(const who of ['m','s'])await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status) VALUES(?,?,'T','A','B','own','submitted')",args:['own-'+who,who]});
  await db.execute("INSERT INTO article_edits(id,article_id,created_by,base_version,title,attributed_author_name,body,rights_status,status) VALUES('e','pub','m',1,'T','A','B','own','submitted')");
  for(const [id,role] of [['m','moderator'],['a','admin'],['s','superuser']]){
    const seen=(await listReviewQueue(db,{id,username:id,role})).length+(await listEditQueue(db,id,role)).length;
    const {awaitingReview,inReview}=await loadStaffOverview(db,id);
    assert.equal(awaitingReview+inReview,seen,role);
  }
  assert.equal((await loadStaffOverview(db,'m')).awaitingReview,2);
  assert.equal((await loadStaffOverview(db,'s')).awaitingReview,4);
});
test('audit accessible only to administrators and omits emails and request contact',async t=>{
  const db=await fixture(t);
  await assert.rejects(()=>listStaffAudit(db,'u'),StaffAccessDenied);
  await assert.rejects(()=>listStaffAudit(db,'m'),StaffAccessDenied);
  const events=await listStaffAudit(db,'a');
  assert.equal(events.length,1);
  assert.equal(events[0].actorLogin,'a');
  assert.equal(events[0].eventType,'article.hidden');
  assert.equal(events[0].targetLabel,'Title');
  assert.equal(events[0].targetPublished,false);
  await db.execute("UPDATE articles SET status='published' WHERE id='hid'");
  assert.equal((await listStaffAudit(db,'a'))[0].targetPublished,true);
  assert.equal(JSON.stringify(events).includes('private@example.org'),false);
  assert.deepEqual((await listStaffAudit(db,'s',0)).length,1);
});
test('roles and suspension are rechecked on every staff read',async t=>{
  const db=await fixture(t);
  await db.execute({sql:"UPDATE users SET status='suspended' WHERE id='a'"});
  await assert.rejects(()=>loadStaffOverview(db,'a'),StaffAccessDenied);
  await assert.rejects(()=>listStaffAudit(db,'a'),StaffAccessDenied);
  await db.execute({sql:"UPDATE users SET role='user' WHERE id='m'"});
  await assert.rejects(()=>loadStaffOverview(db,'m'),StaffAccessDenied);
});

test('summary shows pending appeals of both types only to authorized staff',async t=>{
  const db=await fixture(t);
  await db.execute({sql:"INSERT INTO article_appeals(id,article_id,appellant_id,article_version,explanation) VALUES('ap','hid','u',1,'Please reconsider this decision')"});
  await db.execute({sql:"INSERT INTO removal_appeals(id,request_id,explanation) VALUES('rap','req','Please reconsider the rejection')"});
  const admin=await loadStaffOverview(db,'a');
  assert.equal(admin.pendingArticleAppeals,1);
  assert.equal(admin.pendingRemovalAppeals,1);
  const owner=await loadStaffOverview(db,'s');
  assert.equal(owner.pendingArticleAppeals,1);
  assert.equal(owner.pendingRemovalAppeals,1);
  const mod=await loadStaffOverview(db,'m');
  assert.equal(mod.pendingArticleAppeals,null);
  assert.equal(mod.pendingRemovalAppeals,null);
  await db.execute("UPDATE article_appeals SET status='denied' WHERE id='ap'");
  await db.execute("UPDATE removal_appeals SET status='upheld' WHERE id='rap'");
  const closed=await loadStaffOverview(db,'a');
  assert.equal(closed.pendingArticleAppeals,0);
  assert.equal(closed.pendingRemovalAppeals,0);
});
