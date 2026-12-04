import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createClient} from '@libsql/client';
import {countPublishedArchive, listPublishedArticles} from '../../src/server/public-articles.ts';

test('home totals count the entire public archive, not the recent window or private rows', async t => {
  const db = createClient({url:'file::memory:'});
  t.after(() => db.close());
  await db.executeMultiple(readFileSync('db/migrations/0001_initial.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0006_rubrics.sql','utf8'));
  await db.executeMultiple(readFileSync('db/migrations/0004_author_profiles.sql','utf8'));
  assert.deepEqual(await countPublishedArchive(db), {documents:0,authors:0});
  await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('writer','writer','writer@example.invalid','testhash')");
  await db.execute("INSERT INTO authors(id,display_name,linked_user_id) VALUES('linked','Writer','writer'),('separate','Writer',NULL)");
  for (let i=0;i<106;i++) {
    const [status,by]=i===104?['hidden','writer']:i===105?['published',null]:['published','writer'];
    const author=i<2?'linked':i===103?'separate':null;
    const signature=i===1?'Alias':i<2||i===103?'Writer':i>=104?'Private':'Anonymous';
    await db.execute({
      sql:`INSERT INTO articles(id,submitter_id,author_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at)
        VALUES(?,'writer',?,'Title',?,'Body','own',?,'2026-01-01',?,'2026-01-02')`,
      args:['article-'+i,author,signature,status,by],
    });
  }
  assert.equal((await listPublishedArticles(db,12)).length,12);
  assert.deepEqual(await countPublishedArchive(db),{documents:104,authors:3});
});
