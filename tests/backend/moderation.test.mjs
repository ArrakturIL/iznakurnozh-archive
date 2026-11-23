import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import { changeUserRole, listManageableUsers, RoleChangeConflict, RoleChangeDenied } from '../../src/server/role-service.ts';
import { listReviewQueue, reviewArticle, ReviewDenied, ReviewConflict, ReviewValidationError } from '../../src/server/moderation-service.ts';

async function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'izna-review-'));
  const db = createClient({url:'file:'+join(dir,'review.sqlite')});
  t.after(() => { db.close(); rmSync(dir,{recursive:true,force:true}); });
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  for (const [id,role] of [['u','user'],['m','moderator'],['a','admin'],['s','superuser'],['second','user']]) {
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)',
      args:[id,id,id+'@example.org','test-hash',role]});
  }
  await db.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,submitted_at)
    VALUES ('post','u','Test','Archive Author','The content','own','submitted','2026-11-23T00:00:00Z')`});
  return db;
}
async function role(db,id) {
  const result=await db.execute({sql:'SELECT role FROM users WHERE id=?',args:[id]});
  return String(result.rows[0].role);
}
async function status(db) {
  return (await db.execute("SELECT status,version FROM articles WHERE id='post'")).rows[0];
}
async function audits(db) {
  return Number((await db.execute('SELECT count(*) AS n FROM audit_events')).rows[0].n);
}
test('role changes are audited, forbid self-escalation and never touch owner', async t => {
  const db=await fixture(t);
  await assert.rejects(()=>changeUserRole(db,'u','u','user','admin'),RoleChangeDenied);
  await assert.rejects(()=>changeUserRole(db,'a','a','admin','user'),RoleChangeDenied);
  await assert.rejects(()=>changeUserRole(db,'a','s','superuser','user'),RoleChangeDenied);
  await assert.rejects(()=>changeUserRole(db,'s','u','user','superuser'),RoleChangeDenied);
  await assert.rejects(()=>changeUserRole(db,'a','u','user','admin'),RoleChangeDenied);
  assert.equal(await audits(db),0);
  assert.equal((await listManageableUsers(db,{id:'a',username:'a',role:'admin'})).some(x=>x.id==='s'),false);
  await assert.rejects(()=>listManageableUsers(db,{id:'u',username:'u',role:'user'}),RoleChangeDenied);
  assert.equal(await changeUserRole(db,'a','second','user','moderator'),'moderator');
  assert.equal(await role(db,'second'),'moderator');
  await assert.rejects(()=>changeUserRole(db,'a','second','user','moderator'),RoleChangeConflict);
  assert.equal(await changeUserRole(db,'s','second','moderator','admin'),'admin');
  await assert.rejects(()=>changeUserRole(db,'a','second','admin','user'),RoleChangeDenied);
  assert.equal(await changeUserRole(db,'s','second','admin','user'),'user');
  assert.equal(await audits(db),3);
  assert.equal(await role(db,'s'),'superuser');
});
test('role change rechecks actor status and privilege inside transaction',async t=>{
  const db=await fixture(t);
  await db.execute("UPDATE users SET status='suspended' WHERE id='a'");
  await assert.rejects(()=>changeUserRole(db,'a','u','user','moderator'),RoleChangeDenied);
  await db.execute("UPDATE users SET status='active',role='user' WHERE id='a'");
  await assert.rejects(()=>changeUserRole(db,'a','u','user','moderator'),RoleChangeDenied);
  assert.equal(await audits(db),0);
});
test('moderation: staff queue only; moderator cannot approve; admin may approve after review',async t=>{
  const db=await fixture(t);
  const actor=id=>({id,username:id,role:id==='u'?'user':id==='m'?'moderator':'admin'});
  await assert.rejects(()=>listReviewQueue(db,actor('u')),ReviewDenied);
  assert.equal((await listReviewQueue(db,actor('m'))).length,1);
  await assert.rejects(()=>reviewArticle(db,'u','post',1,'take',''),ReviewDenied);
  await assert.rejects(()=>reviewArticle(db,'m','post',1,'approved','Approved'),ReviewDenied);
  assert.deepEqual([String((await status(db)).status),await audits(db)],['submitted',0]);
  assert.deepEqual(await reviewArticle(db,'m','post',1,'take',''),{status:'under_review',version:2});
  await assert.rejects(()=>reviewArticle(db,'m','post',1,'rejected','Bad rights'),ReviewConflict);
  await assert.rejects(()=>reviewArticle(db,'m','post',2,'approved','I approve',true),ReviewDenied);
  await assert.rejects(()=>reviewArticle(db,'a','post',2,'approved','Rights checked'),ReviewValidationError);
  assert.deepEqual(await reviewArticle(db,'a','post',2,'approved','Rights checked',true),{status:'published',version:3});
  assert.equal((await db.execute('SELECT count(*) AS n FROM reviews')).rows[0].n,1);
  assert.ok((await db.execute("SELECT status,published_at FROM articles WHERE id='post'")).rows[0].published_at);
  assert.equal(await audits(db),2);
});
test('moderators may request changes, but never publish or skip required review',async t=>{
  const db=await fixture(t);
  await assert.rejects(()=>reviewArticle(db,'m','post',1,'rejected','No rights'),ReviewConflict);
  await reviewArticle(db,'m','post',1,'take','');
  await assert.rejects(()=>reviewArticle(db,'m','post',2,'rejected',''),ReviewValidationError);
  await reviewArticle(db,'m','post',2,'changes_requested','Please cite source');
  assert.equal((await status(db)).status,'changes_requested');
  assert.equal((await db.execute('SELECT count(*) AS n FROM reviews')).rows[0].n,1);
  assert.equal(await audits(db),2);
});
test('even privileged users may not moderate their own submissions',async t=>{
  const db=await fixture(t);
  await db.execute("UPDATE articles SET submitter_id='a' WHERE id='post'");
  await assert.rejects(()=>reviewArticle(db,'a','post',1,'take',''),ReviewDenied);
  assert.equal((await status(db)).status,'submitted');
  assert.equal(await audits(db),0);
});
test('moderator can hide an already published post, but no public publishing action exists',async t=>{
  const db=await fixture(t);
  await db.execute("UPDATE articles SET status='published',version=3 WHERE id='post'");
  assert.deepEqual(await reviewArticle(db,'m','post',3,'hidden','Rights complaint'),{status:'hidden',version:4});
  await assert.rejects(()=>reviewArticle(db,'m','post',4,'hidden','Repeat'),ReviewConflict);
  assert.equal((await status(db)).status,'hidden');
  assert.equal(await audits(db),1);
});
