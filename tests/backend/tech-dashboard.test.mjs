import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createClient } from '@libsql/client';
import * as tech from '../../src/server/tech-dashboard.ts';

async function fixture(t) {
  const dir=mkdtempSync(join(tmpdir(),'izna-tech-'));
  const db=createClient({url:'file:'+join(dir,'tech.sqlite')});
  t.after(()=>{ db.close(); rmSync(dir,{recursive:true,force:true}); });
  for(const file of readdirSync('db/migrations').sort()){
    await db.executeMultiple(readFileSync('db/migrations/'+file,'utf8'));
  }
  for(const role of ['superuser','admin','moderator','user']){
    await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES (?,?,?,?,?)',
      args:[role,role,role+'@example.invalid','fixture-not-a-password',role]});
  }
  await db.execute("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status) VALUES ('test','user','Example article','Example author','Test body','own')");
  for(const deleted of [false,true]){
    const value=deleted?'a':'b';
    await db.execute({sql:"INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,data,deleted_at) VALUES(?,?,'test','user','image/webp',1,1,3,?,?)",
      args:[value,value.repeat(64),Buffer.from('ABC'),deleted?'2026-12-03T00:00:00.000Z':null]});
  }
  return db;
}
test('the dashboard checks the actual active database role before reading metrics',async t=>{
  const db=await fixture(t);
  const noMetrics={execute(stmt){ assert.match(stmt.sql,/'superuser'/); return db.execute(stmt); }};
  for(const id of ['admin','moderator','user','missing']){
    await assert.rejects(tech.loadTechDashboard(noMetrics,id,{}), {name:'TechDashboardDenied'});
  }
  await db.execute("UPDATE users SET status='suspended' WHERE role='superuser'");
  await assert.rejects(tech.loadTechDashboard(noMetrics,'superuser',{}), {name:'TechDashboardDenied'});
});
test('the owner sees actual aggregate data and no account data or synthetic provider metrics',async t=>{
  const db=await fixture(t);
  const now=new Date('2026-12-03T10:00:00.000Z');
  const snapshot=await tech.loadTechDashboard(db,'superuser',{VERCEL_ENV:'preview',VERCEL_GIT_COMMIT_SHA:'a'.repeat(40),TURSO_AUTH_TOKEN:'must-not-leak'},now);
  assert.equal(snapshot.checkedAt,now.toISOString());
  assert.deepEqual(snapshot.release,{environment:'preview',sha:'a'.repeat(40)});
  assert.ok(snapshot.database.logicalBytes>=4096);
  assert.equal(snapshot.migration.version,'0011_user_last_seen');
  assert.equal(snapshot.tableCounts.find(x=>x.table==='users').count,4);
  assert.equal(snapshot.tableCounts.length,22);
  assert.deepEqual(snapshot.media,{activeBytes:3,activeFiles:1,removedBytes:3,removedFiles:1,limitBytes:4000000000});
  assert.doesNotMatch(JSON.stringify(snapshot),/must-not-leak|example\.invalid|fixture-not-a-password/);
});
test('one unavailable measurement stays unknown without swallowing other current results',async t=>{
  const db=await fixture(t);
  await db.execute('DROP TABLE slug_redirects');
  const snapshot=await tech.loadTechDashboard(db,'superuser',{VERCEL_ENV:'unexpected',VERCEL_GIT_COMMIT_SHA:'bad'});
  assert.equal(snapshot.tableCounts,null);
  assert.equal(snapshot.media.activeBytes,3);
  assert.deepEqual(snapshot.release,{environment:null,sha:null});
});
