import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {registerAccount} from '../../src/server/account-service.ts';
import {backup,check,restore} from '../../scripts/backup/run.mjs';
import {driveClient} from '../../scripts/backup/drive.mjs';
import {assertSame,fingerprint} from '../../scripts/backup/copy-database.mjs';
import {surplus} from '../../scripts/backup/retention.mjs';

const LATEST=readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort().at(-1).replace('.sql','');
const quiet=()=>{};
const read=async(db,sql)=>(await db.execute(sql)).rows.map(r=>({...r}));
function emptyDb(t){
  const dir=mkdtempSync(join(tmpdir(),'backup-test-'));
  const db=createClient({url:'file:'+join(dir,'t.db'),intMode:'bigint'});
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  return db;
}
function photo(size,seed){
  const data=Buffer.alloc(size);
  for(let i=0;i<size;i+=32)createHash('sha256').update(`${seed}:${i}`).digest().copy(data,i);
  return data;
}
async function archive(t,{photos=9}={}){
  const db=emptyDb(t);
  for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())await db.executeMultiple(readFileSync('db/migrations/'+f,'utf8'));
  const {account}=await registerAccount(db,{username:'chitatel',email:'chitatel@example.org',password:'correct horse 1',passwordConfirm:'correct horse 1'});
  await db.execute({sql:"INSERT INTO sessions(id,user_id,token_hash,expires_at) VALUES('s1',?,'secret-session','2099-01-01')",args:[account.id]});
  for(let i=0;i<5;i++)await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,?,?,'немо',?,'own','published','2026-01-01',?,'2026-01-02')",
    args:['a'+i,account.id,`Статья «${i}» 🐈`,`Текст\n'кавычки' "и" \\ ${i}`,account.id]});
  for(let i=0;i<photos;i++){
    const data=photo(700_000+i,i);
    await db.execute({sql:"INSERT INTO media_files(id,sha256,article_id,uploader_id,mime,width,height,bytes,data,seq) VALUES(?,?,'a0',?,'image/webp',10,10,?,?,?)",
      args:['m'+i,createHash('sha256').update(data).digest('hex'),account.id,data.length,data,i+1]});
  }
  return db;
}
/** A real HTTP server that speaks the part of the Drive API the client uses. */
async function fakeDrive(t){
  const files=new Map(),sessions=new Map(),state={files,fail:0,refuse:false,damage:false,hits:0};let next=1;
  const server=createServer(async(req,res)=>{
    const parts=[];for await(const p of req)parts.push(p);
    const body=Buffer.concat(parts),url=new URL(req.url,'http://x'),send=(status,data,headers={})=>{res.writeHead(status,{'Content-Type':'application/json',...headers});res.end(data===undefined?'':JSON.stringify(data));};
    state.hits++;
    if(url.pathname==='/token')return state.refuse?send(400,{error:'invalid_grant',error_description:'chitatel@example.org'}):send(200,{access_token:'at',expires_in:3600});
    if(req.headers.authorization!=='Bearer at')return send(401,{error:{errors:[{reason:'authError'}]}});
    if(state.fail>0){state.fail--;return send(503,{});}
    if(url.pathname==='/upload/drive/v3/files'){
      const id='f'+next++;sessions.set(id,{meta:JSON.parse(body),total:Number(req.headers['x-upload-content-length']),data:Buffer.alloc(0)});
      return send(200,undefined,{Location:`http://127.0.0.1:${server.address().port}/session/${id}`});
    }
    if(url.pathname.startsWith('/session/')){
      const id=url.pathname.slice(9),s=sessions.get(id),[,from,to,total]=/^bytes (\d+)-(\d+)\/(\d+)$/.exec(req.headers['content-range']).map(Number);
      assert.equal(from,s.data.length);assert.equal(to-from+1,body.length);assert.equal(total,s.total);
      if(to+1<total)assert.equal(body.length%262144,0);
      s.data=Buffer.concat([s.data,body]);
      if(s.data.length<total)return send(308,undefined,{Range:`bytes=0-${s.data.length-1}`});
      if(state.damage)s.data[s.data.length>>1]^=1;
      files.set(id,{...s.meta,id,size:String(s.data.length),data:s.data});return send(200,{id});
    }
    const id=url.pathname.split('/')[4];
    if(id&&!files.has(id))return send(404,{});
    if(id&&req.method==='DELETE'){files.delete(id);return send(204);}
    if(id){res.writeHead(200);return res.end(files.get(id).data);}
    if(req.method==='POST'){const meta={...JSON.parse(body),id:'f'+next++};files.set(meta.id,meta);return send(200,{id:meta.id});}
    const q=url.searchParams.get('q'),parent=/'([^']+)' in parents/.exec(q)?.[1];
    assert.match(q,/trashed=false/);
    return send(200,{files:[...files.values()].filter(f=>parent?f.parents?.includes(parent):f.mimeType).map(f=>({...f,data:undefined}))});
  });
  await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(()=>server.close());
  const base=`http://127.0.0.1:${server.address().port}`;
  state.client=()=>driveClient({clientId:'c',clientSecret:'s',refreshToken:'r',api:base,oauth:base,retryMs:1});
  state.copies=()=>[...files.values()].filter(f=>f.data);
  return state;
}

test('a copy goes to Drive and comes back as the same database, without sessions',async t=>{
  const source=await archive(t),drive=await fakeDrive(t),log=[];
  const made=await backup({source,drive:drive.client(),now:new Date('2026-12-24T01:17:00Z'),log:m=>log.push(m)});
  assert.deepEqual(made,{name:'iznakurnozh-2026-12-24T0117Z.db',articles:5,photos:9,deleted:[]});
  assert.ok(drive.copies()[0].data.length>6_000_000,'photos are inside');
  assert.ok(!drive.copies()[0].data.includes('secret-session'));
  assert.doesNotMatch(log.join(),/chitatel|example\.org|Статья/);

  assert.deepEqual(await check({drive:drive.client(),log:quiet}),{name:made.name,articles:5,photos:9,migration:LATEST});

  const target=emptyDb(t);
  await restore({target,drive:drive.client(),log:quiet});
  assertSame(await fingerprint(source),await fingerprint(target),'restored');
  for(const table of ['users','articles','media_files','schema_migrations','rubrics'])
    assert.deepEqual(await read(target,`SELECT rowid,* FROM ${table}`),await read(source,`SELECT rowid,* FROM ${table}`));
  assert.deepEqual(await read(target,'SELECT count(*) n FROM sessions'),[{n:0n}]);
  const names="SELECT type,name,sql FROM sqlite_master WHERE name NOT LIKE 'sqlite_%' ORDER BY name";
  assert.deepEqual(await read(target,names),await read(source,names),'indexes and triggers are back');
  await registerAccount(target,{username:'novichok',email:'n@example.org',password:'correct horse 1',passwordConfirm:'correct horse 1'});
});

test('restore refuses a database that already holds something',async t=>{
  const source=await archive(t,{photos:1}),drive=await fakeDrive(t);
  await backup({source,drive:drive.client(),log:quiet});
  const before=await fingerprint(source);
  await assert.rejects(restore({target:source,drive:drive.client(),log:quiet}),/not empty/);
  assertSame(before,await fingerprint(source),'untouched');
});

test('a file damaged on Drive is noticed at once and removed, old copies stay',async t=>{
  const source=await archive(t,{photos:1}),drive=await fakeDrive(t);
  for(let day=1;day<=7;day++)await backup({source,drive:drive.client(),now:new Date(Date.UTC(2026,11,day)),log:quiet});
  const good=drive.copies().map(c=>c.name);
  drive.damage=true;
  await assert.rejects(backup({source,drive:drive.client(),now:new Date('2026-12-08T00:00:00Z'),log:quiet}),/damaged/);
  assert.deepEqual(drive.copies().map(c=>c.name),good,'the bad file is gone, the good ones stay');
});

test('a photo that does not match its hash stops the backup before upload',async t=>{
  const source=await archive(t,{photos:2}),drive=await fakeDrive(t);
  await source.execute({sql:"UPDATE media_files SET data=? WHERE id='m1'",args:[photo(700_001,'other')]});
  await assert.rejects(backup({source,drive:drive.client(),log:quiet}),/photo/);
  assert.equal(drive.copies().length,0);
});

test('an edit made while the copy is being read leads to a clean second try',async t=>{
  const source=await archive(t,{photos:2}),drive=await fakeDrive(t);let edited=false;
  const busy={execute:async stmt=>{
    const result=await source.execute(stmt);
    if(!edited&&/FROM "media_files" WHERE rowid/.test(stmt.sql??'')){edited=true;await source.execute("UPDATE articles SET title='Правка' WHERE id='a1'");}
    return result;
  }};
  await backup({source:busy,drive:drive.client(),log:quiet});
  const target=emptyDb(t);await restore({target,drive:drive.client(),log:quiet});
  assert.ok(edited);
  assertSame(await fingerprint(source),await fingerprint(target),'final state');
});

test('when most articles vanish the good copies stay and the run fails',async t=>{
  const source=await archive(t,{photos:0}),drive=await fakeDrive(t);
  for(let day=1;day<=9;day++)await backup({source,drive:drive.client(),now:new Date(Date.UTC(2026,11,day)),log:quiet});
  const kept=drive.copies().length;
  await source.execute("DELETE FROM articles WHERE id<>'a0'");
  await assert.rejects(backup({source,drive:drive.client(),now:new Date('2026-12-10T00:00:00Z'),log:quiet}),/dropped from 5 to 1/);
  assert.equal(drive.copies().length,kept+1);
});

test('short Drive outages are retried; refused access is reported without details',async t=>{
  const source=await archive(t,{photos:0}),drive=await fakeDrive(t);
  drive.fail=2;
  await backup({source,drive:drive.client(),log:quiet});
  drive.refuse=true;
  await assert.rejects(backup({source,drive:drive.client(),log:quiet}),e=>/invalid_grant/.test(e.message)&&!/example\.org/.test(e.message));
});

test('keeps 7 days, 4 weeks and 3 months, and nothing disappears when backups stop',()=>{
  let copies=[];
  for(let day=0;day<400;day++){
    copies.push({takenAt:new Date(Date.UTC(2026,0,1+day,1,17)).toISOString()});
    const old=new Set(surplus(copies));copies=copies.filter(c=>!old.has(c));
    assert.ok(copies.length<=14);
  }
  const days=copies.map(c=>c.takenAt.slice(0,10)).sort();
  assert.deepEqual(days.slice(-7),['2027-01-29','2027-01-30','2027-01-31','2027-02-01','2027-02-02','2027-02-03','2027-02-04']);
  assert.ok(days.includes('2026-12-31'),'last copy of December');
  assert.ok(Date.parse('2027-02-04')-Date.parse(days[0])<=66*86_400_000,'a removed article leaves the copies in about two months');
  assert.deepEqual(surplus(copies),[]);
  const twice=[{takenAt:'2026-12-24T01:17:00.000Z'},{takenAt:'2026-12-24T09:00:00.000Z'}];
  assert.deepEqual(surplus(twice),[twice[0]]);
});
