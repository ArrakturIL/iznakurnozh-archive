import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {validateRegistration, RegistrationValidationError} from '../../src/server/auth.ts';
import {
 consumeRateLimit,cleanupExpiredRateLimits,guardPublicWrite,hashedRateSubject,validClientAddress,
 RateLimitConfigurationError,RATE_POLICIES,throttledResponse,
} from '../../src/server/rate-limit.ts';

async function fixture(t){
 const dir=mkdtempSync(join(tmpdir(),'izna-rate-'));
 const db=createClient({url:'file:'+join(dir,'rate.sqlite')});
 t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
 await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
 return db;
}
const secret='test-only-0123456789012345678901234567890123456789';

test('limits persist in SQLite, return 429 Retry-After and reset at window boundary',async t=>{
 const db=await fixture(t);
 const t0=new Date('2026-11-23T12:00:01Z');
 const key=hashedRateSubject(secret,'203.0.113.5');
 for(let i=0;i<3;i++){
   const result=await consumeRateLimit(db,'removal-intake',key,t0);
   assert.equal(result.allowed,true);
   assert.equal(result.remaining,2-i);
 }
 const denied=await consumeRateLimit(db,'removal-intake',key,t0);
 assert.equal(denied.allowed,false);
 assert.equal(denied.retryAfter,3599);
 const res=throttledResponse(denied.retryAfter);
 assert.equal(res.status,429);
 assert.equal(res.headers.get('Retry-After'),'3599');
 assert.equal(res.headers.get('Cache-Control'),'no-store');
 const next=await consumeRateLimit(db,'removal-intake',key,new Date('2026-11-23T13:00:01Z'));
 assert.equal(next.allowed,true);
 assert.equal(next.remaining,2);
});
test('separate scopes and callers never share counters',async t=>{
 const db=await fixture(t);
 const now=new Date('2026-11-23T12:04:00Z');
 const a=hashedRateSubject(secret,'198.51.100.7');
 const b=hashedRateSubject(secret,'198.51.100.8');
 for(let i=0;i<RATE_POLICIES['auth-register'].limit;i++){
   assert.equal((await consumeRateLimit(db,'auth-register',a,now)).allowed,true);
 }
 assert.equal((await consumeRateLimit(db,'auth-register',a,now)).allowed,false);
 assert.equal((await consumeRateLimit(db,'auth-register',b,now)).allowed,true);
 assert.equal((await consumeRateLimit(db,'auth-login',a,now)).allowed,true);
});
test('atomic SQL increments never let concurrent attempts exceed cap',async t=>{
 const db=await fixture(t);
 const now=new Date('2026-11-23T12:00:00Z');
 const key=hashedRateSubject(secret,'192.0.2.8');
 const answers=await Promise.all(Array.from({length:25},()=>consumeRateLimit(db,'auth-login',key,now)));
 assert.equal(answers.filter(x=>x.allowed).length,RATE_POLICIES['auth-login'].limit);
 assert.equal((await db.execute('SELECT hits FROM rate_limit_buckets')).rows[0].hits,25);
});
test('never store raw IP; reject missing/untrusted addresses and missing key',async t=>{
 const db=await fixture(t);
 assert.equal(validClientAddress('2001:db8::1'),'2001:db8::1');
 assert.equal(validClientAddress('203.0.113.1'),'203.0.113.1');
 for(const spoof of [null,undefined,'','198.51.100.1, 192.0.2.1','evil.example','1.2.3.4:443']){
   assert.throws(()=>validClientAddress(spoof),RateLimitConfigurationError);
 }
 assert.throws(()=>hashedRateSubject('short','1.2.3.4'),RateLimitConfigurationError);
 assert.equal((await guardPublicWrite(db,'auth-register','203.0.113.1',secret)).allowed,true);
 const rows=await db.execute('SELECT bucket_key FROM rate_limit_buckets');
 assert.equal(JSON.stringify(rows.rows).includes('203.0.113.1'),false);
 await assert.rejects(()=>guardPublicWrite(db,'auth-register',undefined,secret),RateLimitConfigurationError);
});

test('bounded expiry cleanup leaves active buckets intact and deletes only expired rows',async t=>{
 const db=await fixture(t);
 const time=new Date('2026-11-23T12:01:00Z');
 for(let i=0;i<205;i++){
   await consumeRateLimit(db,'auth-login',hashedRateSubject(secret,'192.0.2.'+i),time);
 }
 const later=new Date('2026-11-23T12:31:00Z');
 const active=hashedRateSubject(secret,'198.51.100.42');
 await consumeRateLimit(db,'auth-login',active,later);
 assert.equal(await cleanupExpiredRateLimits(db,later,100),100);
 assert.equal((await db.execute('SELECT COUNT(*) AS n FROM rate_limit_buckets')).rows[0].n,106);
 assert.equal(await cleanupExpiredRateLimits(db,later,100),100);
 assert.equal(await cleanupExpiredRateLimits(db,later,100),5);
 assert.equal(await cleanupExpiredRateLimits(db,later,100),0);
 assert.equal((await db.execute('SELECT COUNT(*) AS n FROM rate_limit_buckets')).rows[0].n,1);
 assert.equal((await consumeRateLimit(db,'auth-login',active,later)).remaining,18);
 await assert.rejects(()=>cleanupExpiredRateLimits(db,later,501),RateLimitConfigurationError);
});

test('malformed registration forms do not exhaust the per-IP quota; valid-shaped attempts still do',async t=>{
 const db=await fixture(t);
 const ip='203.0.113.43';
 const now=new Date('2026-11-28T20:10:00Z');
 const invalid={username:'ab',email:'bad',password:'short',passwordConfirm:'different'};
 const valid={username:'автор-77',email:'author77@example.org',password:'correct horse battery',passwordConfirm:'correct horse battery'};
 for(let i=0;i<6;i++){
   assert.throws(()=>validateRegistration(invalid),RegistrationValidationError);
 }
 assert.equal((await db.execute('SELECT COUNT(*) AS n FROM rate_limit_buckets')).rows[0].n,0);
 for(let i=0;i<RATE_POLICIES['auth-register'].limit;i++){
   const normalized=validateRegistration(valid);
   assert.equal(normalized.username,'автор-77');
   const rate=await guardPublicWrite(db,'auth-register',ip,secret,now);
   assert.equal(rate.allowed,true);
 }
 const normalized=validateRegistration(valid);
 assert.equal(normalized.email,'author77@example.org');
 const blocked=await guardPublicWrite(db,'auth-register',ip,secret,now);
 assert.equal(blocked.allowed,false);
 assert.equal(blocked.retryAfter,3000);
 assert.equal(throttledResponse(blocked.retryAfter).headers.get('Retry-After'),'3000');
 assert.equal((await db.execute('SELECT hits FROM rate_limit_buckets')).rows[0].hits,6);
});

test('register API validates before calling guardPublicWrite (regression)',()=>{
 const code=readFileSync('src/pages/api/auth/register.ts','utf8');
 assert.ok(code.indexOf('validateRegistration({')>0);
 assert.ok(code.indexOf('guardPublicWrite(database()')>code.indexOf('validateRegistration({'));
 assert.ok(code.indexOf('registerAccount(database()')>code.indexOf('guardPublicWrite(database()'));
});
