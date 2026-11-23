import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createClient} from '@libsql/client';
import {consumeRateLimit,hashedRateSubject} from '../../src/server/rate-limit.ts';

// Offline burst test against the actual SQLite-backed limiter. Never hit live Turso/Vercel.
test('400 parallel rate checks through SQLite grant exactly 20 login attempts',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'izna-rate-load-'));
  const db=createClient({url:'file:'+join(dir,'load.sqlite')});
  t.after(()=>{db.close();rmSync(dir,{recursive:true,force:true});});
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  const key=hashedRateSubject('load-test-only-this-is-a-long-test-secret-key','198.51.100.55');
  const now=new Date('2026-11-23T15:00:00.000Z');
  const results=await Promise.all(Array.from({length:400},()=>consumeRateLimit(db,'auth-login',key,now)));
  assert.equal(results.filter(x=>x.allowed).length,20);
  assert.equal(results.filter(x=>!x.allowed).length,380);
  const count=await db.execute('SELECT hits FROM rate_limit_buckets');
  assert.equal(count.rows[0].hits,400);
});
