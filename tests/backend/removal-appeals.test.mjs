import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {createRemovalClaimCode,requestRemoval,resolveRemoval,listRemovalRequests,RemovalDeniedError,RemovalConflictError} from '../../src/server/removal-service.ts';
import {lookupRemoval,appealRemoval,listRemovalAppealsForReview,decideRemovalAppeal} from '../../src/server/removal-appeals.ts';
async function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'izna-removal-appeal-'));
 const db=createClient({url:'file:'+join(dir,'db.sqlite')});
 t.after(()=>{db.close();rmSync(dir,{force:true,recursive:true});});
 for(const file of ['0001_initial.sql','0002_article_appeals.sql','0003_removal_appeals.sql'])
   await db.executeMultiple(readFileSync('db/migrations/'+file,'utf8'));
 for(const [id,role] of [['m','moderator'],['a','admin'],['s','superuser'],['u','user']]){
  await db.execute({sql:'INSERT INTO users(id,login,email,password_hash,role) VALUES(?,?,?,?,?)',
    args:[id,id,id+'@example.org','hash',role]});
 }
 return db;
}
test('guest can check rejected claim and appeal once using their secret; another admin reopens',async t=>{
 const db=await fixture(t);const code=createRemovalClaimCode();
 assert.match(code,/^[A-Za-z0-9_-]{43}$/);
 const id=await requestRemoval(db,{sourceUrl:'https://example.org/post',contact:'private@example.org'},
  'https://example.org',code);
 const row=(await db.execute('SELECT * FROM removal_claims')).rows[0];
 assert.equal(String(row.token_hash).length,64);
 assert.equal(JSON.stringify(row).includes(code),false);
 await resolveRemoval(db,'m',id,'reject','Unable to confirm rights');
 await assert.rejects(()=>lookupRemoval(db,id,createRemovalClaimCode()),RemovalDeniedError);
 assert.equal((await lookupRemoval(db,id,code)).status,'rejected');
 await appealRemoval(db,id,code,'Here are my author credentials','https://example.org/proof');
 await assert.rejects(()=>appealRemoval(db,id,code,'Repeat same objection',null),RemovalConflictError);
 await assert.rejects(()=>listRemovalAppealsForReview(db,'m'),RemovalDeniedError);
 const q=await listRemovalAppealsForReview(db,'a');
 assert.equal(q.length,1);assert.equal(q[0].explanation,'Here are my author credentials');
 await assert.rejects(()=>decideRemovalAppeal(db,'m',q[0].id,'upheld','Reconsidered merits'),RemovalDeniedError);
 await decideRemovalAppeal(db,'a',q[0].id,'upheld','Claim should be examined again');
 assert.equal((await lookupRemoval(db,id,code)).status,'pending');
 assert.equal((await lookupRemoval(db,id,code)).appealStatus,'upheld');
 assert.equal((await listRemovalRequests(db,'m')).some(item=>item.id===id),true);
 assert.equal((await listRemovalAppealsForReview(db,'a')).length,0);
});
test('original decision maker may not judge removal appeal, and unverified old claims cannot be forged',async t=>{
 const db=await fixture(t);const code=createRemovalClaimCode();
 const id=await requestRemoval(db,{sourceUrl:'https://example.org/post',contact:'claimant'},'https://example.org',code);
 await resolveRemoval(db,'a',id,'reject','Rights remain disputed');
 await appealRemoval(db,id,code,'Request was rejected incorrectly',null);
 const q=(await listRemovalAppealsForReview(db,'s'))[0];
 await assert.rejects(()=>decideRemovalAppeal(db,'a',q.id,'denied','I made the original decision'),RemovalDeniedError);
 await decideRemovalAppeal(db,'s',q.id,'denied','The request is not supported by evidence');
 assert.equal((await lookupRemoval(db,id,code)).appealStatus,'denied');
 assert.equal((await lookupRemoval(db,id,code)).status,'rejected');
 const legacy=await requestRemoval(db,{sourceUrl:'https://example.net/post',contact:'someone'},'https://example.org');
 await assert.rejects(()=>lookupRemoval(db,legacy,code),RemovalDeniedError);
});

test('ordinary admin cannot reverse owner rejection of removal',async t=>{
 const db=await fixture(t);const code=createRemovalClaimCode();
 const id=await requestRemoval(db,{sourceUrl:'https://example.org/post',contact:'claimant'},'https://example.org',code);
 await resolveRemoval(db,'s',id,'reject','Owner reviewed legal basis');
 await appealRemoval(db,id,code,'New facts about ownership',null);
 const ap=(await listRemovalAppealsForReview(db,'a'))[0];
 await assert.rejects(()=>decideRemovalAppeal(db,'a',ap.id,'upheld','Overruling owner'),RemovalDeniedError);
 await decideRemovalAppeal(db,'s',ap.id,'upheld','I reconsidered the prior ruling');
 assert.equal((await lookupRemoval(db,id,code)).status,'pending');
});

test('a second claim on an already hidden text can be granted, and a link with a fragment is accepted',async t=>{
 const db=await fixture(t);const article='00000000-0000-4000-8000-000000000001';
 await db.execute({sql:"INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at) VALUES(?,'u','Text','Author','Body','own','published','2026-01-01','a','2026-01-02')",args:[article]});
 const url='https://example.org/archive/p/'+article,codes=[createRemovalClaimCode(),createRemovalClaimCode()];
 const first=await requestRemoval(db,{sourceUrl:url,contact:'one@example.org'},'https://example.org',codes[0]);
 const second=await requestRemoval(db,{sourceUrl:url+'#content',contact:'two@example.org'},'https://example.org',codes[1]);
 const stored=(await db.execute({sql:'SELECT article_id,source_url FROM removal_requests WHERE id=?',args:[second]})).rows[0];
 assert.equal(stored.article_id,article);assert.equal(stored.source_url,url);
 await resolveRemoval(db,'m',first,'hide','Rights confirmed');
 const version=(await db.execute('SELECT version FROM articles')).rows[0].version;
 await resolveRemoval(db,'m',second,'hide','Rights confirmed too');
 assert.equal((await lookupRemoval(db,second,codes[1])).status,'fulfilled');
 const row=(await db.execute('SELECT status,version FROM articles')).rows[0];
 assert.equal(row.status,'hidden');assert.equal(row.version,version);
 const third=await requestRemoval(db,{sourceUrl:url,contact:'three@example.org'},'https://example.org');
 await db.execute("UPDATE articles SET status='draft'");
 await assert.rejects(()=>resolveRemoval(db,'m',third,'hide','Not public at all'),RemovalConflictError);
});
