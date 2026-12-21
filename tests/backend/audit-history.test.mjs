import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createClient} from '@libsql/client';
import {listAuditHistory} from '../../src/server/audit-history.ts';
import {StaffAccessDenied} from '../../src/server/staff-dashboard.ts';

async function fixture(t){
  const db=createClient({url:':memory:'});
  t.after(()=>db.close());
  for(const file of readdirSync('db/migrations').filter(name=>name.endsWith('.sql')).sort()){
    await db.executeMultiple(readFileSync('db/migrations/'+file,'utf8'));
  }
  for(const [id,role] of [['reader','user'],['helper','moderator'],['editor','admin']]){
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)',
      args:[id,'login-'+id,id+'@example.invalid','fixture-only',role]});
  }
  await db.execute("INSERT INTO profiles(user_id,slug,display_name) VALUES('reader','fixture-reader','Тестовый читатель'),('editor','fixture-editor','Тестовый редактор')");
  const row=(id,actor,type,targetType='user',targetId='reader',note=null,at='2026-12-01T00:00:00.000Z')=>({
    sql:'INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description,created_at) VALUES(?,?,?,?,?,?,?)',
    args:[id,actor,type,targetType,targetId,note,at],
  });
  await db.batch([
    row('facebook','reader','facebook_link.updated'),
    row('about','editor','page.updated','site_page','about','Версия 2'),
    row('claim','reader','author_claim.confirmed','article','unknown'),
    row('system',null,'future.event'),
    row('quarantine','helper','article.hidden','article','unknown'),
    row('import-published','editor','article.approved','article','unknown','Опубликовано при импорте.'),
    row('manual-published','editor','article.approved','article','unknown','Решение редакции'),
    ...Array.from({length:68},(_,i)=>row('import-'+String(i).padStart(2,'0'),'editor','article.imported','article','unknown',null,'2026-12-21T00:00:00.000Z')),
  ],'write');
  return db;
}

test('whole-history categories and named people reveal events older than the first page',async t=>{
  const db=await fixture(t);
  const unfiltered=await listAuditHistory(db,'editor');
  assert.equal(unfiltered.entries.length,50);
  assert.ok(unfiltered.entries.every(row=>row.eventType==='article.imported'));
  const linked=await listAuditHistory(db,'editor',{category:'facebook',actor:'reader'});
  assert.deepEqual(linked.entries.map(row=>row.id),['facebook','claim']);
  assert.equal(linked.entries[0].actorName,'Тестовый читатель');
  const changed=await listAuditHistory(db,'editor',{category:'pages',who:'staff',actor:'editor'});
  assert.deepEqual(changed.entries.map(row=>row.id),['about']);
  assert.equal(changed.entries[0].actorName,'Тестовый редактор');
  assert.deepEqual((await listAuditHistory(db,'editor',{category:'other'})).entries.map(row=>row.id),['system']);
  const imported=await listAuditHistory(db,'editor',{category:'import'});
  const older=await listAuditHistory(db,'editor',{category:'import',older:imported.older});
  assert.equal(older.entries.at(-1).id,'import-published');
  assert.equal(older.older,null);
  const back=await listAuditHistory(db,'editor',{category:'import',newer:older.newer});
  assert.deepEqual(back.entries.map(row=>row.id),imported.entries.map(row=>row.id));
  assert.equal(back.newer,null);
  assert.deepEqual((await listAuditHistory(db,'editor',{category:'publications'})).entries.map(row=>row.id),['quarantine','manual-published']);
});

test('journal and people choices remain private with current role checks and no emails',async t=>{
  const db=await fixture(t);
  await assert.rejects(()=>listAuditHistory(db,'reader'),StaffAccessDenied);
  await assert.rejects(()=>listAuditHistory(db,'helper',{who:'staff'}),StaffAccessDenied);
  const result=await listAuditHistory(db,'editor',{who:'users'});
  assert.deepEqual(result.entries.map(row=>row.id),['facebook','claim']);
  assert.equal(result.actors.find(person=>person.id==='reader').name,'Тестовый читатель');
  assert.equal(result.actors.find(person=>person.id==='helper').name,'login-helper');
  assert.equal(result.actors.find(person=>person.id==='helper').group,'staff');
  assert.doesNotMatch(JSON.stringify(result),/@example\.invalid/);
  await db.execute("UPDATE users SET status='suspended' WHERE id='editor'");
  await assert.rejects(()=>listAuditHistory(db,'editor'),StaffAccessDenied);
});
