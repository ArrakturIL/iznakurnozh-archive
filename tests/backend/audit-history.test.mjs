import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {createClient} from '@libsql/client';
import * as auditHistory from '../../src/server/audit-history.ts';
import {StaffAccessDenied} from '../../src/server/staff-dashboard.ts';
const {listAuditHistory,listGroupedAuditHistory}=auditHistory;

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

test('adjacent repeat events group by actor, exact action, and category, not by a calendar day',async t=>{
  const db=await fixture(t);
  const add=(id,actor,type,at,note=id)=>({sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,description,created_at) VALUES(?,?,?,'article_deleted',?,?,?)",args:[id,actor,type,id,note,at]});
  await db.batch([
    add('delete-a','editor','article.purged','2026-12-26T22:01:00.000Z'),
    add('delete-b','editor','article.purged','2026-12-26T21:58:00.000Z'),
    add('delete-c','editor','article.purged','2026-12-26T21:56:00.000Z'),
    add('interruption','reader','facebook_link.updated','2026-12-26T21:55:00.000Z'),
    add('delete-d','editor','article.purged','2026-12-26T21:53:00.000Z'),
    add('delete-e','helper','article.purged','2026-12-26T21:52:00.000Z'),
    add('delete-f',null,'article.purged','2026-12-26T21:51:00.000Z'),
    add('delete-g',null,'article.purged','2026-12-26T21:50:00.000Z'),
  ],'write');
  await db.execute("INSERT INTO profiles(user_id,slug,display_name) VALUES('helper','fixture-helper','Тестовый редактор')");
  const all=await listGroupedAuditHistory(db,'editor',{category:'publications'});
  assert.deepEqual(all.entries.slice(0,5).map(x=>[x.id,x.count]),[['delete-a',3],['delete-d',1],['delete-e',1],['delete-f',1],['delete-g',1]]);
  assert.equal(all.entries[0].lastAt,'2026-12-26T21:56:00.000Z');
  assert.equal(all.expanded,null);
  const filtered=await listGroupedAuditHistory(db,'editor',{category:'publications',actor:'editor',open:'delete-a'});
  assert.deepEqual(filtered.entries.slice(0,2).map(x=>[x.id,x.count]),[['delete-a',3],['delete-d',1]]);
  assert.deepEqual(filtered.expanded.entries.map(x=>[x.targetId,x.description]),[['delete-a','delete-a'],['delete-b','delete-b'],['delete-c','delete-c']]);
  assert.equal((await listGroupedAuditHistory(db,'editor',{category:'facebook',open:'delete-a'})).expanded,null);
});

test('whole large runs stay together, details have their own bounded paging, and guests cannot open one',async t=>{
  const db=await fixture(t);
  const wide=await listGroupedAuditHistory(db,'editor');
  assert.equal(wide.entries[0].id,'import-67');
  assert.equal(wide.entries[0].count,68);
  const first=await listGroupedAuditHistory(db,'editor',{open:'import-67'});
  assert.equal(first.expanded.entries.length,20);
  const next=await listGroupedAuditHistory(db,'editor',{open:'import-67',more:first.expanded.older});
  assert.equal(next.expanded.entries[0].id,'import-47');
  assert.equal(next.expanded.entries.length,20);
  const back=await listGroupedAuditHistory(db,'editor',{open:'import-67',less:next.expanded.newer});
  assert.deepEqual(back.expanded.entries.map(x=>x.id),first.expanded.entries.map(x=>x.id));
  assert.equal((await listGroupedAuditHistory(db,'editor',{open:'import-67',more:'garbage'})).expanded.entries[0].id,'import-67');
  await assert.rejects(()=>listGroupedAuditHistory(db,'reader',{open:'import-67'}),StaffAccessDenied);
  await db.batch(Array.from({length:51},(_,i)=>({
    sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES(?,'reader','profile.updated','user','reader','2026-12-31T01:10:00.000Z')",
    args:['boundary-'+String(2*i).padStart(3,'0')],
  })).flatMap((row,i)=>[row,{
    sql:"INSERT INTO audit_events(id,actor_id,event_type,target_type,target_id,created_at) VALUES(?,'editor','page.updated','site_page','about','2026-12-31T01:10:00.000Z')",
    args:['boundary-'+String(2*i+1).padStart(3,'0')],
  }]),'write');
  const filter={category:'profiles'};
  const top=await listGroupedAuditHistory(db,'editor',filter);
  assert.equal(top.entries.length,50);
  assert.ok(top.entries.every(e=>e.count===1));
  const old=await listGroupedAuditHistory(db,'editor',{...filter,older:top.older});
  assert.deepEqual(old.entries.map(e=>e.id),['boundary-000']);
  const newer=await listGroupedAuditHistory(db,'editor',{...filter,newer:old.newer});
  assert.deepEqual(newer.entries.map(e=>e.id),top.entries.map(e=>e.id));
});
