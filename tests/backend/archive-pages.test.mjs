import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createClient} from '@libsql/client';
import {searchPublishedArchivePage,ARCHIVE_PAGE_SIZE} from '../../src/server/public-articles.ts';
import {pagerItems,pageParam} from '../../src/lib/pager.ts';
import {archiveReturnPath} from '../../src/server/archive-navigation.ts';

async function archive(t,count){
  const db=createClient({url:'file::memory:'});
  t.after(()=>db.close());
  for(const f of readdirSync('db/migrations').filter(f=>f.endsWith('.sql')).sort())await db.executeMultiple(readFileSync('db/migrations/'+f,'utf8'));
  await db.execute("INSERT INTO users(id,login,email,password_hash) VALUES('w','w','w@example.invalid','x')");
  for(let i=1;i<=count;i++){
    const day=new Date(Date.UTC(2025,0,1)+i*86400000).toISOString();
    await db.execute({sql:`INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,rights_verified_at,rights_verified_by,published_at,rubric_slug)
      VALUES(?,'w',?,'Автор',?,'own','published','2026-01-01','w',?,?)`,args:['a'+String(i).padStart(3,'0'),'Пост '+i,i%2?'нечётный':'чётный',day,i%2?'history':null]});
  }
  await db.execute("INSERT INTO articles(id,submitter_id,title,attributed_author_name,body,rights_status,status,published_at) VALUES('hidden','w','Скрытый','Автор','нечётный','own','hidden','2027-01-01')");
  return db;
}

test('catalogue pages reach every published article, past the old 100-card cap', async t=>{
  const db=await archive(t,230);
  assert.equal(ARCHIVE_PAGE_SIZE,24);
  const first=await searchPublishedArchivePage(db,{});
  assert.deepEqual([first.total,first.page,first.pages,first.articles.length],[230,1,10,24]);
  assert.equal(first.articles[0].title,'Пост 230');
  const seen=new Set();
  for(let page=1;page<=first.pages;page++)for(const a of (await searchPublishedArchivePage(db,{page})).articles)seen.add(a.id);
  assert.equal(seen.size,230,'no article is skipped or repeated across pages');
  const last=await searchPublishedArchivePage(db,{page:10});
  assert.deepEqual(last.articles.map(a=>a.title),['Пост 14','Пост 13','Пост 12','Пост 11','Пост 10','Пост 9','Пост 8','Пост 7','Пост 6','Пост 5','Пост 4','Пост 3','Пост 2','Пост 1']);
  assert.equal((await searchPublishedArchivePage(db,{page:99})).page,10,'a page past the end shows the last one');
  assert.equal((await searchPublishedArchivePage(db,{page:2,order:'old'})).articles[0].title,'Пост 25');
});

test('filters count and page only the matching public articles', async t=>{
  const db=await archive(t,60);
  const rubric=await searchPublishedArchivePage(db,{rubric:'history',page:2});
  assert.deepEqual([rubric.total,rubric.pages,rubric.articles.length],[30,2,6]);
  const query=await searchPublishedArchivePage(db,{query:'НЕЧЁТНЫЙ'});
  assert.equal(query.total,30,'hidden articles are never counted');
  const none=await searchPublishedArchivePage(db,{query:'нет такого',page:3});
  assert.deepEqual([none.total,none.page,none.pages,none.articles.length],[0,1,1,0]);
});

test('pager shows ends, neighbours and gaps; page parameter and return path are strict', ()=>{
  assert.deepEqual(pagerItems(1,1),[]);
  assert.deepEqual(pagerItems(1,4),[1,2,3,4]);
  assert.deepEqual(pagerItems(1,10),[1,2,'gap',10]);
  assert.deepEqual(pagerItems(5,10),[1,'gap',4,5,6,'gap',10]);
  assert.deepEqual(pagerItems(3,10),[1,2,3,4,'gap',10]);
  assert.deepEqual(pagerItems(10,10),[1,'gap',9,10]);
  for(const bad of [null,'','0','-2','2.5','abc','01','9999999'])assert.equal(pageParam(bad),1,String(bad));
  assert.equal(pageParam('7'),7);
  assert.equal(archiveReturnPath('/archive?rubric=history&page=3'),'/archive?rubric=history&page=3#archive-results');
  assert.equal(archiveReturnPath('/archive?page=1'),'/archive#archive-results');
  assert.equal(archiveReturnPath('/archive?page=x'),'/archive#archive-results');
});

test('catalogue orders by original date with an intake fallback and stable pages', async t=>{
  const db=await archive(t,5);
  await db.execute("UPDATE articles SET source_published_at='2017-01-01' WHERE id IN ('a002','a005')");
  await db.execute("UPDATE articles SET source_published_at='2024-05-01' WHERE id='a003'");
  const ids=result=>result.articles.map(a=>a.id);
  assert.deepEqual(ids(await searchPublishedArchivePage(db,{dateBy:'original'},2)),['a004','a001']);
  assert.deepEqual(ids(await searchPublishedArchivePage(db,{dateBy:'original',page:2},2)),['a003','a005']);
  assert.deepEqual(ids(await searchPublishedArchivePage(db,{dateBy:'original',order:'old'},2)),['a002','a005']);
  assert.deepEqual(ids(await searchPublishedArchivePage(db,{dateBy:'intake'},2)),['a005','a004']);
  assert.equal((await searchPublishedArchivePage(db,{dateBy:'original',year:'2017'})).total,2);
  assert.equal(archiveReturnPath('/archive?date=original&sort=old&page=2'),'/archive?date=original&sort=old&page=2#archive-results');
});
