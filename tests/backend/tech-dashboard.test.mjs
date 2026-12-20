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
  assert.equal(snapshot.migration.version,readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort().pop().replace(/\.sql$/,''),'latest applied migration');
  assert.equal(snapshot.tableCounts.find(x=>x.table==='users').count,4);
  assert.equal(snapshot.tableCounts.length,23);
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

const usageNow = new Date('2026-12-03T22:00:00Z');
const usageEnv = { VERCEL_ENV:'production', TURSO_USAGE_API_TOKEN:'fixture-platform-token' };

test('owner gets this database’s Turso totals for the current UTC month', async t => {
  const db = await fixture(t);
  let requests = 0;
  const fetchUsage = async (url, init) => {
    requests++;
    assert.equal(url.origin, 'https://api.turso.tech');
    assert.equal(url.pathname, '/v1/organizations/arrakturil/databases/iznakurnozh-archive/usage');
    assert.equal(url.searchParams.get('from'), '2026-12-01T00:00:00.000Z');
    assert.equal(url.searchParams.get('to'), usageNow.toISOString());
    assert.equal(init.headers.Authorization, 'Bearer fixture-platform-token');
    assert.equal(init.redirect, 'error');
    return Response.json({database:{total:{rows_read:42,rows_written:0,storage_bytes:8192},instances:[]}});
  };
  const snapshot=await tech.loadTechDashboard(db,'superuser',usageEnv,usageNow,fetchUsage);
  assert.equal(requests,1);
  assert.deepEqual(snapshot.turso,{state:'available',from:'2026-12-01T00:00:00.000Z',to:usageNow.toISOString(),rowsRead:42,rowsWritten:0,storageBytes:8192});
  assert.doesNotMatch(JSON.stringify(snapshot),/fixture-platform-token/);
});

test('Turso is never contacted without the platform token, outside Production, or for a non-owner', async t => {
  const db=await fixture(t);
  let requests = 0;
  const fetchUsage=async()=>{ requests++; throw new Error('unexpected request'); };
  for (const env of [{VERCEL_ENV:'production',TURSO_AUTH_TOKEN:'sql-only'},{...usageEnv,VERCEL_ENV:'preview'}]) {
    const snapshot=await tech.loadTechDashboard(db,'superuser',env,usageNow,fetchUsage);
    assert.deepEqual(snapshot.turso,{state:'not_configured'});
  }
  await assert.rejects(tech.loadTechDashboard(db,'admin',usageEnv,usageNow,fetchUsage), {name:'TechDashboardDenied'});
  assert.equal(requests,0);
});

test('Turso errors and bad responses leave usage unknown without breaking local metrics', async t => {
  const db=await fixture(t);
  for(const response of [
    () => new Response('rate limited',{status:429}),
    () => new Response('not JSON'),
    () => Response.json({database:{total:{rows_read:-1,rows_written:null,storage_bytes:'0'}}}),
    () => { throw new Error('network failure'); },
  ]){
    const snapshot=await tech.loadTechDashboard(db,'superuser',usageEnv,usageNow,async()=>response());
    assert.equal(snapshot.turso.state,'unavailable');
    assert.ok(snapshot.database.logicalBytes>0);
  }
});

test('Turso distinguishes provider refusal, timeout and malformed data without exposing the body', async t => {
  const db = await fixture(t);
  for (const [reply, failure] of [
    [() => new Response('private upstream error body', {status:403}), {kind:'http', status:403}],
    [() => { throw new DOMException('private timeout message','TimeoutError'); }, {kind:'timeout'}],
    [() => new Response('private invalid JSON'), {kind:'payload'}],
    [() => Response.json({database:{total:{}}}), {kind:'payload'}],
  ]) {
    const snapshot = await tech.loadTechDashboard(db,'superuser',usageEnv,usageNow,async()=>reply());
    assert.deepEqual(snapshot.turso,{state:'unavailable',failure});
    assert.doesNotMatch(JSON.stringify(snapshot),/private|fixture-platform-token/);
  }
});

const metricsEnv = {VERCEL_ENV:'production', VERCEL_DEPLOYMENTS_READ_TOKEN:'fixture-vercel-token'};

test('owner sees a deduplicated rolling-day team-wide deployment count, including failures across pages', async t => {
  const db = await fixture(t);
  const now = +usageNow;
  const since = now - 86_400_000;
  let calls = 0;
  const snapshot = await tech.loadTechDashboard(db,'superuser',metricsEnv,usageNow,async (url, init) => {
    calls++;
    assert.equal(url.origin,'https://api.vercel.com');
    assert.equal(url.pathname,'/v7/deployments');
    assert.equal(url.searchParams.get('teamId'),'team_ynFSiFSGcSfYPrZV4khg4JK8');
    assert.equal(url.searchParams.get('since'), String(since));
    assert.equal(url.searchParams.get('projectId'),null);
    assert.equal(url.searchParams.get('target'),null);
    assert.equal(init.headers.Authorization,'Bearer fixture-vercel-token');
    assert.equal(init.cache,'no-store');
    assert.equal(init.redirect,'error');
    if (calls === 1) {
      assert.equal(url.searchParams.get('until'),String(now));
      return Response.json({deployments:[
        {uid:'a', createdAt:now-10, readyState:'READY', private:'do not show'},
        {uid:'b', createdAt:now-20, readyState:'ERROR'},
      ],pagination:{next:now-20}});
    }
    assert.equal(url.searchParams.get('until'),String(now-20));
    return Response.json({deployments:[
      {uid:'b', createdAt:now-20, readyState:'ERROR'},
      {uid:'c', createdAt:now-30, readyState:'CANCELED'},
    ],pagination:{next:null}});
  });
  assert.equal(calls,2);
  assert.deepEqual(snapshot.vercel,{state:'available', deployments:3, from:new Date(since).toISOString(), to:usageNow.toISOString()});
  assert.doesNotMatch(JSON.stringify(snapshot),/do not show|fixture-vercel-token/);
});

test('Vercel preserves a real zero; bad pagination or provider errors never become partial counts', async t => {
  const db = await fixture(t);
  const empty = await tech.loadTechDashboard(db,'superuser',metricsEnv,usageNow,async()=>Response.json({deployments:[],pagination:{next:null}}));
  assert.equal(empty.vercel.deployments,0);
  for(const make of [
    () => new Response('private payload',{status:401}),
    () => Response.json({deployments:[],pagination:{next:+usageNow}}),
    () => Response.json({deployments:[{uid:'bad'}],pagination:{next:null}}),
    () => Response.json({deployments:[]}),
  ]) {
    const result = await tech.loadTechDashboard(db,'superuser',metricsEnv,usageNow,async()=>make());
    assert.equal(result.vercel.state,'unavailable');
    assert.equal(result.vercel.deployments,undefined);
    assert.doesNotMatch(JSON.stringify(result),/private payload/);
  }
});

test('Vercel token is never read by preview requests or used for non-owner calls', async t => {
  const db = await fixture(t);
  let requests = 0;
  const fakeFetch = async () => { requests++; throw new Error('unexpected provider call'); };
  for(const env of [{VERCEL_ENV:'production',VERCEL_TOKEN:'personal-token'}, {...metricsEnv,VERCEL_ENV:'preview'}]){
    const result=await tech.loadTechDashboard(db,'superuser',env,usageNow,fakeFetch);
    assert.deepEqual(result.vercel,{state:'not_configured'});
  }
  await assert.rejects(tech.loadTechDashboard(db,'user',metricsEnv,usageNow,fakeFetch),{name:'TechDashboardDenied'});
  assert.equal(requests,0);
});

test('Turso totals accept per-instance usage when no total is given', () => {
  assert.deepEqual(tech.tursoTotals({database:{instances:[{usage:{rows_read:5,rows_written:1,storage_bytes:4096}},{usage:{rows_read:7,rows_written:0,storage_bytes:4096}}]}}),
    {rowsRead:12,rowsWritten:1,storageBytes:8192});
  assert.deepEqual(tech.tursoTotals({database:{usage:{rows_read:3,rows_written:2,storage_bytes:10}}}),{rowsRead:3,rowsWritten:2,storageBytes:10});
  assert.equal(tech.tursoTotals({database:{instances:[]}}),null);
  assert.equal(tech.tursoTotals('x'),null);
});
